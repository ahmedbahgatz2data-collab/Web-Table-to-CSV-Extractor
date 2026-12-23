import * as cheerio from 'cheerio';
import { ExtractedTable, ExtractionOptions, RowOrCellStyle } from '../types/table.js';
import { detectColorAndHighlight, parseStyleTagColorRules } from './colorUtils.js';

/**
 * Clean text from cell, handling whitespace and nested breaks
 */
function cleanCellText(text: string, cleanWhitespace: boolean = true): string {
  if (!text) return '';
  let cleaned = text
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\u00A0/g, ' ');
  if (cleanWhitespace) {
    cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();
  }
  return cleaned;
}

/**
 * Recursively finds homogeneous arrays of plain objects suitable for tabular display inside JSON payloads
 */
function findTabularJsonArrays(
  node: unknown,
  path: string,
  found: { name: string; items: Record<string, unknown>[] }[],
  depth: number = 0
): void {
  if (depth > 6 || found.length >= 6 || !node || typeof node !== 'object') return;

  if (Array.isArray(node)) {
    if (node.length >= 2 && node.every((el) => el && typeof el === 'object' && !Array.isArray(el))) {
      const objItems = node as Record<string, unknown>[];
      const allKeys = new Set<string>();
      objItems.slice(0, 10).forEach((o) => Object.keys(o).forEach((k) => allKeys.add(k)));
      const scalarKeys = Array.from(allKeys).filter((k) =>
        objItems.slice(0, 10).some((o) => {
          const v = o[k];
          return v === null || ['string', 'number', 'boolean'].includes(typeof v);
        })
      );
      // Avoid tiny generic metadata arrays
      if (scalarKeys.length >= 2 && scalarKeys.length <= 40) {
        found.push({
          name: path || 'embedded_data',
          items: objItems.slice(0, 500),
        });
        return;
      }
    }
    node.slice(0, 20).forEach((item, idx) =>
      findTabularJsonArrays(item, `${path}[${idx}]`, found, depth + 1)
    );
    return;
  }

  const record = node as Record<string, unknown>;
  for (const key of Object.keys(record).slice(0, 40)) {
    if (key.startsWith('_') && key !== '__NEXT_DATA__') continue;
    const nextPath = path ? `${path}.${key}` : key;
    findTabularJsonArrays(record[key], nextPath, found, depth + 1);
  }
}

/**
 * Converts discovered JSON arrays into ExtractedTable objects
 */
function extractTablesFromEmbeddedJson(
  $: cheerio.CheerioAPI,
  startIndex: number,
  minRows: number
): ExtractedTable[] {
  const jsonTables: ExtractedTable[] = [];
  const candidates: { name: string; items: Record<string, unknown>[] }[] = [];

  // Check Next.js __NEXT_DATA__ and application/ld+json / application/json script tags
  $('script#__NEXT_DATA__, script[type="application/ld+json"]').each((idx, el) => {
    const raw = $(el).html()?.trim();
    if (!raw || raw.length > 500_000) return;
    try {
      const parsed = JSON.parse(raw);
      const label = $(el).attr('id') || `json_${idx + 1}`;
      findTabularJsonArrays(parsed, label, candidates);
    } catch {
      // ignore invalid JSON scripts
    }
  });

  candidates.slice(0, 5).forEach((cand, idx) => {
    if (cand.items.length < minRows) return;
    const headerSet = new Set<string>();
    cand.items.forEach((row) => {
      Object.entries(row).forEach(([k, v]) => {
        if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) {
          headerSet.add(k);
        }
      });
    });
    const headers = Array.from(headerSet).slice(0, 35);
    if (headers.length < 2) return;

    const rows = cand.items.map((item) =>
      headers.map((h) => {
        const val = item[h];
        return val === null || val === undefined ? '' : String(val);
      })
    );

    const shortName = cand.name.split('.').slice(-2).join('_') || `JSON Table ${idx + 1}`;
    jsonTables.push({
      id: `json-table-${startIndex + idx + 1}`,
      index: startIndex + idx + 1,
      name: `JSON: ${shortName}`,
      headers,
      rows,
      rowCount: rows.length,
      colCount: headers.length,
      extractedFrom: 'embedded-json',
    });
  });

  return jsonTables;
}

/**
 * Heuristic check for empty client-side rendered SPA shells
 */
