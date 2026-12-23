import { AppLanguage } from '../types/table.js';

export const enTranslations = {
  appTitle: 'Web Table to Excel & CSV Extractor',
  appSubtitle: 'Extract web page tables into styled Excel (.xlsx) and UTF-8 CSV spreadsheets with full color preservation',
  navExtractor: 'Extractor',
  navAiParser: 'AI Parser',
  navHistory: 'History',
  navGuide: 'User Guide',
  documentation: 'Documentation',

  batchTab: 'Batch URLs',
  htmlTab: 'Paste Raw HTML',
  fileUploadTab: 'Upload HTML File',

  batchPlaceholder:
    'Paste multiple URLs (one URL per line)... e.g.:\nhttps://en.wikipedia.org/wiki/List_of_countries_by_population_(United_Nations)\nhttps://en.wikipedia.org/wiki/List_of_African_countries_by_population\nhttps://en.wikipedia.org/wiki/List_of_European_countries_by_population',
  htmlPlaceholder: 'Paste raw HTML code here (including <table> or role="table" tags)...',

  extractBtn: 'Extract Tables',
  batchExtractBtn: 'Start Batch Extraction',
  extracting: 'Extracting tables...',

  optionsTitle: 'Options',
  cleanWhitespace: 'Clean redundant whitespace and line breaks',
  extractLinks: 'Extract hyperlinks alongside text',
  autoDetectHeaders: 'Auto-detect header rows (<th>)',
  extractRowStatus: 'Detect row & cell colors / semantic tags',
  includeStatusTag: 'Include status_tag column in exports',
  minRows: 'Minimum rows per table',
  concurrencyLabel: 'Parallel URLs',
  delayLabel: 'Delay (ms)',

  stealthOn: 'Stealth Mode: ON',
  stealthOff: 'Stealth Mode: OFF',
  stealthDesc:
    'Bypass bot protections using Apify got-scraping with Chrome/Edge TLS fingerprints, HTTP/2, realistic headers, and manual HopTrace redirect tracking (up to 10 hops).',
  stealthActiveBadge: 'Active · Anti-Bot Bypass',
  stealthDisabledBadge: 'Disabled · Standard Fetch',

  noTablesFound: 'No tables were found on this page',
  noTablesHelp:
    'The tables might be rendered client-side via JavaScript, or the server blocked automated requests. Try opening the page, copying the HTML source code, and pasting it into the "Paste Raw HTML" tab.',

  tablesFoundCount: '{count} tables found',
  downloadAllZip: 'Download All Tables (ZIP)',

  tablePreview: 'Table Preview & Editor',
  downloadCsv: 'Download CSV',
  downloadExcelBom: 'Download CSV (Excel UTF-8)',
  downloadXlsx: 'Download Excel (.xlsx)',
  copyTsv: 'Copy for Excel / Sheets',
  copiedTsv: 'Copied!',
  exportJson: 'Export JSON',
  exportMarkdown: 'Export Markdown',
  transposeTable: 'Transpose',
  cleanEmptyRows: 'Clean Empty Rows',
  addRow: 'Add Row',
  addCol: 'Add Column',
  deleteRow: 'Delete Row',
  deleteCol: 'Delete Column',

  searchInTable: 'Search in table...',
  filterAllRows: 'All Rows',
  filterColoredOnly: 'Colored / Tagged Only',
  rowsCount: 'Rows',
  colsCount: 'Columns',

  excelArabicNote:
    'Excel (.xlsx) exports preserve row & cell colors, frozen headers, and auto-filters. CSV files include a UTF-8 BOM.',

  aiParserTitle: 'AI Smart Table Extractor',
  aiParserDesc:
    'If the webpage uses complex flexbox/grid divs rather than standard <table> tags, AI can convert it to a structured spreadsheet.',
  aiExtractBtn: 'Analyze & Extract Table',
  aiPromptPlaceholder:
    'Optional instructions (e.g., extract only foreign exchange rates and 24h change)...',

  source: 'Source',
  pageTitle: 'Page Title',
  date: 'Extraction Date',

  batchExtracting: 'Extracting tables from URLs...',
  batchProgress: 'Processing {current} of {total}...',
  batchDownloadZip: 'Download ZIP (XLSX + CSV)',
  batchDownloadMergedCsv: 'Merged CSV',
  batchDownloadMergedXlsx: 'Merged Excel (.xlsx)',
  batchResultsTitle: 'Batch Processing Results',
  batchCompleted: 'Batch completed successfully!',
  batchCancel: 'Cancel',
  batchPause: 'Pause',
  batchResume: 'Resume',
  batchPresetBtn: 'Sample Batch (3 URLs)',
  batchUrlsDetected: '{count} valid URLs detected',
  batchStatusPending: 'Pending',
  batchStatusProcessing: 'Fetching & extracting...',
  batchStatusSuccess: 'Done ({count} tables)',
  batchStatusError: 'Failed to fetch',
  batchSummary: 'Total: {tables} tables across {urls} pages',
  batchEmptyNotice: 'Please enter at least one valid URL.',
  retryFailed: 'Retry Failed',
  clearResults: 'Clear Results',
  backToAllUrls: 'Back to All URLs',
  previewBtn: 'Preview',
  showingPreviewBtn: 'Showing (Back to All)',
  targetHeaderLabel: 'Target Header / Title Filter (Optional)',
  targetHeaderPlaceholder: 'e.g. Population, Country, Price...',
  batchExportLog: 'Log Report (.txt)',

  historyTitle: 'Recent Extraction History',
  historyEmpty: 'No saved extractions yet. Run a batch or paste HTML to automatically save it here.',
  historyLoad: 'Reload',
  historyDelete: 'Delete',
  historyClearAll: 'Clear History',
  historyStorageNote: 'Saved locally in your browser (localStorage).',

  templatesTitle: 'Site Templates',
  saveTemplateBtn: 'Save Current as Template',
  templateNamePlaceholder: 'Template name (e.g. MicroCrystal Products)',
  templateDelete: 'Remove',
  jsRenderedWarning: 'This page appears to render data via JavaScript (SPA). Try pasting the rendered HTML or using the AI Parser.',
  smartMatchHint: 'Matched by title & similar column headers',
  noMatchingRows: 'No rows match your current search/filter',
  noRowsInTable: 'This table has no rows',
};

