import writeXlsxFile from 'write-excel-file';
import type { Row, SheetData } from 'write-excel-file';

export interface XlsxColumn<T> {
  header: string;
  /** Column width in characters. */
  width?: number;
  value: (row: T) => string | number | boolean | null | undefined;
}

/**
 * Download a real `.xlsx` workbook (never a renamed CSV).
 *
 * A bold, frozen header row and per-column widths keep every report readable in
 * Excel without the user resizing anything.
 */
export async function exportXlsx<T>(options: {
  fileName: string;
  sheet?: string;
  columns: XlsxColumn<T>[];
  rows: T[];
}): Promise<void> {
  const header: Row = options.columns.map((column) => ({
    value: column.header,
    fontWeight: 'bold',
    backgroundColor: '#F3F4F6',
    alignVertical: 'center',
    height: 22,
  }));

  const body: SheetData = options.rows.map((row) =>
    options.columns.map((column) => ({ value: column.value(row) ?? undefined }))
  );

  await writeXlsxFile([header, ...body], {
    fileName: options.fileName,
    sheet: options.sheet,
    columns: options.columns.map((column) => ({ width: column.width ?? 18 })),
    stickyRowsCount: 1,
  });
}
