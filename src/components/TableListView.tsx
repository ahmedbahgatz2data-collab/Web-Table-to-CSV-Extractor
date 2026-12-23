import React, { useState } from 'react';
import { AppLanguage, ExtractedTable } from '../types/table.js';
import { getTranslations } from '../utils/i18n.js';
import { tableToCsv, sanitizeFilename } from '../utils/csvExporter.js';
import { buildTableXlsxBuffer } from '../utils/excelExporter.js';
import JSZip from 'jszip';
import { Archive, Table, Check, Loader2 } from 'lucide-react';

interface TableListViewProps {
  tables: ExtractedTable[];
  selectedTableId: string;
  onSelectTable: (id: string) => void;
  lang: AppLanguage;
  includeStatusTag?: boolean;
}

export const TableListView: React.FC<TableListViewProps> = ({
  tables,
  selectedTableId,
  onSelectTable,
  lang,
  includeStatusTag = true,
}) => {
  const t = getTranslations(lang);
  const [isZipping, setIsZipping] = useState(false);
  const [zipDownloaded, setZipDownloaded] = useState(false);

  const handleDownloadAllZip = async () => {
    if (tables.length === 0 || isZipping) return;
    setIsZipping(true);

    try {
      const zip = new JSZip();
      tables.forEach((table, index) => {
        const safeName = sanitizeFilename(table.name || `table_${index + 1}`);
        const csvContent = tableToCsv(table, {
          delimiter: ',',
          includeBom: true,
          includeStatusTag,
        });
        zip.file(`csv/${index + 1}_${safeName}.csv`, csvContent);

        const xlsxBuffer = buildTableXlsxBuffer(table, { includeStatusTag });
        zip.file(`xlsx/${index + 1}_${safeName}.xlsx`, xlsxBuffer);
      });

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `extracted_tables_${new Date().toISOString().slice(0, 10)}.zip`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setZipDownloaded(true);
      setTimeout(() => setZipDownloaded(false), 3000);
    } catch (err) {
      console.error('Failed to create zip:', err);
    } finally {
      setIsZipping(false);
    }
  };

  const getDomain = (url?: string) => {
    if (!url || !url.startsWith('http')) return null;
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Table className="w-4 h-4 text-blue-600" />
            <span>
              {t.tablesFoundCount.replace('{count}', String(tables.length))}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'اختر جدولاً للمعاينة والتعديل، أو قم بتنزيل كل الجداول بصيغة XLSX و CSV داخل ملف ZIP'
              : 'Select a table to preview/edit, or download all tables as styled XLSX & CSV in one ZIP'}
          </p>
        </div>

        {tables.length > 1 && (
          <button
            onClick={handleDownloadAllZip}
            disabled={isZipping}
            className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-lg shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            {isZipping ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === 'ar' ? 'جاري الضغط...' : 'Zipping tables...'}</span>
              </>
            ) : zipDownloaded ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تم التنزيل!' : 'Downloaded!'}</span>
              </>
            ) : (
              <>
                <Archive className="w-3.5 h-3.5" />
                <span>{t.downloadAllZip}</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Grid of Tables */}
      <div className="max-h-[50vh] overflow-y-auto custom-scrollbar pr-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {tables.map((tbl) => {
          const isSelected = tbl.id === selectedTableId;
          const domain = getDomain(tbl.sourceUrl);
          return (
            <div
              key={tbl.id}
              onClick={() => onSelectTable(tbl.id)}
              className={`p-3 rounded-lg border text-start cursor-pointer transition-all ${
                isSelected
                  ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-500 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 bg-slate-50/50 hover:bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-semibold text-xs text-slate-800 line-clamp-1" title={tbl.name}>
                  {tbl.name}
                </span>
                <span className="font-mono text-[10px] text-slate-400 shrink-0">
                  #{tbl.index}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 mt-2 font-mono tabular-nums">
                <span>{tbl.rowCount} rows</span>
                <span aria-hidden="true">·</span>
                <span>{tbl.colCount} cols</span>
                {tbl.extractedFrom === 'embedded-json' && (
                  <span className="px-1.5 py-0.2 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9px] font-sans font-semibold">
                    JSON
                  </span>
                )}
              </div>
              {domain && (
                <div className="text-[10px] text-slate-400 truncate mt-1 font-mono" title={tbl.sourceUrl}>
                  {domain}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