export const arTranslations: typeof enTranslations = {
  appTitle: 'مستخرج جداول الويب إلى Excel و CSV',
  appSubtitle: 'استخرج جداول صفحات الويب إلى ملفات Excel (.xlsx) ملونة و CSV بدعم كامل للغة العربية (UTF-8)',
  navExtractor: 'المستخرج',
  navAiParser: 'محلل AI',
  navHistory: 'السجل',
  navGuide: 'دليل الاستخدام',
  documentation: 'التوثيق',

  batchTab: 'روابط متعددة (Batch)',
  htmlTab: 'لصق كود HTML',
  fileUploadTab: 'رفع ملف HTML',

  batchPlaceholder:
    'الصق عدة روابط (رابط واحد في كل سطر)... مثال:\nhttps://en.wikipedia.org/wiki/List_of_countries_by_population_(United_Nations)\nhttps://en.wikipedia.org/wiki/List_of_African_countries_by_population\nhttps://en.wikipedia.org/wiki/List_of_European_countries_by_population',
  htmlPlaceholder: 'الصق كود HTML هنا (يحتوي على وسوم <table> أو role="table")...',

  extractBtn: 'استخراج الجداول',
  batchExtractBtn: 'بدء الاستخراج المجمّع',
  extracting: 'جاري استخراج الجداول...',

  optionsTitle: 'خيارات متقدمة',
  cleanWhitespace: 'تنظيف المسافات الزائدة وفواصل الأسطر',
  extractLinks: 'استخراج الروابط بجانب النص',
  autoDetectHeaders: 'التعرف التلقائي على صفوف العناوين (<th>)',
  extractRowStatus: 'التقاط ألوان الصفوف والخلايا وحالاتها',
  includeStatusTag: 'تضمين عمود status_tag في التصدير',
  minRows: 'الحد الأدنى لعدد الصفوف',
  concurrencyLabel: 'روابط متوازية',
  delayLabel: 'تأخير (مللي ثانية)',

  stealthOn: 'الوضع الخفي: مفعّل',
  stealthOff: 'الوضع الخفي: متوقف',
  stealthDesc:
    'تجاوز حظر المواقع باستخدام مكتبة Apify got-scraping لمحاكاة بصمة متصفح Chrome/Edge وتفعيل HTTP/2 وتتبع قفزات التحويل (حتى 10 قفزات).',
  stealthActiveBadge: 'نشط · تخطي الحظر',
  stealthDisabledBadge: 'متوقف · جلب عادي',

  noTablesFound: 'لم يتم العثور على جداول في هذه الصفحة',
  noTablesHelp:
    'قد تكون الجداول تُعرض عبر JavaScript أو يمنع الموقع الطلبات الآلية. جرّب فتح الصفحة ونسخ كود HTML ولصقه في تبويب "لصق كود HTML".',

  tablesFoundCount: 'تم العثور على {count} جدول',
  downloadAllZip: 'تحميل كل الجداول (ZIP)',

  tablePreview: 'معاينة وتحرير الجدول',
  downloadCsv: 'تحميل CSV',
  downloadExcelBom: 'تحميل CSV (Excel UTF-8)',
  downloadXlsx: 'تحميل Excel (.xlsx)',
  copyTsv: 'نسخ لـ Excel / Sheets',
  copiedTsv: 'تم النسخ!',
  exportJson: 'تصدير JSON',
  exportMarkdown: 'تصدير Markdown',
  transposeTable: 'عكس الصفوف/الأعمدة',
  cleanEmptyRows: 'حذف الصفوف الفارغة',
  addRow: 'إضافة صف',
  addCol: 'إضافة عمود',
  deleteRow: 'حذف الصف',
  deleteCol: 'حذف العمود',

  searchInTable: 'ابحث داخل الجدول...',
  filterAllRows: 'كل الصفوف',
  filterColoredOnly: 'الملونة / المميزة فقط',
  rowsCount: 'الصفوف',
  colsCount: 'الأعمدة',

  excelArabicNote:
    'ملفات Excel (.xlsx) تحفظ ألوان الصفوف والخلايا وتجمّد العنوان وتفعّل الفلتر التلقائي. ملفات CSV تتضمن UTF-8 BOM.',

  aiParserTitle: 'المستخرج الذكي بالذكاء الاصطناعي',
  aiParserDesc:
    'إذا كانت الصفحة تستخدم تصميم divs معقد بدلاً من <table> التقليدية، يقوم الذكاء الاصطناعي بتحويلها إلى جدول منظم.',
  aiExtractBtn: 'تحليل واستخراج الجدول',
  aiPromptPlaceholder: 'تعليمات اختيارية (مثال: استخرج فقط أسعار العملات ونسبة التغير)...',

  source: 'المصدر',
  pageTitle: 'عنوان الصفحة',
  date: 'تاريخ الاستخراج',

  batchExtracting: 'جاري استخراج الجداول من الروابط...',
  batchProgress: 'معالجة {current} من {total}...',
  batchDownloadZip: 'تحميل ZIP (XLSX + CSV)',
  batchDownloadMergedCsv: 'CSV مدمج',
  batchDownloadMergedXlsx: 'Excel مدمج (.xlsx)',
  batchResultsTitle: 'نتائج المعالجة المجمّعة',
  batchCompleted: 'اكتملت المعالجة المجمّعة بنجاح!',
  batchCancel: 'إلغاء',
  batchPause: 'إيقاف مؤقت',
  batchResume: 'استئناف',
  batchPresetBtn: 'روابط تجريبية (3 روابط)',
  batchUrlsDetected: 'تم اكتشاف {count} رابط صالح',
  batchStatusPending: 'في الانتظار',
  batchStatusProcessing: 'جاري الجلب والاستخراج...',
  batchStatusSuccess: 'تم ({count} جداول)',
  batchStatusError: 'فشل الجلب',
  batchSummary: 'الإجمالي: {tables} جدول من {urls} صفحات',
  batchEmptyNotice: 'يرجى إدخال رابط واحد صالح على الأقل.',
  retryFailed: 'إعادة المحاولة للفاشلة',
  clearResults: 'مسح النتائج',
  backToAllUrls: 'العودة لعرض كل الروابط',
  previewBtn: 'معاينة',
  showingPreviewBtn: 'معروض (العودة للكل)',
  targetHeaderLabel: 'فلتر عنوان الجدول / الأعمدة (اختياري)',
  targetHeaderPlaceholder: 'مثال: Population, Price, Frequency...',
  batchExportLog: 'تقرير السجل (.txt)',

  historyTitle: 'سجل الاستخراجات الأخيرة',
  historyEmpty: 'لا توجد عمليات استخراج محفوظة بعد. نفّذ استخراجاً ليتم حفظه تلقائياً هنا.',
  historyLoad: 'إعادة تحميل',
  historyDelete: 'حذف',
  historyClearAll: 'مسح السجل',
  historyStorageNote: 'يتم الحفظ محلياً في المتصفح (localStorage).',

  templatesTitle: 'قوالب المواقع المحفوظة',
  saveTemplateBtn: 'حفظ الإعدادات كقالب',
  templateNamePlaceholder: 'اسم القالب (مثال: منتجات MicroCrystal)',
  templateDelete: 'حذف',
  jsRenderedWarning: 'يبدو أن هذه الصفحة تعتمد على JavaScript لعرض البيانات (SPA). جرّب لصق الـ HTML بعد التحميل أو استخدام محلل AI.',
  smartMatchHint: 'مطابقة بالاسم وتشابه عناوين الأعمدة',
  noMatchingRows: 'لا توجد صفوف مطابقة للبحث أو الفلتر الحالي',
  noRowsInTable: 'هذا الجدول لا يحتوي على أي صفوف',
};

export type Translations = typeof enTranslations;

export function getTranslations(lang: AppLanguage): Translations {
  return lang === 'ar' ? arTranslations : enTranslations;
}

// Default export for backward compatibility
export const translations = enTranslations;
