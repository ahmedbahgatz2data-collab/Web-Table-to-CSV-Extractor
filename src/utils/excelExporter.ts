import XLSX from 'xlsx-js-style';
import { ExtractedTable, RowOrCellStyle } from '../types/table.js';
import { sanitizeFilename } from './csvExporter.js';
import { getReadableTextColor } from './colorUtils.js';
import { doesTableMatch } from './tableMatcher.js';

export interface XlsxExportOptions {
  includeStatusTag?: boolean;
  customFileName?: string;
  targetHeaders?: string[]; // For smart similarity matching across batch URLs
}

/**
 * Downloads binary content as a valid .xlsx file in the browser
 */
function downloadBinaryFile(data: Uint8Array, filename: string): void {
  const blob = new Blob([data.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Creates an XLSX Worksheet with:
 * - Row-level AND cell-level color preservation
 * - Navy bold header row
 * - Frozen top header row (!freeze / !views)
 * - Auto-filter enabled on header range (!autofilter)
 * - Optional status_tag column (never duplicated)
 */
function createStyledWorksheet(
  table: ExtractedTable,
  options: {
    includeStatusTag?: boolean;
    includeSourceColumns?: boolean;
    sourceMeta?: { url: string; pageTitle: string }[];
  } = {}
): XLSX.WorkSheet {
  const rowStylesList = table.rowStyles || [];
  const cellStylesMatrix = table.cellStyles || [];
  const alreadyHasStatusCol = table.headers.some(
    (h) => h.trim().toLowerCase() === 'status_tag'
  );
  const hasAnyTag = rowStylesList.some((s) => s?.tag || s?.hexBg);
  const shouldAppendStatusTag =
    Boolean(options.includeStatusTag ?? true) && !alreadyHasStatusCol && hasAnyTag;

  const prefixHeaders =
    options.includeSourceColumns && options.sourceMeta
      ? ['source_url', 'page_title', 'table_name']
      : [];
  const prefixCount = prefixHeaders.length;

  const baseHeaders = shouldAppendStatusTag
    ? [...table.headers, 'status_tag']
    : [...table.headers];
  const headers = [...prefixHeaders, ...baseHeaders];

  const rows: string[][] = table.rows.map((row, idx) => {
    const meta = options.sourceMeta?.[idx] || { url: '', pageTitle: '' };
    const tag = rowStylesList[idx]?.tag || '';
    const prefix = prefixCount > 0 ? [meta.url, meta.pageTitle, table.name] : [];
    const dataCells = shouldAppendStatusTag ? [...row, tag] : [...row];
    return [...prefix, ...dataCells];
  });

  const allData = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(allData);

  const numCols = headers.length;
  const numRows = rows.length;

  // Auto column widths
  ws['!cols'] = headers.map((h, colIdx) => {
    let maxLen = (h || '').toString().length;
    for (let r = 0; r < Math.min(numRows, 150); r++) {
      const cellVal = rows[r]?.[colIdx] ?? '';
      maxLen = Math.max(maxLen, cellVal.toString().length);
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 52) };
  });

  // Enable AutoFilter on entire table range
  if (numCols > 0) {
    ws['!autofilter'] = {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: Math.max(numRows, 0), c: numCols - 1 },
      }),
    };
  }

  // Freeze top header row (supported by Excel / LibreOffice / Google Sheets)
  (ws as Record<string, unknown>)['!views'] = [
    { state: 'frozen', ySplit: 1, activeCell: 'A2' },
  ];
  (ws as Record<string, unknown>)['!freeze'] = { xSplit: 0, ySplit: 1 };

  // Row height for header
  ws['!rows'] = [{ hpt: 24 }];

  const headerStyle = {
    fill: { patternType: 'solid', fgColor: { rgb: '1E3A5F' } },
    font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
    alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
    border: {
      top: { style: 'thin', color: { rgb: 'CBD5E1' } },
      bottom: { style: 'medium', color: { rgb: '0F172A' } },
      left: { style: 'thin', color: { rgb: '334155' } },
      right: { style: 'thin', color: { rgb: '334155' } },
    },
  };

  const defaultBorder = {
    top: { style: 'thin', color: { rgb: 'E2E8F0' } },
    bottom: { style: 'thin', color: { rgb: 'E2E8F0' } },
    left: { style: 'thin', color: { rgb: 'E2E8F0' } },
    right: { style: 'thin', color: { rgb: 'E2E8F0' } },
  };

  for (let c = 0; c < numCols; c++) {
    const cellRef = XLSX.utils.encode_cell({ r: 0, c });
    if (!ws[cellRef]) ws[cellRef] = { t: 's', v: headers[c] || '' };
    ws[cellRef].s = headerStyle;
  }

  // Apply row-level and cell-level styles
  for (let r = 0; r < numRows; r++) {
    const rowStyle = rowStylesList[r];
    const rowCellsStyle = cellStylesMatrix[r] || [];
    const zebraBg = r % 2 === 1 ? 'F8FAFC' : 'FFFFFF';

    for (let c = 0; c < numCols; c++) {
      const cellRef = XLSX.utils.encode_cell({ r: r + 1, c });
      if (!ws[cellRef]) {
        ws[cellRef] = { t: 's', v: rows[r]?.[c] ?? '' };
      }

      // Check if this column maps to an original data cell with its own style
      const origColIdx = c - prefixCount;
      const cellStyle: RowOrCellStyle | undefined =
        origColIdx >= 0 && origColIdx < table.headers.length
          ? rowCellsStyle[origColIdx]
          : undefined;

      // Cell-level style takes precedence over row-level style
      const hexBg = cellStyle?.hexBg || rowStyle?.hexBg;
      const hexColor =
        cellStyle?.hexColor ||
        (cellStyle?.hexBg ? getReadableTextColor(cellStyle.hexBg) : undefined) ||
        rowStyle?.hexColor ||
        (rowStyle?.hexBg ? getReadableTextColor(rowStyle.hexBg) : undefined);

      if (hexBg) {
        ws[cellRef].s = {
          fill: { patternType: 'solid', fgColor: { rgb: hexBg } },
          font: {
            name: 'Calibri',
            sz: 10,
            bold: Boolean(cellStyle?.hexBg || rowStyle?.hexColor),
            color: { rgb: hexColor || '1E293B' },
          },
          alignment: { vertical: 'center', wrapText: false },
          border: defaultBorder,
        };
      } else {
        ws[cellRef].s = {
          fill: { patternType: 'solid', fgColor: { rgb: zebraBg } },
          font: { name: 'Calibri', sz: 10, color: { rgb: '1E293B' } },
          alignment: { vertical: 'center', wrapText: false },
          border: defaultBorder,
        };
      }
    }
  }

  return ws;
}

