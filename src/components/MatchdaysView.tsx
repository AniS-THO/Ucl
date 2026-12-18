import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { DrawResult, MatchScore, Team } from '../types';
import { exportDrawToCSV } from '../lib/drawEngine';

interface MatchdaysViewProps {
  draw: DrawResult;
  scores: Record<string, MatchScore>;
  onUpdateScore: (fixtureId: string, score: MatchScore | null) => void;
  onSimulateMatchday: (matchday: number) => void;
  onSimulateAll: () => void;
  onClearScores: () => void;
  onGoToKnockout: () => void;
  onInspectTeam: (teamId: string) => void;
  onNotify: (message: string) => void;
}

export const MatchdaysView: React.FC<MatchdaysViewProps> = ({
  draw,
  scores,
  onUpdateScore,
  onSimulateMatchday,
  onSimulateAll,
  onClearScores,
  onGoToKnockout,
  onInspectTeam,
  onNotify,
}) => {
  const maxMatchday = useMemo(
    () => Math.max(1, ...draw.fixtures.map((f) => f.matchday)),
    [draw.fixtures]
  );

  const [selectedDay, setSelectedDay] = useState<number | 'all'>(1);
  const [search, setSearch] = useState('');

  const teamById = useMemo(
    () => new Map<string, Team>(draw.teams.map((t) => [t.id, t])),
    [draw.teams]
  );

  const matchdaysToShow = useMemo(() => {
    if (selectedDay === 'all') {
      return Array.from({ length: maxMatchday }, (_, i) => i + 1);
    }
    return [selectedDay];
  }, [maxMatchday, selectedDay]);

  const scoredCount = useMemo(
    () => draw.fixtures.filter((f) => Boolean(scores[f.id])).length,
    [draw.fixtures, scores]
  );

  const query = search.trim().toLowerCase();

  const handleScoreChange = (
    fixtureId: string,
    side: 'home' | 'away',
    raw: string
  ) => {
    const existing = scores[fixtureId];
    const trimmed = raw.trim();

    if (trimmed === '') {
      if (!existing) return;
      // Clear whole score if both sides blank; otherwise reset that side to 0
      const otherVal = side === 'home' ? existing.away : existing.home;
      if (otherVal === 0) {
        onUpdateScore(fixtureId, null);
      } else {
        onUpdateScore(fixtureId, {
          home: side === 'home' ? 0 : existing.home,
          away: side === 'away' ? 0 : existing.away,
        });
      }
      return;
    }

    const num = Math.max(0, Math.min(20, parseInt(trimmed, 10) || 0));
    onUpdateScore(fixtureId, {
      home: side === 'home' ? num : existing?.home ?? 0,
      away: side === 'away' ? num : existing?.away ?? 0,
    });
  };

  const handleExportCSV = () => {
    const csv = exportDrawToCSV(draw);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${draw.tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-fixtures.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('All matchday fixtures exported as CSV.');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-col gap-4 border-b border-[#1E2B48] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Matchday Schedule
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
            {draw.tournamentName} · {maxMatchday} matchdays · {scoredCount} of{' '}
            {draw.fixtures.length} scores entered
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search club or country..."
              className="w-44 rounded-md border border-[#1E2B48] bg-[#0B1224] py-1.5 pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#3B82F6] focus:outline-none sm:w-52"
            />
          </div>

          <button
            type="button"
            onClick={onSimulateAll}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#334155] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#E5C76B] transition-colors hover:border-[#E5C76B] hover:bg-[#111A30]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Simulate All
          </button>

          <button
            type="button"
            disabled={scoredCount === 0}
            onClick={onClearScores}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#7F1D1D] hover:text-[#FCA5A5] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Scores
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>

          <button
            type="button"
            onClick={onGoToKnockout}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Knockout
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Matchday Segmented Tabs */}
      <div
        role="tablist"
        aria-label="Select matchday"
        className="no-print mb-6 flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1E2B48] bg-[#0B1224] p-1"
      >
        {Array.from({ length: maxMatchday }, (_, i) => i + 1).map((day) => {
          const active = selectedDay === day;
          const dayTotal = draw.fixtures.filter((f) => f.matchday === day).length;
          const dayScored = draw.fixtures.filter(
            (f) => f.matchday === day && Boolean(scores[f.id])
          ).length;
          const complete = dayTotal > 0 && dayScored === dayTotal;
          return (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedDay(day)}
              className={`whitespace-nowrap rounded-md px-3.5 py-2 font-[var(--font-mono)] text-xs font-medium transition-colors tabular-nums ${
                active
                  ? 'bg-[#2563EB] text-white'
                  : complete
                    ? 'text-[#34D399] hover:bg-[#111A30]'
                    : 'text-[#94A3B8] hover:bg-[#111A30] hover:text-[#F8FAFC]'
              }`}
            >
              MD {day}
            </button>
          );
        })}
        <button
          type="button"
          role="tab"
          aria-selected={selectedDay === 'all'}
          onClick={() => setSelectedDay('all')}
          className={`ml-auto whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
            selectedDay === 'all'
              ? 'bg-[#1E2B48] text-[#F8FAFC]'
              : 'text-[#94A3B8] hover:bg-[#111A30] hover:text-[#F8FAFC]'
          }`}
        >
          All Matchdays
        </button>
      </div>

      {/* Fixture Lists */}
      <div className="space-y-8">
        {matchdaysToShow.map((day) => {
          const dayFixtures = draw.fixtures.filter((f) => {
            if (f.matchday !== day) return false;
            if (!query) return true;
            const h = teamById.get(f.homeId);
            const a = teamById.get(f.awayId);
            return Boolean(
              h?.name.toLowerCase().includes(query) ||
                a?.name.toLowerCase().includes(query) ||
                h?.country.toLowerCase().includes(query) ||
                a?.country.toLowerCase().includes(query)
            );
          });

          const dayAllCount = draw.fixtures.filter((f) => f.matchday === day).length;
          const dayPlayedCount = draw.fixtures.filter(
            (f) => f.matchday === day && Boolean(scores[f.id])
          ).length;

          return (
            <section
              key={day}
              className="rounded-lg border border-[#1E2B48] bg-[#0B1224]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2B48] px-5 py-3.5">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-[var(--font-display)] text-lg font-semibold text-[#F8FAFC]">
                    Matchday {day}
                  </h2>
                  <span className="font-[var(--font-mono)] text-xs text-[#64748B] tabular-nums">
                    {dayPlayedCount} / {dayAllCount} played
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSimulateMatchday(day)}
                  className="no-print whitespace-nowrap text-xs font-medium text-[#60A5FA] transition-colors hover:text-[#93C5FD]"
                >
                  Simulate MD {day}
                </button>
              </div>

              {dayFixtures.length === 0 ? (
                <div className="px-5 py-8 text-center text-xs text-[#64748B]">
                  No fixtures match "{search}".
                </div>
              ) : (
                <div className="grid grid-cols-1 divide-y divide-[#141F36] lg:grid-cols-2 lg:divide-y-0">
                  {dayFixtures.map((fixture, idx) => {
                    const home = teamById.get(fixture.homeId);
                    const away = teamById.get(fixture.awayId);
                    if (!home || !away) return null;
                    const score = scores[fixture.id];
                    const borderRight =
                      idx % 2 === 0 ? 'lg:border-r lg:border-[#141F36]' : '';
                    const borderBottom =
                      idx <
                      dayFixtures.length - (dayFixtures.length % 2 === 0 ? 2 : 1)
                        ? 'lg:border-b lg:border-[#141F36]'
                        : '';
                    return (
                      <div
                        key={fixture.id}
                        className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-[#111A30]/60 sm:px-5 ${borderRight} ${borderBottom}`}
                      >
                        {/* Home Team */}
                        <button
                          type="button"
                          onClick={() => onInspectTeam(home.id)}
                          className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right hover:text-[#60A5FA]"
                        >
                          <span className="hidden text-[11px] text-[#64748B] xl:inline tabular-nums">
                            P{home.pot}
                            {home.country ? ` · ${home.country}` : ''}
                          </span>
                          <span
                            className={`truncate text-sm ${
                              score && score.home > score.away
                                ? 'font-bold text-[#F8FAFC]'
                                : 'font-medium text-[#E2E8F0]'
                            }`}
                          >
                            {home.name}
                          </span>
                        </button>

                        {/* Inline Score Inputs */}
                        <div className="flex shrink-0 items-center gap-1 px-1">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            inputMode="numeric"
                            aria-label={`${home.name} goals vs ${away.name}`}
                            value={score ? score.home : ''}
                            placeholder="–"
                            onChange={(e) =>
                              handleScoreChange(fixture.id, 'home', e.target.value)
                            }
                            className="h-8 w-10 rounded border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-xs font-semibold text-[#F8FAFC] placeholder-[#475569] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                          <span className="font-[var(--font-mono)] text-[11px] text-[#475569]">
                            :
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            inputMode="numeric"
                            aria-label={`${away.name} goals at ${home.name}`}
                            value={score ? score.away : ''}
                            placeholder="–"
                            onChange={(e) =>
                              handleScoreChange(fixture.id, 'away', e.target.value)
                            }
                            className="h-8 w-10 rounded border border-[#1E2B48] bg-[#060B18] text-center font-[var(--font-mono)] text-xs font-semibold text-[#F8FAFC] placeholder-[#475569] tabular-nums focus:border-[#3B82F6] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          />
                        </div>

                        {/* Away Team */}
                        <button
                          type="button"
                          onClick={() => onInspectTeam(away.id)}
                          className="flex min-w-0 flex-1 items-center justify-start gap-2 text-left hover:text-[#60A5FA]"
                        >
                          <span
                            className={`truncate text-sm ${
                              score && score.away > score.home
                                ? 'font-bold text-[#F8FAFC]'
                                : 'font-medium text-[#E2E8F0]'
                            }`}
                          >
                            {away.name}
                          </span>
                          <span className="hidden text-[11px] text-[#64748B] xl:inline tabular-nums">
                            P{away.pot}
                            {away.country ? ` · ${away.country}` : ''}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
