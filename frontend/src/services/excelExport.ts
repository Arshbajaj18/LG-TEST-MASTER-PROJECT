import * as XLSX from 'xlsx'
import type { TestItem, TestMaster } from '../types'
import { FIELD_LABELS, matchColumns, type Field } from './excelParser'

const DEFAULT_FIELDS: Field[] = ['partName', 'testName', 'specification', 'criteria', 'sampleQuantity']
const MAX_COLUMN_WIDTH = 60

function cellValue(item: TestItem, field: Field | undefined, header: string): string | number {
  if (field) return item[field] ?? ''
  return item.extra?.[header] ?? ''
}

/** Excel sheet names are at most 31 characters and can't contain : \ / ? * [ ] */
function safeSheetName(name: string): string {
  return name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || 'Test Master'
}

/** The uploaded file's name with an .xlsx extension, since that is what is written. */
export function exportFileName(fileName: string): string {
  const base = fileName.replace(/\.(xlsx|xlsm|xls)$/i, '').trim() || 'Test master'
  return `${base}.xlsx`
}

/**
 * Rebuilds the uploaded workbook from what is stored: the original headers in their original
 * order, one row per test item, on a sheet with the original name. Columns outside the five
 * known fields come back from each item's `extra`.
 */
export function buildTestMasterWorkbook(master: TestMaster): XLSX.WorkBook {
  const headers = master.columns.length ? master.columns : DEFAULT_FIELDS.map((f) => FIELD_LABELS[f])
  const fields = matchColumns(headers)
  const rows = master.items.map((item) => headers.map((header, col) => cellValue(item, fields.get(col), header)))

  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows])
  sheet['!cols'] = headers.map((header, col) => {
    const longest = Math.max(
      header.length,
      ...rows.map((row) => Math.max(...String(row[col]).split('\n').map((line) => line.length))),
    )
    return { wch: Math.min(Math.max(longest + 2, 10), MAX_COLUMN_WIDTH) }
  })

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, safeSheetName(master.sheetName))
  return workbook
}

/** Downloads the stored test master as an Excel file. */
export function downloadTestMaster(master: TestMaster): void {
  XLSX.writeFile(buildTestMasterWorkbook(master), exportFileName(master.fileName), { compression: true })
}