/**
 * Builds a single-table .xlsx binary buffer (reusable for ZIP bundles too)
 */
export function buildTableXlsxBuffer(
  table: ExtractedTable,
  options: XlsxExportOptions = {}
): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = createStyledWorksheet(table, {
    includeStatusTag: options.includeStatusTag ?? true,
  });

  const sheetName = sanitizeFilename(table.name || 'Table').slice(0, 31) || 'Sheet1';
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(excelBuffer);
}

/**
 * Exports a single ExtractedTable to a formatted Excel .xlsx file with colors preserved
 */
export function exportTableToXlsx(
  table: ExtractedTable,
  customFileName?: string,
  options: Omit<XlsxExportOptions, 'customFileName'> = {}
): void {
  const buffer = buildTableXlsxBuffer(table, options);
  const filename =
    customFileName ||
    `${sanitizeFilename(table.name || 'table')}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBinaryFile(buffer, filename);
}

/**
 * Builds a styled merged workbook buffer for multiple batch items
 */
export function buildBatchXlsxBuffer(
  items: { url: string; pageTitle?: string; tables: ExtractedTable[] }[],
  options: XlsxExportOptions = {}
): Uint8Array | null {
  const successItems = items.filter((it) => it.tables && it.tables.length > 0);
  if (successItems.length === 0) return null;

  const includeStatusTag = options.includeStatusTag ?? true;
  const wb = XLSX.utils.book_new();

  // 1. Build Merged Master Sheet
  const headerSet = new Set<string>();
  successItems.forEach((it) => {
    it.tables.forEach((t) => {
      t.headers.forEach((h) => {
        if (h && h.trim()) headerSet.add(h.trim());
      });
    });
  });
  const customHeaders = Array.from(headerSet).filter(
    (h) => h.toLowerCase() !== 'status_tag'
  );
  const masterHeaders = includeStatusTag
    ? ['source_url', 'page_title', 'table_name', 'status_tag', ...customHeaders]
    : ['source_url', 'page_title', 'table_name', ...customHeaders];

  const masterRows: string[][] = [];
  const masterRowStyles: RowOrCellStyle[] = [];
  const masterCellStyles: (RowOrCellStyle | undefined)[][] = [];
  const prefixCount = includeStatusTag ? 4 : 3;

  successItems.forEach((it) => {
    it.tables.forEach((t) => {
      const colMap = new Map<string, number>();
      t.headers.forEach((h, idx) => colMap.set(h.trim(), idx));

      t.rows.forEach((row, rIdx) => {
        const rowStyle = t.rowStyles?.[rIdx];
        const rowCellStyles = t.cellStyles?.[rIdx] || [];
        const statusTag = rowStyle?.tag || '';

        const rowCells: string[] = includeStatusTag
          ? [it.url, it.pageTitle || 'Web Page', t.name || 'Table', statusTag]
          : [it.url, it.pageTitle || 'Web Page', t.name || 'Table'];

        const mappedCellStyles: (RowOrCellStyle | undefined)[] = new Array(
          prefixCount
        ).fill(undefined);

        customHeaders.forEach((col) => {
          const originalIdx = colMap.get(col);
          rowCells.push(originalIdx !== undefined ? row[originalIdx] ?? '' : '');
          mappedCellStyles.push(
            originalIdx !== undefined ? rowCellStyles[originalIdx] : undefined
          );
        });

        masterRows.push(rowCells);
        masterRowStyles.push({
          hexBg: rowStyle?.hexBg,
          hexColor: rowStyle?.hexColor,
          tag: statusTag,
        });
        masterCellStyles.push(mappedCellStyles);
      });
    });
  });

  const masterTable: ExtractedTable = {
    id: 'merged-master',
    index: 0,
    name: 'Merged All Tables',
    headers: masterHeaders,
    rows: masterRows,
    rowStyles: masterRowStyles,
    cellStyles: masterCellStyles,
    rowCount: masterRows.length,
    colCount: masterHeaders.length,
  };

  // Pass includeStatusTag: false because masterHeaders already contains status_tag when enabled
  const masterWs = createStyledWorksheet(masterTable, { includeStatusTag: false });
  XLSX.utils.book_append_sheet(wb, masterWs, 'Merged All Tables');

  // 2. Append individual worksheets with source meta (up to 25 tabs)
  let sheetCount = 0;
  const usedNames = new Set<string>(['Merged All Tables']);
  successItems.forEach((it, itIdx) => {
    it.tables.forEach((t, tIdx) => {
      if (sheetCount >= 25) return;
      const sourceMeta = t.rows.map(() => ({
        url: it.url,
        pageTitle: it.pageTitle || 'Web Page',
      }));
      const ws = createStyledWorksheet(t, {
        includeStatusTag,
        includeSourceColumns: true,
        sourceMeta,
      });

      const base = sanitizeFilename(`${itIdx + 1}_${t.name || `T${tIdx + 1}`}`).slice(0, 26);
      let uniqueName = `${base}_${sheetCount + 1}`.slice(0, 31);
      while (usedNames.has(uniqueName)) {
        uniqueName = `${base.slice(0, 25)}_${Math.random().toString(36).slice(2, 6)}`.slice(0, 31);
      }
      usedNames.add(uniqueName);
      XLSX.utils.book_append_sheet(wb, ws, uniqueName);
      sheetCount++;
    });
  });

  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(excelBuffer);
}

/**
 * Exports batch items to a styled Excel .xlsx workbook
 */
export function exportBatchToXlsx(
  items: { url: string; pageTitle?: string; tables: ExtractedTable[] }[],
  customFileName?: string,
  options: Omit<XlsxExportOptions, 'customFileName'> = {}
): void {
  const buffer = buildBatchXlsxBuffer(items, options);
  if (!buffer) return;
  const filename =
    customFileName ||
    `batch_tables_styled_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBinaryFile(buffer, filename);
}

