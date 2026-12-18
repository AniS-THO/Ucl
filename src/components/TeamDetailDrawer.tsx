import React, { useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { DrawResult, PotNumber, Team } from '../types';

interface TeamDetailDrawerProps {
  team: Team | null;
  draw: DrawResult | null;
  onClose: () => void;
  onSelectTeam: (teamId: string) => void;
}

export const TeamDetailDrawer: React.FC<TeamDetailDrawerProps> = ({
  team,
  draw,
  onClose,
  onSelectTeam,
}) => {
  const [sortBy, setSortBy] = useState<'matchday' | 'pot'>('matchday');

  if (!team || !draw) return null;

  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const rawEntries = draw.scheduleByTeam[team.id] ?? [];
  const entries = [...rawEntries].sort((a, b) => {
    if (sortBy === 'matchday') return a.matchday - b.matchday;
    if (a.opponentPot !== b.opponentPot) return a.opponentPot - b.opponentPot;
    return a.venue === 'H' ? -1 : 1;
  });

  const homeCount = entries.filter((e) => e.venue === 'H').length;
  const awayCount = entries.filter((e) => e.venue === 'A').length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${team.name} fixtures`}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#1E2B48] bg-[#0B1224] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#1E2B48] px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8] tabular-nums">
              <span className="text-[#E5C76B] font-medium">Pot {team.pot}</span>
              {team.country && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{team.country}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{homeCount} Home / {awayCount} Away</span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#F8FAFC]">
              {team.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team details"
            className="rounded-md p-2 text-[#94A3B8] transition-colors hover:bg-[#16213A] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[#1E2B48] px-6 py-3">
          <span className="text-xs font-medium text-[#94A3B8]">
            {entries.length} scheduled fixtures
          </span>
          <div className="flex items-center gap-1 rounded-md bg-[#060B18] p-0.5 border border-[#1E2B48]">
            <button
              type="button"
              onClick={() => setSortBy('matchday')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                sortBy === 'matchday'
                  ? 'bg-[#1E2B48] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              By Matchday
            </button>
            <button
              type="button"
              onClick={() => setSortBy('pot')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                sortBy === 'pot'
                  ? 'bg-[#1E2B48] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              By Pot
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-2">
          <ul className="divide-y divide-[#16213A]">
            {entries.map((entry, idx) => {
              const opp = teamById.get(entry.opponentId);
              if (!opp) return null;
              const isHome = entry.venue === 'H';
              const sameCountry =
                draw.countryProtection &&
                team.country &&
                opp.country &&
                team.country.toUpperCase() === opp.country.toUpperCase();

              return (
                <li key={`${entry.opponentId}-${idx}`}>
                  <button
                    type="button"
                    onClick={() => onSelectTeam(opp.id)}
                    className="group flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:bg-[#111A30]/70 -mx-2 px-2 rounded-md"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 shrink-0 font-[var(--font-mono)] text-xs text-[#64748B] tabular-nums">
                        MD {entry.matchday}
                      </span>
                      <span
                        className={`w-5 shrink-0 font-[var(--font-mono)] text-xs font-semibold ${
                          isHome ? 'text-[#34D399]' : 'text-[#FBBF24]'
                        }`}
                        title={isHome ? 'Home match' : 'Away match'}
                      >
                        {entry.venue}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[#F8FAFC] group-hover:text-[#60A5FA]">
                          {opp.name}
                        </div>
                        <div className="text-xs text-[#94A3B8] tabular-nums">
                          Pot {opp.pot as PotNumber}
                          {opp.country ? ` · ${opp.country}` : ''}
                          <span aria-hidden="true"> · </span>
                          <span>{isHome ? 'Home' : 'Away'}</span>
                          {sameCountry && (
                            <span className="ml-1.5 text-[#F87171]">
                              (Same association)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#475569] opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-[#1E2B48] px-6 py-3.5 text-xs text-[#64748B]">
          Click any opponent to inspect their full draw schedule.
        </div>
      </div>
    </div>
  );
};
