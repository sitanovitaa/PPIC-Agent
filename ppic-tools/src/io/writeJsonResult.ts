import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

import type { PlanningResult } from '../contracts'

export async function writeJsonResult(
  outputPath: string,
  result: PlanningResult,
): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8')
}
