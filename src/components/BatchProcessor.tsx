import React, { useState, useRef } from 'react';
import { getTranslations } from '../utils/i18n.js';
import { AppLanguage, BatchUrlItem, ExtractionOptions, ExtractedTable } from '../types/table.js';
import { createMergedCsv, tableToCsv, sanitizeFilename, downloadFile } from '../utils/csvExporter.js';
import {
  exportBatchToXlsx,
  buildBatchXlsxBuffer,
  buildTableXlsxBuffer,
} from '../utils/excelExporter.js';
import JSZip from 'jszip';
import {
  Layers,
  Play,
  Pause,
  Square,
  Download,
  Archive,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Sparkles,
  ExternalLink,
  Eye,
  RefreshCw,
  Trash2,
  FileText,
  Route,
  AlertTriangle,
} from 'lucide-react';

interface BatchProcessorProps {
  options: ExtractionOptions;
  lang: AppLanguage;
  onSelectUrlForPreview: (tables: ExtractedTable[], pageTitle: string, sourceUrl: string) => void;
  onBackToAllUrls?: () => void;
  previewedUrl?: string | null;
  onBatchFinished?: (allTables: ExtractedTable[], items: BatchUrlItem[]) => void;
}

const SAMPLE_BATCH_URLS = [
  'https://en.wikipedia.org/wiki/List_of_countries_by_population_(United_Nations)',
  'https://en.wikipedia.org/wiki/List_of_African_countries_by_population',
  'https://en.wikipedia.org/wiki/List_of_European_countries_by_population'
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const BatchProcessor: React.FC<BatchProcessorProps> = ({
  options,
  lang,
  onSelectUrlForPreview,
  onBackToAllUrls,
  previewedUrl,
  onBatchFinished,
}) => {
  const t = getTranslations(lang);
  const [urlsInput, setUrlsInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [items, setItems] = useState<BatchUrlItem[]>([]);
  const [isZipping, setIsZipping] = useState(false);
  const cancelRequestedRef = useRef(false);
  const pausedRef = useRef(false);

  // Parse entered URLs and remove duplicates
  const rawUrls = urlsInput
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.startsWith('#'));

  const parsedUrls = Array.from(new Set(rawUrls));
  const duplicateCount = rawUrls.length - parsedUrls.length;

  const handleLoadSampleUrls = () => {
    setUrlsInput(SAMPLE_BATCH_URLS.join('\n'));
  };

  const handleTogglePause = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setIsPaused(next);
  };

  const processItemsList = async (targetItems: BatchUrlItem[]) => {
    cancelRequestedRef.current = false;
    pausedRef.current = false;
    setIsPaused(false);
    setIsRunning(true);

    const latestItems: BatchUrlItem[] = [...targetItems];
    const indicesToProcess: number[] = [];
    for (let i = 0; i < targetItems.length; i++) {
      if (targetItems[i].status !== 'success') {
        indicesToProcess.push(i);
      }
    }

    const workerCount = Math.max(1, Math.min(5, options.concurrency ?? 3));
    const delayMs = Math.max(0, options.requestDelayMs ?? 0);
    let cursor = 0;

    const runWorker = async () => {
      while (true) {
        if (cancelRequestedRef.current) break;

        while (pausedRef.current && !cancelRequestedRef.current) {
          await sleep(150);
        }
        if (cancelRequestedRef.current) break;

        const queuePos = cursor++;
        if (queuePos >= indicesToProcess.length) break;

        const i = indicesToProcess[queuePos];
        const item = latestItems[i];
        if (!item) continue;

        if (delayMs > 0 && queuePos > 0) {
          await sleep(delayMs);
        }
        if (cancelRequestedRef.current) break;

        latestItems[i] = { ...item, status: 'processing' };
        setItems([...latestItems]);

        let formattedUrl = item.url;
        if (!/^https?:\/\//i.test(formattedUrl)) {
          formattedUrl = 'https://' + formattedUrl;
        }

        try {
          const response = await fetch('/api/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              url: formattedUrl,
              options,
            }),
          });

          const data = await response.json();

          if (cancelRequestedRef.current) break;

          if (!response.ok || !data.success) {
            throw new Error(data.error || 'Failed to extract tables');
          }

          const extractedTables: ExtractedTable[] = (data.tables || []).map(
            (tbl: ExtractedTable) => ({
              ...tbl,
              sourceUrl: tbl.sourceUrl || formattedUrl,
              pageTitle: tbl.pageTitle || data.pageTitle || 'Web Page',
            })
          );

          latestItems[i] = {
            ...item,
            status: 'success',
            pageTitle: data.pageTitle || 'Web Page',
            tables: extractedTables,
            tableCount: extractedTables.length,
            hops: data.hops || [],
            jsRenderedLikely: Boolean(data.jsRenderedLikely),
            error: undefined,
          };
          setItems([...latestItems]);
        } catch (err: unknown) {
          if (cancelRequestedRef.current) break;

          const error = err as Error;
          latestItems[i] = {
            ...item,
            status: 'error',
            error: error.message || 'Network / parsing error',
            tables: [],
            tableCount: 0,
          };
          setItems([...latestItems]);
        }
      }
    };

    const workers = Array.from(
      { length: Math.min(workerCount, Math.max(1, indicesToProcess.length)) },
      () => runWorker()
    );
    await Promise.all(workers);

    pausedRef.current = false;
    setIsPaused(false);
    setIsRunning(false);

    const allCollectedTables: ExtractedTable[] = [];
    latestItems.forEach((it) => {
      if (it.status === 'success' && it.tables?.length) {
        allCollectedTables.push(...it.tables);
      }
    });

    if (onBatchFinished && (allCollectedTables.length > 0 || latestItems.some(it => it.jsRenderedLikely))) {
      onBatchFinished(allCollectedTables, latestItems);
    }
  };

  const handleStartBatch = async () => {
    if (parsedUrls.length === 0 || isRunning) return;

    const initialItems: BatchUrlItem[] = parsedUrls.map((url, idx) => ({
      id: `batch-${idx + 1}-${Date.now()}`,
      url,
      status: 'pending',
      tables: [],
    }));

    setItems(initialItems);
    await processItemsList(initialItems);
  };

  const handleRetryFailed = async () => {
    const failedItems = items.filter(it => it.status === 'error');
    if (failedItems.length === 0 || isRunning) return;

    const resetItems = items.map(it =>
      it.status === 'error' ? { ...it, status: 'pending' as const, error: undefined } : it
    );
    setItems(resetItems);
    await processItemsList(resetItems);
  };

  const handleClearResults = () => {
    if (isRunning) return;
    setItems([]);
  };

  const handleCancelBatch = () => {
    cancelRequestedRef.current = true;
    pausedRef.current = false;
    setIsPaused(false);
    setIsRunning(false);
  };

  const includeStatusTag = options.includeStatusTag ?? true;

  // Stats calculation
  const totalCompleted = items.filter(
    item => item.status === 'success' || item.status === 'error'
  ).length;
  const totalSuccess = items.filter(item => item.status === 'success').length;
  const totalFailed = items.filter(item => item.status === 'error').length;
  const totalTablesCount = items.reduce(
    (acc, item) => acc + (item.tables?.length || 0),
    0
  );
  const progressPercent =
    items.length > 0 ? Math.round((totalCompleted / items.length) * 100) : 0;

  // Download All as ZIP (styled XLSX + CSV)
  const handleDownloadZip = async () => {
    const successItems = items.filter(
      item => item.status === 'success' && (item.tables?.length || 0) > 0
    );
    if (successItems.length === 0 || isZipping) return;

    setIsZipping(true);
    try {
      const zip = new JSZip();

      successItems.forEach((item, urlIdx) => {
        const urlDomain = new URL(
          item.url.startsWith('http') ? item.url : `https://${item.url}`
        ).hostname.replace('www.', '');
        const safeDomain = sanitizeFilename(urlDomain, 'domain');

        item.tables?.forEach((table, tblIdx) => {
          const safeName = sanitizeFilename(table.name || `table_${tblIdx + 1}`);
          const baseName = `${urlIdx + 1}_${safeDomain}_table${tblIdx + 1}_${safeName}`;
          const csv = tableToCsv(table, {
            delimiter: ',',
            includeBom: true,
            includeStatusTag,
          });
          zip.file(`csv/${baseName}.csv`, csv);

          const xlsxBuf = buildTableXlsxBuffer(table, { includeStatusTag });
          zip.file(`xlsx/${baseName}.xlsx`, xlsxBuf);
        });
      });

      const mergedCsv = createMergedCsv(
        successItems.map(item => ({
          url: item.url,
          pageTitle: item.pageTitle,
          tables: item.tables || [],
        })),
        { delimiter: ',', includeBom: true, includeStatusTag }
      );
      zip.file('_merged_all_tables.csv', mergedCsv);

      const mergedXlsx = buildBatchXlsxBuffer(
        successItems.map(item => ({
          url: item.url,
          pageTitle: item.pageTitle,
          tables: item.tables || [],
        })),
        { includeStatusTag }
      );
      if (mergedXlsx) {
        zip.file('_merged_all_tables.xlsx', mergedXlsx);
      }

      const summaryText = generateLogReportContent();
      zip.file('batch_summary.txt', summaryText);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `batch_tables_${new Date().toISOString().slice(0, 10)}.zip`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error('ZIP generation error:', e);
    } finally {
      setIsZipping(false);
    }
  };

  // Generate detailed log report as clean text
  const generateLogReportContent = (): string => {
    const failedItems = items.filter(item => item.status === 'error');
    const successItems = items.filter(item => item.status === 'success');
    const pendingItems = items.filter(item => item.status === 'pending' || item.status === 'processing');

    const timestamp = new Date().toISOString();
    const formattedDate = new Date().toLocaleString('en-US', {
      dateStyle: 'full',
      timeStyle: 'long',
    });

    let report = `================================================================================
BATCH WEB TABLE EXTRACTION - LOG & AUDIT REPORT
================================================================================
Generated:         ${formattedDate} (${timestamp})
Total URLs:        ${items.length}
Successful URLs:   ${successItems.length}
Failed URLs:       ${failedItems.length}
Pending / Other:   ${pendingItems.length}
Total Tables Found: ${totalTablesCount}
================================================================================

`;

    // 1. FAILED URLS BREAKDOWN
    report += `--------------------------------------------------------------------------------
1. FAILED URLS & ENCOUNTERED ERRORS (${failedItems.length})
--------------------------------------------------------------------------------\n`;

    if (failedItems.length === 0) {
      report += `No failures recorded. All URLs processed successfully!\n\n`;
    } else {
      failedItems.forEach((item, idx) => {
        report += `[FAILED #${idx + 1}]\n`;
        report += `  Target URL:     ${item.url}\n`;
        report += `  Status:         ERROR\n`;
        report += `  Specific Error: ${item.error || 'Failed to fetch or parse web page.'}\n`;
        report += `  Troubleshoot:   - Check if the site requires login/authentication or blocks scrapers.\n`;
        report += `                  - Try copying the page HTML and pasting into "Paste Raw HTML" mode.\n`;
        report += `                  - Ensure the URL is accessible from your network.\n\n`;
      });
    }

    // 2. SUCCESSFUL URLS BREAKDOWN
    report += `--------------------------------------------------------------------------------
2. SUCCESSFUL URLS & EXTRACTED TABLES (${successItems.length})
--------------------------------------------------------------------------------\n`;

    if (successItems.length === 0) {
      report += `No successful extractions in this batch.\n\n`;
    } else {
      successItems.forEach((item, idx) => {
        report += `[SUCCESS #${idx + 1}]\n`;
        report += `  Target URL:     ${item.url}\n`;
        report += `  Page Title:     ${item.pageTitle || 'Untitled Page'}\n`;
        report += `  Tables Found:   ${item.tables?.length || 0}\n`;
        if (item.jsRenderedLikely) {
          report += `  SPA Warning:    Page likely renders data via JavaScript (try rendered HTML or AI Parser).\n`;
        }
        if (item.hops && item.hops.length > 0) {
          report += `  HopTrace (${item.hops.length} Hops):\n`;
          item.hops.forEach(h => {
            report += `    Hop ${h.hop}: [HTTP ${h.statusCode}] ${h.url}${h.redirectLocation ? ` -> ${h.redirectLocation}` : ''} (${h.timingMs || 0}ms)\n`;
          });
        }
        if (item.tables && item.tables.length > 0) {
          item.tables.forEach((t, tIdx) => {
            report += `    Table ${tIdx + 1}: "${t.name}" -> ${t.rowCount} rows, ${t.colCount} columns\n`;
          });
        }
        report += `\n`;
      });
    }

    // 3. MASTER LOG MANIFEST
    report += `--------------------------------------------------------------------------------
3. FULL BATCH RUN MANIFEST
--------------------------------------------------------------------------------\n`;
    items.forEach((item, idx) => {
      const num = String(idx + 1).padStart(3, ' ');
      const status = item.status.toUpperCase().padEnd(10, ' ');
      const details = item.status === 'error'
        ? `[ERROR] ${item.error || 'Failed'}`
        : item.status === 'success'
        ? `[OK] ${item.tables?.length || 0} tables extracted`
        : `[${item.status}]`;
      report += `${num}. [${status}] ${item.url} -> ${details}\n`;
    });

    report += `\n================================================================================
END OF LOG REPORT
================================================================================\n`;

    return report;
  };

  // Export Batch Log Report as a .txt file
  const handleExportLogReport = () => {
    if (items.length === 0) return;
    const reportText = generateLogReportContent();
    const dateStr = new Date().toISOString().slice(0, 10);
    const timeStr = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    const filename = `batch_log_report_${dateStr}_${timeStr}.txt`;
    downloadFile(reportText, filename, 'text/plain;charset=utf-8;');
  };

  // Download Merged CSV
  const handleDownloadMergedCsv = () => {
    const successItems = items.filter(
      item => item.status === 'success' && (item.tables?.length || 0) > 0
    );
    if (successItems.length === 0) return;

    const mergedContent = createMergedCsv(
      successItems.map(item => ({
        url: item.url,
        pageTitle: item.pageTitle,
        tables: item.tables || [],
      })),
      { delimiter: ',', includeBom: true, includeStatusTag }
    );

    const filename = `merged_batch_tables_${new Date().toISOString().slice(0, 10)}.csv`;
    downloadFile(mergedContent, filename, 'text/csv;charset=utf-8;');
  };

  // Download Merged Excel (.xlsx) with Preserved Colors & Formats
  const handleDownloadMergedXlsx = () => {
    const successItems = items.filter(
      item => item.status === 'success' && (item.tables?.length || 0) > 0
    );
    if (successItems.length === 0) return;

    exportBatchToXlsx(
      successItems.map(item => ({
        url: item.url,
        pageTitle: item.pageTitle,
        tables: item.tables || [],
      })),
      `batch_tables_styled_${new Date().toISOString().slice(0, 10)}.xlsx`,
      { includeStatusTag }
    );
  };

  return (
    <div className="space-y-4">
      {/* URL Input Form */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>URL List (one URL per line, duplicates auto-removed):</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleUrls}
              disabled={isRunning}
              className="text-[11px] font-medium text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>{t.batchPresetBtn}</span>
            </button>
            {urlsInput && (
              <button
                type="button"
                onClick={() => setUrlsInput('')}
                disabled={isRunning}
                className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <textarea
          dir="ltr"
          rows={5}
          value={urlsInput}
          onChange={e => setUrlsInput(e.target.value)}
          disabled={isRunning}
          placeholder={t.batchPlaceholder}
          className="w-full p-3.5 rounded-lg border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 text-slate-900 placeholder-slate-400 text-xs font-mono transition-all outline-none resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 mt-2 text-xs">
          <div className="text-slate-500 font-mono text-[11px] flex items-center gap-2">
            <span>{t.batchUrlsDetected.replace('{count}', String(parsedUrls.length))}</span>
            {duplicateCount > 0 && (
              <span className="text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                ({duplicateCount} duplicate{duplicateCount > 1 ? 's' : ''} removed)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isRunning ? (
              <>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="h-10 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{t.batchResume}</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>{t.batchPause}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCancelBatch}
                  className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>{t.batchCancel}</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleStartBatch}
                disabled={parsedUrls.length === 0}
                className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium text-xs flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t.batchExtractBtn}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Progress Bar */}
      {isRunning && (
        <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
          <div className="flex items-center justify-between text-xs text-blue-900 font-medium">
            <span className="flex items-center gap-2">
              {isPaused ? (
                <Pause className="w-4 h-4 text-amber-600" />
              ) : (
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              )}
              <span>
                {isPaused ? t.batchPause : t.batchProgress
                  .replace('{current}', String(Math.min(totalCompleted + 1, items.length)))
                  .replace('{total}', String(items.length))}
              </span>
              <span className="text-[11px] font-mono text-blue-700">
                ({options.concurrency ?? 3}x parallel)
              </span>
            </span>
            <span className="font-mono tabular-nums">{progressPercent}%</span>
          </div>
          <div className="w-full bg-blue-200/60 rounded-full h-2 overflow-hidden">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${isPaused ? 'bg-amber-500' : 'bg-blue-600'}`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Batch Results & Action Center */}
      {items.length > 0 && (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
          {/* Header Summary Banner */}
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>{t.batchResultsTitle}</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                {t.batchSummary
                  .replace('{tables}', String(totalTablesCount))
                  .replace('{urls}', String(totalSuccess))}
                {totalFailed > 0 && ` (${totalFailed} failed)`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {previewedUrl && onBackToAllUrls && (
                <button
                  type="button"
                  onClick={onBackToAllUrls}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t.backToAllUrls}</span>
                </button>
              )}

              {totalFailed > 0 && !isRunning && (
                <button
                  type="button"
                  onClick={handleRetryFailed}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.retryFailed} ({totalFailed})</span>
                </button>
              )}

              {totalTablesCount > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={isZipping || isRunning}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
                  >
                    {isZipping ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Archive className="w-3.5 h-3.5" />
                    )}
                    <span>{t.batchDownloadZip}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMergedCsv}
                    disabled={isRunning}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.batchDownloadMergedCsv}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMergedXlsx}
                    disabled={isRunning}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-medium text-xs rounded-lg transition-colors shadow-xs cursor-pointer"
                    title={t.excelArabicNote}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t.batchDownloadMergedXlsx}</span>
                  </button>
                </>
              )}

              {!isRunning && items.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportLogReport}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-lg border border-slate-300 transition-colors shadow-xs cursor-pointer"
                  title="Export detailed log report with failures and errors as a .txt file"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-600" />
                  <span>{t.batchExportLog}</span>
                </button>
              )}

              {!isRunning && (
                <button
                  type="button"
                  onClick={handleClearResults}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs rounded-lg transition-colors cursor-pointer"
                  title="Clear results list"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.clearResults}</span>
                </button>
              )}
            </div>
          </div>

          {/* Queue List of Items */}
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto custom-scrollbar">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className={`p-3 transition-colors flex flex-wrap items-center justify-between gap-3 text-xs ${
                  item.status === 'error'
                    ? 'bg-red-50/70 border-l-4 border-l-red-500'
                    : previewedUrl === item.url
                    ? 'bg-blue-50/70 border-l-4 border-l-blue-600'
                    : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="font-mono text-[10px] text-slate-400 w-5 shrink-0">
                    #{idx + 1}
                  </span>

                  {item.status === 'processing' ? (
                    <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
                  ) : item.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : item.status === 'error' ? (
                    <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-800 truncate" title={item.url}>
                        {item.url}
                      </span>
                      <a
                        href={item.url.startsWith('http') ? item.url : `https://${item.url}`}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-slate-400 hover:text-blue-600 shrink-0"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {item.pageTitle && (
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {item.pageTitle}
                      </div>
                    )}
                    {item.error && (
                      <div className="text-[11px] text-red-600 truncate mt-0.5">
                        {item.error}
                      </div>
                    )}
                  </div>
                </div>

                {/* Status & Preview Affordance */}
                <div className="flex items-center gap-2 shrink-0">
                  {item.hops && item.hops.length > 0 && (
                    <span
                      className="font-mono text-[10px] text-indigo-700 bg-indigo-50/90 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 cursor-help"
                      title={item.hops
                        .map(
                          (h) =>
                            `Hop ${h.hop}: [${h.statusCode}] ${h.url}${
                              h.redirectLocation ? ` → ${h.redirectLocation}` : ''
                            } (${h.timingMs || 0}ms)`
                        )
                        .join('\n')}
                    >
                      <Route className="w-3 h-3 text-indigo-500" />
                      <span>
                        {item.hops.length > 1
                          ? `${item.hops.length} Hops (${item.hops.map((h) => h.statusCode).join('→')})`
                          : 'Direct (1 Hop)'}
                      </span>
                    </span>
                  )}

                  {item.jsRenderedLikely && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded"
                      title={t.jsRenderedWarning}
                    >
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      <span>SPA / JS</span>
                    </span>
                  )}

                  {item.status === 'success' && (
                    <span className="font-mono text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                      {item.tableCount} tables
                    </span>
                  )}

                  {item.status === 'error' && (
                    <span className="font-mono text-[11px] text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-100">
                      Failed
                    </span>
                  )}

                  {item.status === 'success' && item.tables && item.tables.length > 0 && (() => {
                    const isPreviewingThis = previewedUrl === item.url;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          if (isPreviewingThis && onBackToAllUrls) {
                            onBackToAllUrls();
                          } else {
                            onSelectUrlForPreview(
                              item.tables!,
                              item.pageTitle || 'Web Page',
                              item.url
                            );
                          }
                        }}
                        className={`flex items-center gap-1 px-2 py-1 text-[11px] border rounded transition-colors cursor-pointer ${
                          isPreviewingThis
                            ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                            : 'text-blue-600 hover:bg-blue-50 border-blue-200'
                        }`}
                        title={
                          isPreviewingThis
                            ? t.backToAllUrls
                            : `Preview ${item.tables.length} table(s)`
                        }
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isPreviewingThis ? t.showingPreviewBtn : t.previewBtn}</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
