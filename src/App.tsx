import { useState, useEffect } from 'react';
import { Navbar, NavTab } from './components/Navbar.js';
import { ExtractorInput } from './components/ExtractorInput.js';
import { TableListView } from './components/TableListView.js';
import { TableEditor } from './components/TableEditor.js';
import { AiExtractorView } from './components/AiExtractorView.js';
import { HistoryView } from './components/HistoryView.js';
import { HelpGuideModal } from './components/HelpGuideModal.js';
import { getTranslations } from './utils/i18n.js';
import {
  AppLanguage,
  ExtractedTable,
  ExtractionOptions,
  BatchUrlItem,
  HistoryEntry,
} from './types/table.js';
import { extractTablesFromHtml } from './utils/tableExtractor.js';
import {
  createMergedCsvByTableTitle,
  downloadFile,
  sanitizeFilename,
} from './utils/csvExporter.js';
import { exportTablesByTitleToXlsx } from './utils/excelExporter.js';
import {
  loadHistory,
  saveHistoryEntry,
  deleteHistoryEntry,
  clearHistory,
  loadLanguage,
  saveLanguage,
  loadSavedOptions,
  saveOptions,
  createBatchTablesFromItems,
} from './utils/storage.js';
import {
  AlertCircle,
  AlertTriangle,
  FileSpreadsheet,
  ExternalLink,
  ArrowLeft,
  Layers,
  Sparkles,
} from 'lucide-react';

const DEFAULT_OPTIONS: ExtractionOptions = {
  cleanWhitespace: true,
  extractLinks: false,
  autoDetectHeaders: true,
  extractRowStatus: true,
  includeStatusTag: true,
  minRows: 1,
  stealthMode: true,
  concurrency: 3,
  requestDelayMs: 0,
};

