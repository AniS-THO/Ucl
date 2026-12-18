import React from 'react';
import { LeagueStandingRow, QualificationZone } from '../types';

interface StandingsTableProps {
  standings: LeagueStandingRow[];
  onInspectTeam: (teamId: string) => void;
}

const ZONE_META: Record<
  QualificationZone,
  { label: string; colorClass: string }
> = {
  r16: { label: 'R16', colorClass: 'text-[#34D399]' },
  qf: { label: 'QF', colorClass: 'text-[#34D399]' },
  playoffs: { label: 'PO', colorClass: 'text-[#93C5FD]' },
  eliminated: { label: 'OUT', colorClass: 'text-[#64748B]' },
};

export const StandingsTable: React.FC<StandingsTableProps> = ({
  standings,
  onInspectTeam,
}) => {
  const totalTeams = standings.length;
  const hasPlayoffs = totalTeams >= 24 || totalTeams === 12;
  const directCutoff = totalTeams >= 24 ? 8 : totalTeams === 12 ? 4 : 16;
  const playoffCutoff = totalTeams >= 24 ? 24 : totalTeams === 12 ? 12 : 16;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#94A3B8] tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="font-[var(--font-mono)] font-semibold text-[#34D399]">
            {totalTeams === 12 ? 'QF' : 'R16'}
          </span>
          <span>
            1st–{directCutoff} {hasPlayoffs ? 'Direct bye' : 'Round of 16'}
          </span>
        </span>
        {hasPlayoffs && (
          <span className="inline-flex items-center gap-1.5">
            <span className="font-[var(--font-mono)] font-semibold text-[#93C5FD]">
              PO
            </span>
            <span>
              {directCutoff + 1}th–{playoffCutoff}th Knockout play-offs
            </span>
          </span>
        )}
        {totalTeams > playoffCutoff && (
          <span className="inline-flex items-center gap-1.5">
            <span className="font-[var(--font-mono)] font-semibold text-[#64748B]">
              OUT
            </span>
            <span>{playoffCutoff + 1}th–{totalTeams}th Eliminated</span>
          </span>
        )}
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#1E2B48] bg-[#0B1224]">
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#1E2B48] bg-[#090F1E] text-xs font-medium text-[#94A3B8]">
              <th className="w-12 px-3 py-3 text-center">#</th>
              <th className="px-4 py-3">Club</th>
              <th className="w-16 px-2 py-3 text-center">Zone</th>
              <th className="w-12 px-2 py-3 text-right">MP</th>
              <th className="w-12 px-2 py-3 text-right">W</th>
              <th className="w-12 px-2 py-3 text-right">D</th>
              <th className="w-12 px-2 py-3 text-right">L</th>
              <th className="w-12 px-2 py-3 text-right">GF</th>
              <th className="w-12 px-2 py-3 text-right">GA</th>
              <th className="w-14 px-2 py-3 text-right">GD</th>
              <th className="w-16 px-4 py-3 text-right text-[#F8FAFC]">Pts</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((row) => {
              const zone = ZONE_META[row.zone];
              const isDirectLine = row.rank === directCutoff && hasPlayoffs;
              const isPlayoffLine =
                row.rank === playoffCutoff && totalTeams > playoffCutoff;

              return (
                <tr
                  key={row.team.id}
                  className={`transition-colors hover:bg-[#111A30]/75 ${
                    isDirectLine
                      ? 'border-b border-[#34D399]/50'
                      : isPlayoffLine
                        ? 'border-b border-[#64748B]/60'
                        : 'border-b border-[#141F36]'
                  }`}
                >
                  <td className="px-3 py-2.5 text-center font-[var(--font-mono)] text-xs text-[#94A3B8] tabular-nums">
                    {row.rank}
                  </td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => onInspectTeam(row.team.id)}
                      className="flex items-center gap-2 text-left hover:text-[#60A5FA]"
                    >
                      <span
                        className={`font-medium ${
                          row.zone === 'eliminated'
                            ? 'text-[#94A3B8]'
                            : 'text-[#F8FAFC]'
                        }`}
                      >
                        {row.team.name}
                      </span>
                      <span className="font-[var(--font-mono)] text-[11px] text-[#64748B]">
                        P{row.team.pot}
                        {row.team.country ? ` · ${row.team.country}` : ''}
                      </span>
                    </button>
                  </td>
                  <td
                    className={`px-2 py-2.5 text-center font-[var(--font-mono)] text-[11px] font-semibold ${zone.colorClass}`}
                  >
                    {zone.label}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#CBD5E1] tabular-nums">
                    {row.played}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#CBD5E1] tabular-nums">
                    {row.won}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#CBD5E1] tabular-nums">
                    {row.drawn}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#CBD5E1] tabular-nums">
                    {row.lost}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#94A3B8] tabular-nums">
                    {row.gf}
                  </td>
                  <td className="px-2 py-2.5 text-right font-[var(--font-mono)] text-xs text-[#94A3B8] tabular-nums">
                    {row.ga}
                  </td>
                  <td
                    className={`px-2 py-2.5 text-right font-[var(--font-mono)] text-xs tabular-nums ${
                      row.gd > 0
                        ? 'text-[#34D399]'
                        : row.gd < 0
                          ? 'text-[#F87171]'
                          : 'text-[#94A3B8]'
                    }`}
                  >
                    {row.gd > 0 ? `+${row.gd}` : row.gd}
                  </td>
                  <td className="px-4 py-2.5 text-right font-[var(--font-mono)] text-sm font-bold text-[#F8FAFC] tabular-nums">
                    {row.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
