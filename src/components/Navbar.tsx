import React from 'react';
import { AppLanguage } from '../types/table.js';
import { getTranslations } from '../utils/i18n.js';
import { HelpCircle, Clock, Languages } from 'lucide-react';

export type NavTab = 'extractor' | 'ai' | 'history' | 'guide';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenGuide: () => void;
  lang: AppLanguage;
  onToggleLang: () => void;
  historyCount: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  onOpenGuide,
  lang,
  onToggleLang,
  historyCount,
}) => {
  const t = getTranslations(lang);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark & Author Signature */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onSelectTab('extractor')}
            className="text-lg font-bold tracking-tight text-slate-900 hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer text-start"
          >
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-mono text-sm font-semibold shadow-sm">
              CSV
            </span>
            <span>TableExtractor</span>
          </button>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200/80 rounded-full shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs text-slate-600">
              By <span className="font-bold text-blue-700">ENG Ahmed Bahgat</span>
            </span>
          </div>
        </div>

        {/* Zone 2: Nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            onClick={() => onSelectTab('extractor')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'extractor' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 pb-0.5' : 'hover:text-slate-900'
            }`}
          >
            {t.navExtractor}
          </button>
          <button
            onClick={() => onSelectTab('ai')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'ai' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 pb-0.5' : 'hover:text-slate-900'
            }`}
          >
            {t.navAiParser}
          </button>
          <button
            onClick={() => onSelectTab('history')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'history' ? 'text-blue-600 font-semibold border-b-2 border-blue-600 pb-0.5' : 'hover:text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4 text-slate-400" />
            <span>{t.navHistory}</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded-full font-mono text-[10px] font-bold">
                {historyCount}
              </span>
            )}
          </button>
          <button
            onClick={onOpenGuide}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <HelpCircle className="w-4 h-4 text-slate-400" />
            {t.navGuide}
          </button>
        </nav>

        {/* Zone 3: Language toggle, Mobile History/Signature & Docs */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex sm:hidden items-center gap-1.5 px-2 py-0.5 bg-blue-50 border border-blue-200 rounded-full text-[11px] font-semibold text-blue-700">
            <span>By ENG Ahmed Bahgat</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('history')}
            className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              activeTab === 'history'
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title={t.navHistory}
          >
            <Clock className="w-3.5 h-3.5" />
            {historyCount > 0 && <span className="font-mono text-[10px]">{historyCount}</span>}
          </button>

          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            title={lang === 'en' ? 'Switch to Arabic' : 'Switch to English'}
          >
            <Languages className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === 'en' ? 'عربي' : 'EN'}</span>
          </button>

          <button
            onClick={onOpenGuide}
            className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            {t.documentation}
          </button>
        </div>
      </div>
    </header>
  );
};
