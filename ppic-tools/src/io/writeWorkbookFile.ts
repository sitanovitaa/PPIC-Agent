import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'

import type { WorkbookPlanningResult } from '../workbook/buildWorkbook'
import { buildWorkbook } from '../workbook/buildWorkbook'

export async function writeWorkbookFile(
  outputPath: string,
  result: WorkbookPlanningResult,
): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true })

  const workbook = await buildWorkbook(result)
  await workbook.xlsx.writeFile(outputPath)
}