export default function App() {
  const [lang, setLang] = useState<AppLanguage>(() => loadLanguage());
  const [options, setOptions] = useState<ExtractionOptions>(() => ({
    ...DEFAULT_OPTIONS,
    ...(loadSavedOptions() || {}),
  }));
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);

  const [activeNavTab, setActiveNavTab] = useState<NavTab>('extractor');
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [spaWarningVisible, setSpaWarningVisible] = useState(false);

  const [pageTitle, setPageTitle] = useState<string>('Batch Extraction Dashboard');
  const [sourceUrl, setSourceUrl] = useState<string>('Batch Processing');
  const [tables, setTables] = useState<ExtractedTable[]>([]);
  const [selectedTableId, setSelectedTableId] = useState<string>('');
  const [batchItems, setBatchItems] = useState<BatchUrlItem[]>([]);
  const [batchTables, setBatchTables] = useState<ExtractedTable[]>([]);
  const [previewedUrl, setPreviewedUrl] = useState<string | null>(null);

  useEffect(() => {
    setHistoryEntries(loadHistory());
  }, []);

  const t = getTranslations(lang);

  const handleToggleLang = () => {
    const next: AppLanguage = lang === 'en' ? 'ar' : 'en';
    setLang(next);
    saveLanguage(next);
  };

  const handleOptionsChange = (next: ExtractionOptions) => {
    setOptions(next);
    saveOptions(next);
  };

  const handleExtract = async ({
    html,
    options: extractOpts,
  }: {
    html?: string;
    options: ExtractionOptions;
  }) => {
    setIsLoading(true);
    setErrorMessage(null);
    setSpaWarningVisible(false);

    try {
      if (html) {
        const result = extractTablesFromHtml(html, extractOpts);
        if (result.tables.length === 0) {
          if (result.jsRenderedLikely) {
            setSpaWarningVisible(true);
          }
          throw new Error(t.noTablesFound);
        }
        const uniqueTables = result.tables.map((tbl, i) => ({
          ...tbl,
          id: `single-${i}-${tbl.id}`,
          pageTitle: result.pageTitle || 'Manual HTML Code',
        }));
        const title = result.pageTitle || 'Manual HTML Code';
        setTables(uniqueTables);
        setPageTitle(title);
        setSourceUrl('Direct HTML Snippet');
        setSelectedTableId(uniqueTables[0].id);
        setBatchItems([]);
        setBatchTables([]);
        setPreviewedUrl(null);
        setSpaWarningVisible(Boolean(result.jsRenderedLikely));

        const nextHistory = saveHistoryEntry({
          mode: 'html',
          title,
          sourceLabel: 'Direct HTML Snippet',
          tables: uniqueTables,
        });
        setHistoryEntries(nextHistory);
      }
      setActiveNavTab('extractor');
    } catch (err: unknown) {
      const error = err as Error;
      setErrorMessage(error.message || 'An unexpected error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAiExtractedSuccess = (newTables: ExtractedTable[], title: string) => {
    const uniqueTables = newTables.map((tbl, i) => ({
      ...tbl,
      id: `ai-${i}-${tbl.id}`,
      pageTitle: title,
    }));
    setTables(uniqueTables);
    setPageTitle(title);
    setSourceUrl('AI Semantic Extraction');
    if (uniqueTables.length > 0) {
      setSelectedTableId(uniqueTables[0].id);
      const nextHistory = saveHistoryEntry({
        mode: 'ai',
        title,
        sourceLabel: 'AI Semantic Extraction',
        tables: uniqueTables,
      });
      setHistoryEntries(nextHistory);
    }
    setBatchItems([]);
    setBatchTables([]);
    setPreviewedUrl(null);
    setSpaWarningVisible(false);
    setActiveNavTab('extractor');
  };

  const handleUpdateTable = (updatedTable: ExtractedTable) => {
    setTables((prev) =>
      prev.map((tbl) => (tbl.id === updatedTable.id ? updatedTable : tbl))
    );
    setBatchTables((prev) =>
      prev.map((tbl) => (tbl.id === updatedTable.id ? updatedTable : tbl))
    );
    setBatchItems((prev) =>
      prev.map((it) => {
        if (!it.tables || it.tables.length === 0) return it;
        const matched = it.tables.some(
          (tbl) => tbl.id === updatedTable.id || (updatedTable.id.endsWith(tbl.id) && tbl.index === updatedTable.index)
        );
        if (!matched) return it;
        return {
          ...it,
          tables: it.tables.map((tbl) =>
            tbl.id === updatedTable.id || (updatedTable.id.endsWith(tbl.id) && tbl.index === updatedTable.index)
              ? { ...updatedTable, id: tbl.id }
              : tbl
          ),
        };
      })
    );
  };

  const handleBatchPreviewUrl = (urlTables: ExtractedTable[], title: string, url: string) => {
    if (!urlTables || urlTables.length === 0) return;
    const uniquePreviewTables = urlTables.map((tbl, i) => ({
      ...tbl,
      id: `preview-${i}-${tbl.id}`,
    }));
    setTables(uniquePreviewTables);
    setSelectedTableId(uniquePreviewTables[0].id);
    setPageTitle(title);
    setSourceUrl(url);
    setPreviewedUrl(url);
  };

  const handleBackToAllBatch = () => {
    const sourceTables =
      batchTables.length > 0
        ? batchTables
        : createBatchTablesFromItems(batchItems);

    if (sourceTables.length === 0) return;
    setTables(sourceTables);
    setSelectedTableId(sourceTables[0].id);
    setPageTitle('Batch Extraction Results');
    setSourceUrl('Multiple URLs Batch');
    setPreviewedUrl(null);
  };

  const handleBatchFinished = (allTables: ExtractedTable[], items: BatchUrlItem[]) => {
    const hasSpaOnly = items.some((it) => it.jsRenderedLikely && (it.tables?.length || 0) === 0);
    setSpaWarningVisible(hasSpaOnly);
    setBatchItems(items);

    if (allTables.length > 0) {
      const uniqueTables = allTables.map((tbl, i) => ({
        ...tbl,
        id: `batch-${i}-${tbl.id}`,
      }));
      setBatchTables(uniqueTables);
      setTables(uniqueTables);
      setSelectedTableId(uniqueTables[0].id);
      setPageTitle('Batch Extraction Results');
      setSourceUrl('Multiple URLs Batch');
      setPreviewedUrl(null);

      const successUrls = items.filter((it) => it.status === 'success' && (it.tables?.length || 0) > 0);
      const firstTitle =
        successUrls.length === 1
          ? successUrls[0].pageTitle || successUrls[0].url
          : `Batch (${successUrls.length} URLs)`;
      const sourceLabel =
        successUrls.length === 1
          ? successUrls[0].url
          : `${successUrls.length} URLs · ${items.length} total`;

      const nextHistory = saveHistoryEntry({
        mode: 'batch',
        title: firstTitle,
        sourceLabel,
        tables: uniqueTables,
        batchItems: items,
      });
      setHistoryEntries(nextHistory);
    }
  };

  const handleLoadHistoryEntry = (entry: HistoryEntry) => {
    setErrorMessage(null);
    setSpaWarningVisible(false);
    setPreviewedUrl(null);

    if (entry.mode === 'batch' && entry.batchItems && entry.batchItems.length > 0) {
      setBatchItems(entry.batchItems);
      const rebuilt = entry.tables.length > 0 ? entry.tables : createBatchTablesFromItems(entry.batchItems);
      setBatchTables(rebuilt);
      setTables(rebuilt);
      setSelectedTableId(rebuilt[0]?.id || '');
    } else {
      setBatchItems([]);
      setBatchTables([]);
      setTables(entry.tables);
      setSelectedTableId(entry.tables[0]?.id || '');
    }

    setPageTitle(entry.title);
    setSourceUrl(entry.sourceLabel);
    setActiveNavTab('extractor');
  };

  const handleDeleteHistoryEntry = (id: string) => {
    setHistoryEntries(deleteHistoryEntry(id));
  };

  const handleClearHistory = () => {
    clearHistory();
    setHistoryEntries([]);
  };

  const handleClearResults = () => {
    setTables([]);
    setSelectedTableId('');
    setBatchItems([]);
    setBatchTables([]);
    setPreviewedUrl(null);
    setSpaWarningVisible(false);
    setPageTitle('Batch Extraction Dashboard');
    setSourceUrl('Batch Processing');
  };

  const selectedTable = tables.find((tbl) => tbl.id === selectedTableId) || tables[0];

  const handleDownloadAllByTitle = (
    title: string,
    format: 'xlsx' | 'csv',
    targetHeaders?: string[]
  ) => {
    const successBatch = batchItems.filter(
      (item) => item.status === 'success' && (item.tables?.length || 0) > 0
    );
    const itemsSource =
      successBatch.length > 0
        ? successBatch
        : tables.length > 0
        ? [{ url: sourceUrl, pageTitle, tables }]
        : [];
    if (itemsSource.length === 0) return;

    const includeStatusTag = options.includeStatusTag ?? true;
    if (format === 'xlsx') {
      exportTablesByTitleToXlsx(
        itemsSource,
        title,
        `merged_batch_${sanitizeFilename(title)}_${new Date().toISOString().slice(0, 10)}.xlsx`,
        { includeStatusTag, targetHeaders }
      );
    } else {
      const mergedContent = createMergedCsvByTableTitle(
        itemsSource,
        title,
        { delimiter: ',', includeBom: true, includeStatusTag },
        targetHeaders
      );
      downloadFile(
        mergedContent,
        `merged_batch_${sanitizeFilename(title)}.csv`,
        'text/csv;charset=utf-8;'
      );
    }
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans"
    >
      {/* Top Bar Contract (3 zones) */}
      <Navbar
        activeTab={activeNavTab}
        onSelectTab={setActiveNavTab}
        onOpenGuide={() => setIsGuideOpen(true)}
        lang={lang}
        onToggleLang={handleToggleLang}
        historyCount={historyEntries.length}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero & Intro Statement */}
        <div className="border-b border-slate-200 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {t.appTitle}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-3xl leading-relaxed">
                {t.appSubtitle}
              </p>
            </div>

            {/* Quick Helper Actions */}
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>XLSX / RFC 4180 UTF-8</span>
              </span>
            </div>
          </div>
        </div>

        {/* View Switcher: History, AI Parser, or Extractor */}
        {activeNavTab === 'history' ? (
          <HistoryView
            entries={historyEntries}
            lang={lang}
            onLoadEntry={handleLoadHistoryEntry}
            onDeleteEntry={handleDeleteHistoryEntry}
            onClearAll={handleClearHistory}
          />
        ) : activeNavTab === 'ai' ? (
          <AiExtractorView
            onSuccess={handleAiExtractedSuccess}
            onCancel={() => setActiveNavTab('extractor')}
          />
        ) : (
          <ExtractorInput
            onExtract={handleExtract}
            isLoading={isLoading}
            onSwitchToAi={() => setActiveNavTab('ai')}
            onBatchPreviewUrl={handleBatchPreviewUrl}
            onBackToAllBatch={handleBackToAllBatch}
            previewedUrl={previewedUrl}
            onBatchFinished={handleBatchFinished}
            lang={lang}
            options={options}
            onOptionsChange={handleOptionsChange}
          />
        )}

        {/* SPA / JS-rendered Warning Banner */}
        {spaWarningVisible && activeNavTab !== 'history' && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-start gap-2.5 flex-1 min-w-[240px]">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">{t.jsRenderedWarning}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveNavTab('ai')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.navAiParser}</span>
              </button>
              <button
                type="button"
                onClick={() => setSpaWarningVisible(false)}
                className="text-amber-700 hover:text-amber-900 font-mono text-xs px-2 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && activeNavTab !== 'history' && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <div className="font-semibold">{errorMessage}</div>
              <div className="text-red-600">{t.noTablesHelp}</div>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-800 font-mono text-xs px-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Extracted Tables Section */}
        {tables.length > 0 && activeNavTab !== 'history' && (
          <div className="space-y-5">
            {/* Source Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-2">
                {previewedUrl && (batchTables.length > 0 || batchItems.some(it => it.status === 'success')) && (
                  <button
                    type="button"
                    onClick={handleBackToAllBatch}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <Layers className="w-3.5 h-3.5" />
                    <span>{t.backToAllUrls} ({batchTables.length})</span>
                  </button>
                )}
                <span>{t.source}:</span>
                <span className="font-medium text-slate-800 truncate max-w-md">
                  {pageTitle}
                </span>
                {sourceUrl.startsWith('http') && (
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-blue-600 hover:text-blue-800 inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="text-slate-400 font-mono text-[11px] flex items-center gap-3">
                {new Date().toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                <button
                  onClick={handleClearResults}
                  className="text-xs text-red-600 hover:text-red-800 font-medium cursor-pointer"
                >
                  {t.clearResults}
                </button>
              </div>
            </div>

            {/* If more than 1 table found: show table selection strip */}
            {tables.length > 1 && (
              <TableListView
                tables={tables}
                selectedTableId={selectedTableId}
                onSelectTable={setSelectedTableId}
                lang={lang}
                includeStatusTag={options.includeStatusTag ?? true}
              />
            )}

            {/* Active Table Viewer & Interactive Data Grid */}
            {selectedTable && (
              <TableEditor
                key={selectedTable.id}
                table={selectedTable}
                onUpdateTable={handleUpdateTable}
                onDownloadAllByTitle={handleDownloadAllByTitle}
                lang={lang}
                includeStatusTag={options.includeStatusTag ?? true}
                showBatchMergeButtons={
                  batchItems.some((it) => it.status === 'success') || tables.length > 1
                }
              />
            )}
          </div>
        )}
      </main>

      {/* Guide Modal */}
      <HelpGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
