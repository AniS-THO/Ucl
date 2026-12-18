import React, { useMemo, useState } from 'react';
import { Copy, Download, Printer, Search } from 'lucide-react';
import { DrawResult, PotNumber, Team } from '../types';
import { exportDrawToCSV, exportDrawToText } from '../lib/drawEngine';

interface MatrixViewProps {
  draw: DrawResult;
  onInspectTeam: (teamId: string) => void;
  onNotify: (message: string) => void;
}

type MatrixMode = 'pot-table' | 'grid';

export const MatrixView: React.FC<MatrixViewProps> = ({
  draw,
  onInspectTeam,
  onNotify,
}) => {
  const [mode, setMode] = useState<MatrixMode>('pot-table');
  const [search, setSearch] = useState('');
  const [potFilter, setPotFilter] = useState<PotNumber | 'all'>('all');
  const [hoveredCell, setHoveredCell] = useState<{ row: string; col: string } | null>(
    null
  );

  const teamById = useMemo(
    () => new Map<string, Team>(draw.teams.map((t) => [t.id, t])),
    [draw.teams]
  );

  // Lookup map: rowId -> colId -> 'H' | 'A'
  const venueMap = useMemo(() => {
    const map = new Map<string, Map<string, 'H' | 'A'>>();
    for (const t of draw.teams) {
      const inner = new Map<string, 'H' | 'A'>();
      for (const entry of draw.scheduleByTeam[t.id] ?? []) {
        inner.set(entry.opponentId, entry.venue);
      }
      map.set(t.id, inner);
    }
    return map;
  }, [draw]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return draw.teams.filter((t) => {
      if (potFilter !== 'all' && t.pot !== potFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) || t.country.toLowerCase().includes(q)
      );
    });
  }, [draw.teams, potFilter, search]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportDrawToText(draw));
      onNotify('Draw summary copied to clipboard.');
    } catch {
      onNotify('Unable to copy automatically. Try exporting CSV instead.');
    }
  };

  const handleExportCSV = () => {
    const csv = exportDrawToCSV(draw);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${draw.tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-matrix.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Draw matrix exported as CSV.');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Header & Controls */}
      <div className="mb-5 flex flex-col gap-4 border-b border-[#1E2B48] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Opponent Matrix
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
            {draw.tournamentName} · {draw.teams.length} teams ·{' '}
            <span className="text-[#34D399] font-medium">H</span> = Home ·{' '}
            <span className="text-[#FBBF24] font-medium">A</span> = Away · Click any club for matchday order
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team or country..."
              className="w-48 rounded-md border border-[#1E2B48] bg-[#0B1224] py-1.5 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none sm:w-56"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by pot"
            className="flex items-center gap-0.5 rounded-md border border-[#1E2B48] bg-[#0B1224] p-0.5"
          >
            <button
              type="button"
              onClick={() => setPotFilter('all')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                potFilter === 'all'
                  ? 'bg-[#1E2B48] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              All
            </button>
            {([1, 2, 3, 4] as PotNumber[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPotFilter(p)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  potFilter === p
                    ? 'bg-[#1E2B48] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Pot {p}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="Matrix layout"
            className="flex items-center gap-0.5 rounded-md border border-[#1E2B48] bg-[#0B1224] p-0.5"
          >
            <button
              type="button"
              onClick={() => setMode('pot-table')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'pot-table'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              By Pot
            </button>
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === 'grid'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Head-to-Head
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* By-Pot Broadcast Opponent Table */}
      {mode === 'pot-table' && (
        <div className="overflow-x-auto rounded-lg border border-[#1E2B48] bg-[#0B1224]">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#1E2B48] bg-[#090F1E] text-xs font-medium text-[#94A3B8]">
                <th className="w-56 px-4 py-3">Club</th>
                {([1, 2, 3, 4] as PotNumber[]).map((p) => (
                  <th key={p} className="px-4 py-3">
                    <span className={p === 1 ? 'text-[#E5C76B]' : ''}>
                      Pot {p} Opponents
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141F36]">
              {filteredTeams.map((team) => {
                const opps = draw.scheduleByTeam[team.id] ?? [];
                return (
                  <tr
                    key={team.id}
                    className="transition-colors hover:bg-[#111A30]/75"
                  >
                    <td className="px-4 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => onInspectTeam(team.id)}
                        className="text-left group"
                      >
                        <div className="font-semibold text-[#F8FAFC] group-hover:text-[#60A5FA]">
                          {team.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                          Pot {team.pot}
                          {team.country ? ` · ${team.country}` : ''}
                        </div>
                      </button>
                    </td>
                    {([1, 2, 3, 4] as PotNumber[]).map((potNum) => {
                      const potOpps = opps.filter((o) => o.opponentPot === potNum);
                      return (
                        <td key={potNum} className="px-4 py-3 align-top">
                          <div className="space-y-1.5">
                            {potOpps.map((entry, i) => {
                              const opp = teamById.get(entry.opponentId);
                              if (!opp) return null;
                              const isHome = entry.venue === 'H';
                              return (
                                <button
                                  key={`${entry.opponentId}-${i}`}
                                  type="button"
                                  onClick={() => onInspectTeam(opp.id)}
                                  className="flex w-full items-center gap-2 text-left text-xs hover:text-[#60A5FA]"
                                >
                                  <span
                                    className={`w-3.5 shrink-0 font-[var(--font-mono)] font-semibold ${
                                      isHome
                                        ? 'text-[#34D399]'
                                        : 'text-[#FBBF24]'
                                    }`}
                                    title={isHome ? 'Home' : 'Away'}
                                  >
                                    {entry.venue}
                                  </span>
                                  <span className="truncate text-[#E2E8F0]">
                                    {opp.name}
                                  </span>
                                  <span className="ml-auto shrink-0 font-[var(--font-mono)] text-[10px] text-[#475569] tabular-nums">
                                    M{entry.matchday}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredTeams.length === 0 && (
            <div className="py-12 text-center text-sm text-[#64748B]">
              No clubs match your filter.
            </div>
          )}
        </div>
      )}

      {/* Full Head-to-Head N×N Matrix Grid */}
      {mode === 'grid' && (
        <div className="overflow-x-auto rounded-lg border border-[#1E2B48] bg-[#0B1224]">
          <table className="border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1E2B48] bg-[#090F1E]">
                <th className="sticky left-0 z-10 min-w-[180px] border-r border-[#1E2B48] bg-[#090F1E] px-3 py-2 text-left font-medium text-[#94A3B8]">
                  Row vs Column
                </th>
                {draw.teams.map((col, idx) => (
                  <th
                    key={col.id}
                    title={`${col.name} (Pot ${col.pot})`}
                    className={`w-8 min-w-[30px] px-0.5 py-2 text-center font-[var(--font-mono)] text-[10px] tabular-nums transition-colors ${
                      hoveredCell?.col === col.id
                        ? 'bg-[#1D4ED8]/30 text-[#F8FAFC]'
                        : col.pot === 1
                          ? 'text-[#E5C76B]'
                          : 'text-[#64748B]'
                    }`}
                  >
                    {idx + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#141F36]">
              {filteredTeams.map((rowTeam) => {
                const rowMap = venueMap.get(rowTeam.id);
                const rowNumber = draw.teams.findIndex((t) => t.id === rowTeam.id) + 1;
                return (
                  <tr
                    key={rowTeam.id}
                    className={
                      hoveredCell?.row === rowTeam.id ? 'bg-[#111A30]' : ''
                    }
                  >
                    <th className="sticky left-0 z-10 border-r border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-left font-normal">
                      <button
                        type="button"
                        onClick={() => onInspectTeam(rowTeam.id)}
                        className="flex w-full items-center gap-2 text-left hover:text-[#60A5FA]"
                      >
                        <span className="w-4 shrink-0 font-[var(--font-mono)] text-[10px] text-[#64748B] tabular-nums">
                          {rowNumber}
                        </span>
                        <span className="truncate font-medium text-[#F8FAFC]">
                          {rowTeam.name}
                        </span>
                      </button>
                    </th>
                    {draw.teams.map((colTeam) => {
                      const isSelf = rowTeam.id === colTeam.id;
                      const venue = rowMap?.get(colTeam.id);
                      const isColHighlight = hoveredCell?.col === colTeam.id;
                      return (
                        <td
                          key={colTeam.id}
                          onMouseEnter={() =>
                            setHoveredCell({ row: rowTeam.id, col: colTeam.id })
                          }
                          onMouseLeave={() => setHoveredCell(null)}
                          title={
                            isSelf
                              ? rowTeam.name
                              : venue
                                ? `${rowTeam.name} (${venue}) vs ${colTeam.name}`
                                : `${rowTeam.name} does not play ${colTeam.name}`
                          }
                          className={`h-7 w-8 border-l border-[#141F36]/70 text-center font-[var(--font-mono)] text-[11px] font-semibold transition-colors ${
                            isSelf
                              ? 'bg-[#060B18] text-[#1E2B48]'
                              : venue === 'H'
                                ? 'bg-[#064E3B]/35 text-[#34D399]'
                                : venue === 'A'
                                  ? 'bg-[#78350F]/35 text-[#FBBF24]'
                                  : isColHighlight
                                    ? 'bg-[#1D4ED8]/15 text-[#475569]'
                                    : 'text-transparent'
                          }`}
                        >
                          {isSelf ? '·' : venue ?? ''}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
