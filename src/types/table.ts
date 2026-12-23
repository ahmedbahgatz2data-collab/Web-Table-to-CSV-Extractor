export interface TableCell {
  text: string;
  link?: string;
  isHeader?: boolean;
}

export interface RowOrCellStyle {
  className?: string;
  color?: string;
  bgColor?: string;
  tag?: string;
  hexBg?: string;
  hexColor?: string;
}

export interface ExtractedTable {
  id: string;
  index: number;
  name: string;
  headers: string[];
  rows: string[][];
  rowStyles?: RowOrCellStyle[];
  cellStyles?: (RowOrCellStyle | undefined)[][];
  rowCount: number;
  colCount: number;
  rawHtmlSnippet?: string;
  sourceUrl?: string;
  pageTitle?: string;
  extractedFrom?: 'html-table' | 'aria-grid' | 'embedded-json' | 'ai';
}

export interface HopTraceItem {
  hop: number;
  url: string;
  statusCode: number;
  redirectLocation?: string;
  timingMs?: number;
}

export interface ExtractionResult {
  sourceType: 'url' | 'html';
  sourceUrl?: string;
  pageTitle: string;
  tables: ExtractedTable[];
  extractedAt: string;
  hops?: HopTraceItem[];
  jsRenderedLikely?: boolean;
}

export interface ExtractionOptions {
  cleanWhitespace: boolean;
  extractLinks: boolean;
  minRows: number;
  autoDetectHeaders: boolean;
  targetHeaderKeyword?: string;
  extractRowStatus?: boolean;
  includeStatusTag?: boolean; // Whether to include status_tag column in Excel/CSV exports
  stealthMode?: boolean; // Apify got-scraping + TLS/HTTP2 + HopTrace
  concurrency?: number; // 1-5 parallel URL requests in batch mode
  requestDelayMs?: number; // Random/base delay between requests in ms
}

export interface CsvExportOptions {
  delimiter: ',' | ';' | '\t';
  includeBom: boolean; // UTF-8 BOM for Excel
  quoteStrings: boolean;
  customFileName?: string;
  includeStatusTag?: boolean;
}

export interface BatchUrlItem {
  id: string;
  url: string;
  status: 'pending' | 'processing' | 'success' | 'error';
  pageTitle?: string;
  tables: ExtractedTable[];
  error?: string;
  tableCount?: number;
  hops?: HopTraceItem[];
  jsRenderedLikely?: boolean;
}

export interface BatchProcessingSummary {
  totalUrls: number;
  completedUrls: number;
  totalTables: number;
  totalRows: number;
  items: BatchUrlItem[];
}

export interface HistoryEntry {
  id: string;
  createdAt: string;
  mode: 'batch' | 'html' | 'ai';
  title: string;
  sourceLabel: string;
  tableCount: number;
  totalRows: number;
  tables: ExtractedTable[];
  batchItems?: BatchUrlItem[];
}

export interface SiteTemplate {
  id: string;
  name: string;
  domain?: string;
  options: ExtractionOptions;
}

export type AppLanguage = 'en' | 'ar';
