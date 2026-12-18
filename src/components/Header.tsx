import React from 'react';
import { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  hasDraw: boolean;
  canRunDraw: boolean;
  onRunDraw: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; requiresDraw?: boolean }[] = [
  { id: 'setup', label: 'Teams & Pots' },
  { id: 'draw', label: 'Draw Stage', requiresDraw: true },
  { id: 'matrix', label: 'Matrix', requiresDraw: true },
  { id: 'matchdays', label: 'Matchdays', requiresDraw: true },
  { id: 'knockout', label: 'Knockout', requiresDraw: true },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  hasDraw,
  canRunDraw,
  onRunDraw,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-[#1E2B48] bg-[#060B18]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('setup')}
          className="whitespace-nowrap shrink-0 font-[var(--font-display)] text-xl font-bold tracking-tight text-[#F8FAFC] transition-opacity hover:opacity-85 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
        >
          EuroDraw
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const disabled = Boolean(item.requiresDraw && !hasDraw);
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectView(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-sm ${
                  active
                    ? 'text-[#F8FAFC]'
                    : disabled
                      ? 'cursor-not-allowed text-[#475569]'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E5C76B]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={!canRunDraw}
            onClick={onRunDraw}
            className="whitespace-nowrap shrink-0 rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-[#1E2B48] disabled:text-[#64748B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#60A5FA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
          >
            {hasDraw ? 'New Draw' : 'Run Draw'}
          </button>
        </div>
      </div>

      {/* Compact mobile nav row */}
      <nav
        aria-label="Mobile"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-[#141F36] px-4 py-2 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const disabled = Boolean(item.requiresDraw && !hasDraw);
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectView(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 ${
                active
                  ? 'text-[#E5C76B] border-b border-[#E5C76B]'
                  : disabled
                    ? 'text-[#475569]'
                    : 'text-[#94A3B8]'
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
