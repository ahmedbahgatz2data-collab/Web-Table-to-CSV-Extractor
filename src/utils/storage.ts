import {
  AppLanguage,
  BatchUrlItem,
  ExtractedTable,
  ExtractionOptions,
  HistoryEntry,
  SiteTemplate,
} from '../types/table.js';

const HISTORY_KEY = 'wte_recent_history_v1';
const TEMPLATES_KEY = 'wte_site_templates_v1';
const OPTIONS_KEY = 'wte_saved_options_v1';
const LANG_KEY = 'wte_app_language_v1';
const MAX_HISTORY_ITEMS = 12;

/**
 * Strips heavy rawHtmlSnippet before persisting tables in localStorage
 */
function compactTable(table: ExtractedTable): ExtractedTable {
  const { rawHtmlSnippet: _omit, ...rest } = table;
  // Cap very large row sets to avoid exceeding localStorage quota
  if (rest.rows.length > 400) {
    return {
      ...rest,
      rows: rest.rows.slice(0, 400),
      rowStyles: rest.rowStyles?.slice(0, 400),
      cellStyles: rest.cellStyles?.slice(0, 400),
      rowCount: Math.min(rest.rowCount, 400),
    };
  }
  return rest;
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryEntry(
  entry: Omit<HistoryEntry, 'id' | 'createdAt' | 'tableCount' | 'totalRows'>
): HistoryEntry[] {
  const compactTables = entry.tables.slice(0, 40).map(compactTable);
  const compactBatch = entry.batchItems?.slice(0, 50).map((it) => ({
    ...it,
    tables: (it.tables || []).slice(0, 20).map(compactTable),
  }));

  const newEntry: HistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    mode: entry.mode,
    title: entry.title || 'Extraction',
    sourceLabel: entry.sourceLabel || 'Web',
    tableCount: entry.tables.length,
    totalRows: entry.tables.reduce((acc, t) => acc + (t.rowCount || t.rows.length), 0),
    tables: compactTables,
    batchItems: compactBatch,
  };

  let next = [newEntry, ...loadHistory()].slice(0, MAX_HISTORY_ITEMS);

  // Gracefully drop oldest entries if storage quota is exceeded
  while (next.length > 0) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    } catch {
      next = next.slice(0, -1);
    }
  }
  return [];
}

export function deleteHistoryEntry(id: string): HistoryEntry[] {
  const next = loadHistory().filter((e) => e.id !== id);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function loadSiteTemplates(): SiteTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSiteTemplate(name: string, options: ExtractionOptions, domain?: string): SiteTemplate[] {
  const tpl: SiteTemplate = {
    id: `tpl-${Date.now()}`,
    name: name.trim(),
    domain: domain?.trim() || undefined,
    options: { ...options },
  };
  const next = [tpl, ...loadSiteTemplates()].slice(0, 20);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteSiteTemplate(id: string): SiteTemplate[] {
  const next = loadSiteTemplates().filter((t) => t.id !== id);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadSavedOptions(): Partial<ExtractionOptions> | null {
  try {
    const raw = localStorage.getItem(OPTIONS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveOptions(options: ExtractionOptions): void {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    // ignore
  }
}

export function loadLanguage(): AppLanguage {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    return raw === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function createBatchTablesFromItems(items: BatchUrlItem[]): ExtractedTable[] {
  const collected: ExtractedTable[] = [];
  items.forEach((it) => {
    if (it.status === 'success' && it.tables?.length) {
      it.tables.forEach((t) => collected.push(t));
    }
  });
  return collected.map((t, i) => ({ ...t, id: `batch-${i}-${t.id}` }));
}