function detectJsRenderedShell($: cheerio.CheerioAPI): boolean {
  const hasSpaRoot =
    $('#root, #app, #__next, #__nuxt, app-root').length > 0;
  const scriptCount = $('script').length;
  const bodyText = cleanCellText($('body').text(), true);
  const hasTables = $('table, [role="table"], [role="grid"]').length > 0;
  return !hasTables && ((hasSpaRoot && bodyText.length < 350) || (scriptCount >= 3 && bodyText.length < 180));
}

/**
 * Parses an HTML string and extracts all tables with:
 * - colspan/rowspan grid matrix calculation
 * - Inline <style> CSS rule color extraction
 * - Row-level AND Cell-level color/semantic tag detection
 * - ARIA grid fallback & embedded JSON extraction
 * - JS-rendered SPA shell detection
 */
export function extractTablesFromHtml(
  html: string,
  options: ExtractionOptions = {
    cleanWhitespace: true,
    extractLinks: false,
    minRows: 1,
    autoDetectHeaders: true,
    extractRowStatus: true,
  }
): { pageTitle: string; tables: ExtractedTable[]; jsRenderedLikely: boolean } {
  const $ = cheerio.load(html);
  const pageTitle = cleanCellText($('title').first().text(), true) || 'Extracted Web Page';

  const cleanWhitespace = options.cleanWhitespace ?? true;
  const extractLinks = options.extractLinks ?? false;
  const minRows = options.minRows ?? 1;
  const autoDetectHeaders = options.autoDetectHeaders ?? true;
  const detectColors = options.extractRowStatus ?? true;

  // Extract class -> color rules from inline <style> blocks
  const styleTexts: string[] = [];
  if (detectColors) {
    $('style').each((_, styleEl) => {
      const content = $(styleEl).html();
      if (content) styleTexts.push(content);
    });
  }
  const cssRules = detectColors ? parseStyleTagColorRules(styleTexts) : undefined;

  const extractedTables: ExtractedTable[] = [];

  // 1. Extract standard HTML <table> elements
  $('table').each((tableIndex, tableElem) => {
    const $table = $(tableElem);

    // Derive descriptive table name
    let tableName = '';
    const caption = cleanCellText($table.find('caption').first().text(), true);
    if (caption) {
      tableName = caption;
    } else {
      const ariaLabel = $table.attr('aria-label');
      const id = $table.attr('id');
      const prevHeading = cleanCellText(
        $table.prevAll('h1, h2, h3, h4, h5, h6').first().text(),
        true
      );
      if (prevHeading && prevHeading.length < 60) {
        tableName = prevHeading;
      } else if (ariaLabel) {
        tableName = ariaLabel;
      } else if (id) {
        tableName = id;
      } else {
        tableName = `Table ${tableIndex + 1}`;
      }
    }

    const grid: string[][] = [];
    const cellStyleGrid: (RowOrCellStyle | undefined)[][] = [];
    const rowStylesList: RowOrCellStyle[] = [];
    const $rows = $table.find('tr');

    $rows.each((rowIndex, rowElem) => {
      const $row = $(rowElem);
      const $cells = $row.find('> th, > td');
      if ($cells.length === 0) return;

      const rowClass = $row.attr('class')?.trim() || '';
      const rowStyleAttr = $row.attr('style')?.trim() || '';
      const rowBgAttr = $row.attr('bgcolor')?.trim() || '';

      let rowHighlight = detectColors
        ? detectColorAndHighlight(rowClass, rowStyleAttr, rowBgAttr, cssRules)
        : { source: 'none' as const };

      if (!grid[rowIndex]) grid[rowIndex] = [];
      if (!cellStyleGrid[rowIndex]) cellStyleGrid[rowIndex] = [];

      let colIndex = 0;
      let firstCellHighlight: RowOrCellStyle | undefined;

      $cells.each((_, cellElem) => {
        const $cell = $(cellElem);

        while (grid[rowIndex][colIndex] !== undefined) {
          colIndex++;
        }

        const colspan = Math.max(1, parseInt($cell.attr('colspan') || '1', 10) || 1);
        const rowspan = Math.max(1, parseInt($cell.attr('rowspan') || '1', 10) || 1);

        let cellContent = '';
        if (extractLinks) {
          const $links = $cell.find('a[href]');
          if ($links.length > 0) {
            const linkTexts = $links
              .map((__, a) => {
                const href = $(a).attr('href') || '';
                const linkText = cleanCellText($(a).text(), cleanWhitespace);
                return href ? `${linkText} [${href}]` : linkText;
              })
              .get()
              .join('; ');
            cellContent = linkTexts || cleanCellText($cell.text(), cleanWhitespace);
          } else {
            cellContent = cleanCellText($cell.text(), cleanWhitespace);
          }
        } else {
          cellContent = cleanCellText($cell.text(), cleanWhitespace);
        }

        // Detect individual cell color / semantic tag
        let cellStyleObj: RowOrCellStyle | undefined;
        if (detectColors) {
          const cClass = $cell.attr('class')?.trim() || '';
          const cStyle = $cell.attr('style')?.trim() || '';
          const cBg = $cell.attr('bgcolor')?.trim() || '';
          const cellHl = detectColorAndHighlight(cClass, cStyle, cBg, cssRules);
          if (cellHl.hexBg || cellHl.hexColor || (cellHl.source !== 'none' && cellHl.tag)) {
            cellStyleObj = {
              className: cClass || undefined,
              color: cellHl.hexColor ? `#${cellHl.hexColor}` : undefined,
              bgColor: cellHl.hexBg ? `#${cellHl.hexBg}` : undefined,
              hexBg: cellHl.hexBg || undefined,
              hexColor: cellHl.hexColor || undefined,
              tag: cellHl.tag || undefined,
            };
            if (!firstCellHighlight && cellHl.hexBg) {
              firstCellHighlight = cellStyleObj;
            }
          }
        }

        // Fill grid matrix for spanned cells
        for (let r = 0; r < rowspan; r++) {
          const targetRow = rowIndex + r;
          if (!grid[targetRow]) grid[targetRow] = [];
          if (!cellStyleGrid[targetRow]) cellStyleGrid[targetRow] = [];
          for (let c = 0; c < colspan; c++) {
            const targetCol = colIndex + c;
            grid[targetRow][targetCol] = cellContent;
            if (cellStyleObj) {
              cellStyleGrid[targetRow][targetCol] = cellStyleObj;
            }
          }
        }

        colIndex += colspan;
      });

      // Fallback row style to first colored cell only if the row itself had no background
      if (detectColors) {
        if (!rowHighlight.hexBg && firstCellHighlight?.hexBg) {
          rowHighlight = {
            hexBg: undefined, // Keep individual cell color distinct without forcing whole row wash
            hexColor: undefined,
            tag: firstCellHighlight.tag,
            source: 'semantic-class',
          };
        }

        rowStylesList[rowIndex] = {
          className: rowClass || undefined,
          color: rowHighlight.hexColor ? `#${rowHighlight.hexColor}` : undefined,
          bgColor: rowHighlight.hexBg ? `#${rowHighlight.hexBg}` : undefined,
          hexBg: rowHighlight.hexBg || undefined,
          hexColor: rowHighlight.hexColor || undefined,
          tag: rowHighlight.tag || (rowClass ? undefined : undefined),
        };
      } else {
        rowStylesList[rowIndex] = {};
      }
    });

    // Normalize grid safely (handling sparse arrays from complex rowspans/colspans)
    if (!grid || grid.length === 0) return;

    let maxCols = 0;
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r];
      if (row && row.length > maxCols) {
        maxCols = row.length;
      }
    }
    if (maxCols === 0) return;

    const normalizedRows: string[][] = [];
    const normalizedCellStyles: (RowOrCellStyle | undefined)[][] = [];
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r] || [];
      const styleRow = cellStyleGrid[r] || [];
      const newRow: string[] = [];
      const newStyleRow: (RowOrCellStyle | undefined)[] = [];
      for (let c = 0; c < maxCols; c++) {
        const val = row[c];
        newRow[c] = val !== undefined && val !== null ? String(val) : '';
        newStyleRow[c] = styleRow[c];
      }
      normalizedRows.push(newRow);
      normalizedCellStyles.push(newStyleRow);
    }

    // Filter out completely empty rows and keep style indices aligned
    const nonEmptyIndices: number[] = [];
    const nonEmptyRows: string[][] = [];
    const nonEmptyCellStyles: (RowOrCellStyle | undefined)[][] = [];
    normalizedRows.forEach((row, idx) => {
      if (row && row.some((cell) => (cell || '').trim().length > 0)) {
        nonEmptyRows.push(row);
        nonEmptyCellStyles.push(normalizedCellStyles[idx] || []);
        nonEmptyIndices.push(idx);
      }
    });

    if (nonEmptyRows.length < minRows) return;

    let headers: string[] = [];
    let dataRows: string[][] = [];
    let dataRowStyles: RowOrCellStyle[] = [];
    let dataCellStyles: (RowOrCellStyle | undefined)[][] = [];

    const hasTheadTh =
      $table.find('thead th').length > 0 || $table.find('tr:first-child th').length > 0;

    if (autoDetectHeaders && (hasTheadTh || nonEmptyRows.length > 1)) {
      headers = (nonEmptyRows[0] || []).map((h, i) => (h || '').trim() || `Column ${i + 1}`);
      dataRows = nonEmptyRows.slice(1);
      dataRowStyles = nonEmptyIndices.slice(1).map((idx) => rowStylesList[idx] || {});
      dataCellStyles = nonEmptyCellStyles.slice(1);
    } else {
      headers = Array.from({ length: maxCols }, (_, i) => `Column ${i + 1}`);
      dataRows = nonEmptyRows;
      dataRowStyles = nonEmptyIndices.map((idx) => rowStylesList[idx] || {});
      dataCellStyles = nonEmptyCellStyles;
    }

    if (dataRows.length === 0 && headers.length === 0) return;

    extractedTables.push({
      id: `table-${tableIndex + 1}`,
      index: tableIndex + 1,
      name: tableName,
      headers,
      rows: dataRows,
      rowStyles: dataRowStyles,
      cellStyles: dataCellStyles,
      rowCount: dataRows.length,
      colCount: maxCols,
      rawHtmlSnippet: $table.clone().empty().prop('outerHTML') || '',
      extractedFrom: 'html-table',
    });
  });

  // 2. Check for ARIA role="table" or role="grid"
  $('[role="table"], [role="grid"]').each((ariaIndex, ariaElem) => {
    const $grid = $(ariaElem);
    if ($grid.is('table')) return;

    const tableName = $grid.attr('aria-label') || `ARIA Grid ${ariaIndex + 1}`;
    const rowList: string[][] = [];

    $grid.find('[role="row"]').each((_, rowElem) => {
      const $row = $(rowElem);
      const rowData: string[] = [];
      $row.find('[role="cell"], [role="columnheader"], [role="gridcell"]').each((__, cellElem) => {
        rowData.push(cleanCellText($(cellElem).text(), cleanWhitespace));
      });
      if (rowData.length > 0) {
        rowList.push(rowData);
      }
    });

    if (rowList.length >= minRows) {
      const maxCols = Math.max(...rowList.map((r) => r.length));
      const headers = rowList[0].map((h, i) => h || `Col ${i + 1}`);
      const dataRows = rowList.slice(1);

      extractedTables.push({
        id: `aria-table-${ariaIndex + 1}`,
        index: extractedTables.length + 1,
        name: tableName,
        headers,
        rows: dataRows,
        rowCount: dataRows.length,
        colCount: maxCols,
        extractedFrom: 'aria-grid',
      });
    }
  });

  // 3. Fallback: Embedded JSON data extraction (Next.js __NEXT_DATA__, JSON-LD) when no HTML tables found
  if (extractedTables.length === 0) {
    const jsonTables = extractTablesFromEmbeddedJson($, 0, minRows);
    extractedTables.push(...jsonTables);
  }

  // Filter by target keyword if specified
  let filteredTables = extractedTables;
  const targetKeyword = options.targetHeaderKeyword?.trim().toLowerCase();
  if (targetKeyword) {
    filteredTables = extractedTables.filter((tbl) => {
      const matchName = tbl.name.toLowerCase().includes(targetKeyword);
      const matchHeader = tbl.headers.some((h) => h.toLowerCase().includes(targetKeyword));
      return matchName || matchHeader;
    });
  }

  const jsRenderedLikely = filteredTables.length === 0 && detectJsRenderedShell($);

  return {
    pageTitle,
    tables: filteredTables,
    jsRenderedLikely,
  };
}
