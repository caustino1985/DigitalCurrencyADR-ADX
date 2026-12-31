import React from 'react';
import { Accessibility } from 'lucide-react';

interface NavbarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  onOpenAccessibility: () => void;
}

const NAV_ITEMS = [
  { id: 'command', label: 'Command' },
  { id: 'ssa', label: 'SSA Solvency' },
  { id: 'exchange', label: 'Exchange' },
  { id: 'cobol', label: 'COBOL' },
  { id: 'vault', label: 'Vault' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onSelectView,
  onOpenAccessibility,
}) => {
  return (
    <header className="sticky top-0 z-50 bg-[#090d16]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 min-h-[64px] flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark only */}
        <button
          type="button"
          onClick={() => onSelectView('command')}
          className="text-base sm:text-lg font-semibold tracking-tight text-slate-50 whitespace-nowrap shrink-0 hover:text-sky-300 transition-colors"
        >
          PSDLEF Exchange
        </button>

        {/* Zone 2: Primary navigation (desktop) */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 lg:gap-8">
          {NAV_ITEMS.map((item) => {
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-slate-50' : 'text-slate-300 hover:text-slate-50'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`block h-0.5 mt-0.5 rounded-full transition-opacity ${
                    active ? 'bg-sky-400 opacity-100' : 'bg-slate-600 opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <button
          type="button"
          onClick={onOpenAccessibility}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm whitespace-nowrap shrink-0 transition-colors"
        >
          <Accessibility className="w-4 h-4" aria-hidden="true" />
          Accessibility
        </button>
      </div>

      {/* Compact single-row mobile nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-800/70 px-3 py-1.5 flex items-center gap-2 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const active = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                active ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