/**
 * Exports all tables matching a specific title OR similar headers across batch items to a styled Excel .xlsx file
 */
export function exportTablesByTitleToXlsx(
  items: { url: string; pageTitle?: string; tables: ExtractedTable[] }[],
  targetTitle: string,
  customFileName?: string,
  options: Omit<XlsxExportOptions, 'customFileName'> = {}
): void {
  const successItems = items.filter((it) => it.tables && it.tables.length > 0);
  if (successItems.length === 0) return;

  const includeStatusTag = options.includeStatusTag ?? true;
  const matchedTables: { url: string; pageTitle: string; table: ExtractedTable }[] = [];

  successItems.forEach((it) => {
    it.tables.forEach((t) => {
      if (doesTableMatch(t, targetTitle, options.targetHeaders, 0.6)) {
        matchedTables.push({
          url: it.url,
          pageTitle: it.pageTitle || 'Web Page',
          table: t,
        });
      }
    });
  });

  if (matchedTables.length === 0) return;

  const wb = XLSX.utils.book_new();
  const headerSet = new Set<string>();
  matchedTables.forEach((m) => {
    m.table.headers.forEach((h) => {
      if (h && h.trim()) headerSet.add(h.trim());
    });
  });
  const customHeaders = Array.from(headerSet).filter(
    (h) => h.toLowerCase() !== 'status_tag'
  );
  const titleHeaders = includeStatusTag
    ? ['source_url', 'page_title', 'table_name', 'status_tag', ...customHeaders]
    : ['source_url', 'page_title', 'table_name', ...customHeaders];

  const titleRows: string[][] = [];
  const titleRowStyles: RowOrCellStyle[] = [];
  const titleCellStyles: (RowOrCellStyle | undefined)[][] = [];
  const prefixCount = includeStatusTag ? 4 : 3;

  matchedTables.forEach((m) => {
    const colMap = new Map<string, number>();
    m.table.headers.forEach((h, idx) => colMap.set(h.trim(), idx));

    m.table.rows.forEach((row, rIdx) => {
      const rowStyle = m.table.rowStyles?.[rIdx];
      const rowCellStyles = m.table.cellStyles?.[rIdx] || [];
      const statusTag = rowStyle?.tag || '';

      const rowCells: string[] = includeStatusTag
        ? [m.url, m.pageTitle, m.table.name, statusTag]
        : [m.url, m.pageTitle, m.table.name];

      const mappedCellStyles: (RowOrCellStyle | undefined)[] = new Array(
        prefixCount
      ).fill(undefined);

      customHeaders.forEach((col) => {
        const originalIdx = colMap.get(col);
        rowCells.push(originalIdx !== undefined ? row[originalIdx] ?? '' : '');
        mappedCellStyles.push(
          originalIdx !== undefined ? rowCellStyles[originalIdx] : undefined
        );
      });

      titleRows.push(rowCells);
      titleRowStyles.push({
        hexBg: rowStyle?.hexBg,
        hexColor: rowStyle?.hexColor,
        tag: statusTag,
      });
      titleCellStyles.push(mappedCellStyles);
    });
  });

  const titleTable: ExtractedTable = {
    id: 'title-master',
    index: 0,
    name: targetTitle,
    headers: titleHeaders,
    rows: titleRows,
    rowStyles: titleRowStyles,
    cellStyles: titleCellStyles,
    rowCount: titleRows.length,
    colCount: titleHeaders.length,
  };

  const ws = createStyledWorksheet(titleTable, { includeStatusTag: false });
  XLSX.utils.book_append_sheet(
    wb,
    ws,
    sanitizeFilename(targetTitle).slice(0, 31) || 'Table'
  );

  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const filename =
    customFileName ||
    `merged_batch_${sanitizeFilename(targetTitle)}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  downloadBinaryFile(new Uint8Array(excelBuffer), filename);
}
