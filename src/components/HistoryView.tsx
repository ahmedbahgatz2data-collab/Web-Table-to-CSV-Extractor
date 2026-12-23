import React from 'react';
import { AppLanguage, HistoryEntry } from '../types/table.js';
import { getTranslations } from '../utils/i18n.js';
import { Clock, Trash2, RotateCcw, Layers, Code2, Sparkles, Table } from 'lucide-react';

interface HistoryViewProps {
  entries: HistoryEntry[];
  lang: AppLanguage;
  onLoadEntry: (entry: HistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  lang,
  onLoadEntry,
  onDeleteEntry,
  onClearAll,
}) => {
  const t = getTranslations(lang);

  const getModeBadge = (mode: HistoryEntry['mode']) => {
    if (mode === 'batch') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md">
          <Layers className="w-3 h-3" />
          <span>Batch</span>
        </span>
      );
    }
    if (mode === 'ai') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200 rounded-md">
          <Sparkles className="w-3 h-3" />
          <span>AI</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md">
        <Code2 className="w-3 h-3" />
        <span>HTML</span>
      </span>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <span>{t.historyTitle}</span>
            <span className="font-mono text-xs text-slate-500 font-normal">
              ({entries.length})
            </span>
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">{t.historyStorageNote}</p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.historyClearAll}</span>
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="py-14 px-6 text-center text-slate-500 text-xs space-y-2">
          <Table className="w-8 h-8 text-slate-300 mx-auto" />
          <p>{t.historyEmpty}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {entries.map((entry) => {
            const dateStr = new Date(entry.createdAt).toLocaleString(
              lang === 'ar' ? 'ar-EG' : 'en-US',
              { dateStyle: 'medium', timeStyle: 'short' }
            );
            return (
              <div
                key={entry.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {getModeBadge(entry.mode)}
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {entry.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 font-mono">
                    <span className="truncate max-w-sm" title={entry.sourceLabel}>
                      {entry.sourceLabel}
                    </span>
                    <span>·</span>
                    <span>{entry.tableCount} tables</span>
                    <span>·</span>
                    <span>{entry.totalRows} rows</span>
                    <span>·</span>
                    <span>{dateStr}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadEntry(entry)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-2xs transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.historyLoad}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title={t.historyDelete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
