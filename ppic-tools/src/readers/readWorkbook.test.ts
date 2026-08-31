import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { readWorkbook } from './readWorkbook'

function createCrc32Table(): Uint32Array {
  const table = new Uint32Array(256)

  for (let index = 0; index < 256; index += 1) {
    let value = index

    for (let bit = 0; bit < 8; bit += 1) {
      value = (value & 1) === 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }

    table[index] = value >>> 0
  }

  return table
}

const crc32Table = createCrc32Table()

function crc32(buffer: Buffer): number {
  let value = 0xffffffff

  for (const byte of buffer) {
    value = (crc32Table[(value ^ byte) & 0xff] ?? 0) ^ (value >>> 8)
  }

  return (value ^ 0xffffffff) >>> 0
}

function zipEntries(entries: Array<{ name: string; content: string }>): Buffer {
  const localFileParts: Buffer[] = []
  const centralDirectoryParts: Buffer[] = []
  let offset = 0

  for (const entry of entries) {
    const fileNameBuffer = Buffer.from(entry.name, 'utf8')
    const contentBuffer = Buffer.from(entry.content, 'utf8')
    const checksum = crc32(contentBuffer)

    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0, 6)
    localHeader.writeUInt16LE(0, 8)
    localHeader.writeUInt16LE(0, 10)
    localHeader.writeUInt16LE(0, 12)
    localHeader.writeUInt32LE(checksum, 14)
    localHeader.writeUInt32LE(contentBuffer.length, 18)
    localHeader.writeUInt32LE(contentBuffer.length, 22)
    localHeader.writeUInt16LE(fileNameBuffer.length, 26)
    localHeader.writeUInt16LE(0, 28)

    localFileParts.push(localHeader, fileNameBuffer, contentBuffer)

    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(0, 8)
    centralHeader.writeUInt16LE(0, 10)
    centralHeader.writeUInt16LE(0, 12)
    centralHeader.writeUInt16LE(0, 14)
    centralHeader.writeUInt32LE(checksum, 16)
    centralHeader.writeUInt32LE(contentBuffer.length, 20)
    centralHeader.writeUInt32LE(contentBuffer.length, 24)
    centralHeader.writeUInt16LE(fileNameBuffer.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(offset, 42)

    centralDirectoryParts.push(centralHeader, fileNameBuffer)
    offset += localHeader.length + fileNameBuffer.length + contentBuffer.length
  }

  const centralDirectory = Buffer.concat(centralDirectoryParts)
  const endOfCentralDirectory = Buffer.alloc(22)
  endOfCentralDirectory.writeUInt32LE(0x06054b50, 0)
  endOfCentralDirectory.writeUInt16LE(0, 4)
  endOfCentralDirectory.writeUInt16LE(0, 6)
  endOfCentralDirectory.writeUInt16LE(entries.length, 8)
  endOfCentralDirectory.writeUInt16LE(entries.length, 10)
  endOfCentralDirectory.writeUInt32LE(centralDirectory.length, 12)
  endOfCentralDirectory.writeUInt32LE(offset, 16)
  endOfCentralDirectory.writeUInt16LE(0, 20)

  return Buffer.concat([...localFileParts, centralDirectory, endOfCentralDirectory])
}

function createWorksheetXml(rows: string[][]): string {
  const rowXml = rows
    .map((row, rowIndex) => {
      const cellXml = row
        .map((value, columnIndex) => {
          const columnName = String.fromCharCode(65 + columnIndex)
          const reference = `${columnName}${rowIndex + 1}`
          const numericValue = /^-?\d+(?:\.\d+)?$/.test(value)

          if (numericValue) {
            return `<c r="${reference}"><v>${value}</v></c>`
          }

          return `<c r="${reference}" t="inlineStr"><is><t>${value}</t></is></c>`
        })
        .join('')

      return `<row r="${rowIndex + 1}">${cellXml}</row>`
    })
    .join('')

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<sheetData>${rowXml}</sheetData>`,
    '</worksheet>',
  ].join('')
}

function createXlsxWorkbook(sheets: Array<{ name: string; rows: string[][] }>): Buffer {
  const workbookSheets = sheets
    .map(
      (sheet, index) =>
        `<sheet name="${sheet.name}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
    )
    .join('')

  const workbookRelationships = sheets
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join('')

  return zipEntries([
    {
      name: '[Content_Types].xml',
      content: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        '<Default Extension="xml" ContentType="application/xml"/>',
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
        ...sheets.map(
          (_, index) =>
            `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        ),
        '</Types>',
      ].join(''),
    },
    {
      name: '_rels/.rels',
      content: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
        '</Relationships>',
      ].join(''),
    },
    {
      name: 'xl/workbook.xml',
      content: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
        `<sheets>${workbookSheets}</sheets>`,
        '</workbook>',
      ].join(''),
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
        workbookRelationships,
        '</Relationships>',
      ].join(''),
    },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      content: createWorksheetXml(sheet.rows),
    })),
  ])
}

describe('readWorkbook', () => {
  it('reads the first sheet from a binary xlsx file and maps rows to header objects', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ppic-read-workbook-'))
    const filePath = join(directory, 'inventory.xlsx')

    await writeFile(
      filePath,
      createXlsxWorkbook([
        {
          name: 'Inventory',
          rows: [
            ['sku', 'qty'],
            ['BK-ORI', '10'],
          ],
        },
        {
          name: 'Ignored',
          rows: [
            ['sku', 'qty'],
            ['BK-ALT', '99'],
          ],
        },
      ]),
    )

    await expect(readWorkbook(filePath)).resolves.toEqual([
      {
        qty: '10',
        sku: 'BK-ORI',
      },
    ])
  })

  it('reads a named sheet from a binary xlsx file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ppic-read-workbook-'))
    const filePath = join(directory, 'inventory.xlsx')

    await writeFile(
      filePath,
      createXlsxWorkbook([
        {
          name: 'Inventory',
          rows: [
            ['sku', 'qty'],
            ['BK-ORI', '10'],
          ],
        },
        {
          name: 'Sales',
          rows: [
            ['sku', 'qty'],
            ['BK-SLS', '7'],
          ],
        },
      ]),
    )

    await expect(readWorkbook(filePath, { sheetName: 'Sales' })).resolves.toEqual([
      {
        qty: '7',
        sku: 'BK-SLS',
      },
    ])
  })

  it('honors SpreadsheetML sparse cell indexes when mapping rows to headers', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'ppic-read-workbook-'))
    const filePath = join(directory, 'inventory.xml')

    await writeFile(
      filePath,
      [
        '<?xml version="1.0"?>',
        '<Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
        '<Worksheet ss:Name="Inventory">',
        '<Table>',
        '<Row>',
        '<Cell><Data ss:Type="String">sku</Data></Cell>',
        '<Cell><Data ss:Type="String">qty</Data></Cell>',
        '<Cell><Data ss:Type="String">note</Data></Cell>',
        '</Row>',
        '<Row>',
        '<Cell><Data ss:Type="String">BK-ORI</Data></Cell>',
        '<Cell ss:Index="3"><Data ss:Type="String">restock</Data></Cell>',
        '</Row>',
        '</Table>',
        '</Worksheet>',
        '</Workbook>',
      ].join(''),
    )

    await expect(readWorkbook(filePath)).resolves.toEqual([
      {
        note: 'restock',
        qty: '',
        sku: 'BK-ORI',
      },
    ])
  })
})
