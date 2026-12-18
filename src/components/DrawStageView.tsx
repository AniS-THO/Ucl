import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  FastForward,
  RotateCcw,
  Volume2,
  VolumeX,
  SkipForward,
  Check,
  AlertTriangle,
  Copy,
  Download,
  ArrowRight,
} from 'lucide-react';
import { DrawResult, PotNumber, Team } from '../types';
import { exportDrawToCSV, exportDrawToText } from '../lib/drawEngine';
import { playRevealChime } from '../lib/sound';

const STADIUM_IMAGE = '/src/assets/images/stadium_night_pitch_1797617045777.jpg';

interface DrawStageViewProps {
  draw: DrawResult;
  onRedraw: () => void;
  onGoToMatrix: () => void;
  onInspectTeam: (teamId: string) => void;
  onNotify: (message: string) => void;
  revealedCount: number;
  onChangeRevealedCount: (count: number) => void;
}

type DrawSpeed = 'slow' | 'normal' | 'fast';

const SPEED_MS: Record<DrawSpeed, number> = {
  slow: 2600,
  normal: 1350,
  fast: 480,
};

export const DrawStageView: React.FC<DrawStageViewProps> = ({
  draw,
  onRedraw,
  onGoToMatrix,
  onInspectTeam,
  onNotify,
  revealedCount,
  onChangeRevealedCount,
}) => {
  const [stadiumImgFailed, setStadiumImgFailed] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [speed, setSpeed] = useState<DrawSpeed>('normal');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isRolling, setIsRolling] = useState(false);
  const [focusedTeamId, setFocusedTeamId] = useState<string | null>(null);

  const teamById = useMemo(
    () => new Map<string, Team>(draw.teams.map((t) => [t.id, t])),
    [draw.teams]
  );

  const totalTeams = draw.revealOrder.length;
  const isComplete = revealedCount >= totalTeams;

  const revealedSet = useMemo(
    () => new Set(draw.revealOrder.slice(0, revealedCount)),
    [draw.revealOrder, revealedCount]
  );

  const activeTeamId =
    focusedTeamId && revealedSet.has(focusedTeamId)
      ? focusedTeamId
      : revealedCount > 0
        ? draw.revealOrder[Math.min(revealedCount, totalTeams) - 1]
        : null;

  const activeTeam = activeTeamId ? teamById.get(activeTeamId) ?? null : null;
  const activeOpponents = activeTeam ? draw.scheduleByTeam[activeTeam.id] ?? [] : [];
  const homeFixtures = activeOpponents.filter((o) => o.venue === 'H');
  const awayFixtures = activeOpponents.filter((o) => o.venue === 'A');

  const nextPotNumber = useMemo<PotNumber>(() => {
    if (isComplete) return 4;
    const nextId = draw.revealOrder[revealedCount];
    return teamById.get(nextId)?.pot ?? 1;
  }, [draw.revealOrder, isComplete, revealedCount, teamById]);

  // Reset focus when a brand-new draw arrives
  useEffect(() => {
    setFocusedTeamId(null);
    setIsAutoPlaying(false);
  }, [draw.id]);

  // Auto-play step timer
  useEffect(() => {
    if (!isAutoPlaying || isComplete) {
      if (isComplete) setIsAutoPlaying(false);
      return;
    }

    const delay = SPEED_MS[speed];
    const rollTimer = window.setTimeout(() => {
      setIsRolling(true);
    }, Math.max(0, delay - 240));

    const revealTimer = window.setTimeout(() => {
      const nextCount = revealedCount + 1;
      onChangeRevealedCount(nextCount);
      setFocusedTeamId(null);
      setIsRolling(false);
      if (soundEnabled) {
        playRevealChime(nextCount >= totalTeams ? 'complete' : 'team');
      }
    }, delay);

    return () => {
      window.clearTimeout(rollTimer);
      window.clearTimeout(revealTimer);
    };
  }, [
    isAutoPlaying,
    isComplete,
    revealedCount,
    speed,
    soundEnabled,
    totalTeams,
    onChangeRevealedCount,
  ]);

  const handleDrawNext = () => {
    if (isComplete || isRolling) return;
    setIsAutoPlaying(false);
    setIsRolling(true);
    window.setTimeout(() => {
      const nextCount = Math.min(revealedCount + 1, totalTeams);
      onChangeRevealedCount(nextCount);
      setFocusedTeamId(null);
      setIsRolling(false);
      if (soundEnabled) {
        playRevealChime(nextCount >= totalTeams ? 'complete' : 'team');
      }
    }, 260);
  };

  const handleRevealAll = () => {
    setIsAutoPlaying(false);
    setIsRolling(false);
    onChangeRevealedCount(totalTeams);
    setFocusedTeamId(null);
    if (soundEnabled) {
      playRevealChime('complete');
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(exportDrawToText(draw));
      onNotify('Draw summary copied to clipboard.');
    } catch {
      onNotify('Unable to copy automatically. Try exporting CSV instead.');
    }
  };

  const handleDownloadCSV = () => {
    const csv = exportDrawToCSV(draw);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${draw.tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-draw.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Fixtures exported as CSV.');
  };

  const hasIssues =
    draw.validation.sameCountryConflicts > 0 ||
    draw.validation.maxTwoCountryViolations > 0;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Ceremony Controls Bar */}
      <div className="mb-5 flex flex-col gap-4 border-b border-[#1E2B48] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {draw.tournamentName}
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
            Live Draw Ceremony · {revealedCount} of {totalTeams} teams drawn
            {!isComplete && ` · Drawing from Pot ${nextPotNumber}`}
            {isComplete && ' · Draw complete'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isComplete && (
            <>
              <button
                type="button"
                onClick={handleDrawNext}
                disabled={isRolling}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                <SkipForward className="h-4 w-4" />
                Draw Next Team
              </button>
              <button
                type="button"
                onClick={() => setIsAutoPlaying((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                  isAutoPlaying
                    ? 'border-[#E5C76B] bg-[#E5C76B]/15 text-[#E5C76B]'
                    : 'border-[#1E2B48] bg-[#0B1224] text-[#F8FAFC] hover:border-[#334155]'
                }`}
              >
                {isAutoPlaying ? (
                  <>
                    <Pause className="h-4 w-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Auto-Draw
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleRevealAll}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3.5 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
              >
                <FastForward className="h-4 w-4" />
                Reveal All
              </button>

              <div
                role="group"
                aria-label="Auto-draw speed"
                className="flex items-center gap-0.5 rounded-md border border-[#1E2B48] bg-[#0B1224] p-0.5"
              >
                {(['slow', 'normal', 'fast'] as DrawSpeed[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      speed === s
                        ? 'bg-[#1E2B48] text-[#F8FAFC]'
                        : 'text-[#64748B] hover:text-[#CBD5E1]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </>
          )}

          {isComplete && (
            <>
              <button
                type="button"
                onClick={onGoToMatrix}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                View Full Matrix
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3.5 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
              >
                <Copy className="h-4 w-4" />
                Copy
              </button>
              <button
                type="button"
                onClick={handleDownloadCSV}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3.5 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
              >
                <Download className="h-4 w-4" />
                CSV
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={soundEnabled ? 'Sound on' : 'Sound muted'}
            className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md border border-[#1E2B48] bg-[#0B1224] text-[#94A3B8] transition-colors hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onRedraw}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3.5 py-2 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#E5C76B] hover:text-[#E5C76B]"
          >
            <RotateCcw className="h-4 w-4" />
            Redraw
          </button>
        </div>
      </div>

      {/* Main Spotlight Reveal Stage */}
      <section className="relative overflow-hidden rounded-xl border border-[#1E2B48] bg-[#0B1224]">
        {!stadiumImgFailed ? (
          <img
            src={STADIUM_IMAGE}
            alt="Illuminated football stadium pitch at night"
            referrerPolicy="no-referrer"
            onError={() => setStadiumImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-30"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F1E3D] via-[#0B1224] to-[#060B18]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#060B18]/94 via-[#060B18]/86 to-[#060B18]/94"
        />

        <div className="relative z-10 grid min-h-[340px] grid-cols-1 items-stretch gap-8 p-6 sm:p-8 lg:grid-cols-12">
          {/* Left: Draw Sphere & Spotlighted Team */}
          <div className="flex flex-col items-center justify-center text-center lg:col-span-5 lg:border-r lg:border-[#1E2B48]/80 lg:pr-8">
            <div
              className={`relative mb-5 flex h-28 w-28 items-center justify-center rounded-full border-2 shadow-xl transition-transform ${
                isRolling
                  ? 'animate-sphere-tumble border-[#E5C76B] bg-gradient-to-br from-[#1D2D50] via-[#0F172A] to-[#060B18]'
                  : activeTeam
                    ? 'border-[#E5C76B]/85 bg-gradient-to-br from-[#1E3A8A] via-[#0F172A] to-[#060B18]'
                    : 'border-[#334155] bg-gradient-to-br from-[#16213A] to-[#060B18]'
              }`}
            >
              {/* Subtle geometric ball seam lines */}
              <svg
                viewBox="0 0 100 100"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#E5C76B"
                  strokeWidth="0.8"
                  strokeDasharray="3 4"
                />
                <polygon
                  points="50,18 76,37 66,68 34,68 24,37"
                  fill="none"
                  stroke="#93C5FD"
                  strokeWidth="0.9"
                />
              </svg>
              <span className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-widest text-[#E5C76B] tabular-nums">
                {activeTeam ? `POT ${activeTeam.pot}` : `POT ${nextPotNumber}`}
              </span>
            </div>

            {activeTeam ? (
              <div key={activeTeam.id} className="animate-ball-pop">
                <div className="mb-1 flex items-center justify-center gap-2 text-xs text-[#94A3B8] tabular-nums">
                  <span>Pot {activeTeam.pot}</span>
                  {activeTeam.country && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeTeam.country}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    Ball #{draw.revealOrder.indexOf(activeTeam.id) + 1} of {totalTeams}
                  </span>
                </div>
                <h2 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
                  {activeTeam.name}
                </h2>
                <button
                  type="button"
                  onClick={() => onInspectTeam(activeTeam.id)}
                  className="mt-4 text-xs font-medium text-[#60A5FA] underline-offset-4 hover:underline"
                >
                  Open matchday schedule
                </button>
              </div>
            ) : (
              <div>
                <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
                  Ready to Begin
                </h2>
                <p className="mt-2 max-w-xs text-sm text-[#94A3B8]">
                  Click <strong className="text-[#F8FAFC]">Draw Next Team</strong> to pull the first club from Pot 1, or launch <strong className="text-[#F8FAFC]">Auto-Draw</strong>.
                </p>
              </div>
            )}
          </div>

          {/* Right: Revealed Home & Away Opponents */}
          <div className="flex flex-col justify-center lg:col-span-7">
            {activeTeam ? (
              <div key={activeTeam.id} className="grid gap-6 sm:grid-cols-2">
                {/* Home Column */}
                <div>
                  <div className="mb-3 flex items-baseline justify-between border-b border-[#1E2B48] pb-2">
                    <h3 className="text-sm font-semibold text-[#34D399]">
                      Home Fixtures
                    </h3>
                    <span className="font-[var(--font-mono)] text-xs text-[#64748B] tabular-nums">
                      {homeFixtures.length} matches
                    </span>
                  </div>
                  <ul className="divide-y divide-[#16213A]">
                    {homeFixtures.map((entry, idx) => {
                      const opp = teamById.get(entry.opponentId);
                      if (!opp) return null;
                      return (
                        <li
                          key={`${entry.opponentId}-${idx}`}
                          style={{ animationDelay: `${idx * 55}ms` }}
                          className="animate-fixture-enter flex items-center justify-between py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => onInspectTeam(opp.id)}
                            className="min-w-0 text-left hover:text-[#60A5FA]"
                          >
                            <div className="truncate text-sm font-medium text-[#F8FAFC]">
                              {opp.name}
                            </div>
                            <div className="text-xs text-[#64748B] tabular-nums">
                              Pot {opp.pot}
                              {opp.country ? ` · ${opp.country}` : ''}
                            </div>
                          </button>
                          <span className="ml-3 shrink-0 font-[var(--font-mono)] text-xs text-[#94A3B8] tabular-nums">
                            MD {entry.matchday}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Away Column */}
                <div>
                  <div className="mb-3 flex items-baseline justify-between border-b border-[#1E2B48] pb-2">
                    <h3 className="text-sm font-semibold text-[#FBBF24]">
                      Away Fixtures
                    </h3>
                    <span className="font-[var(--font-mono)] text-xs text-[#64748B] tabular-nums">
                      {awayFixtures.length} matches
                    </span>
                  </div>
                  <ul className="divide-y divide-[#16213A]">
                    {awayFixtures.map((entry, idx) => {
                      const opp = teamById.get(entry.opponentId);
                      if (!opp) return null;
                      return (
                        <li
                          key={`${entry.opponentId}-${idx}`}
                          style={{ animationDelay: `${(idx + 2) * 55}ms` }}
                          className="animate-fixture-enter flex items-center justify-between py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => onInspectTeam(opp.id)}
                            className="min-w-0 text-left hover:text-[#60A5FA]"
                          >
                            <div className="truncate text-sm font-medium text-[#F8FAFC]">
                              {opp.name}
                            </div>
                            <div className="text-xs text-[#64748B] tabular-nums">
                              Pot {opp.pot}
                              {opp.country ? ` · ${opp.country}` : ''}
                            </div>
                          </button>
                          <span className="ml-3 shrink-0 font-[var(--font-mono)] text-xs text-[#94A3B8] tabular-nums">
                            MD {entry.matchday}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start justify-center rounded-lg border border-dashed border-[#1E2B48] p-8 text-left">
                <p className="text-sm font-medium text-[#CBD5E1]">
                  Every drawn club receives balanced fixtures across all four pots.
                </p>
                <p className="mt-1.5 text-xs text-[#64748B] tabular-nums">
                  {draw.teams.length} teams · {draw.fixtures.length} total fixtures ·{' '}
                  {draw.countryProtection ? 'Country protection active' : 'Open draw (no country limits)'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Draw Integrity Summary Line (unboxed, clean typographic separators) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B48] pb-4 text-xs text-[#94A3B8] tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 text-[#34D399]">
            <Check className="h-3.5 w-3.5" />
            {draw.validation.homeAwayBalanced ? 'Home/Away balanced' : 'Home/Away adjusted'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#34D399]">
            <Check className="h-3.5 w-3.5" />
            {draw.validation.potBalanceOk ? 'Pot quotas verified' : 'Pot quotas approximate'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#CBD5E1]">
            <Check className="h-3.5 w-3.5 text-[#34D399]" />
            {draw.validation.matchdaysComplete ? 'Matchday schedule complete' : 'Partial schedule'}
          </span>
          {draw.countryProtection && (
            <span
              className={`inline-flex items-center gap-1.5 ${
                hasIssues ? 'text-[#FBBF24]' : 'text-[#34D399]'
              }`}
            >
              {hasIssues ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              {hasIssues
                ? `${draw.validation.sameCountryConflicts} same-country · ${draw.validation.maxTwoCountryViolations} over-2`
                : 'Zero country conflicts'}
            </span>
          )}
        </div>
        <span>
          Max consecutive H/A: {draw.validation.maxConsecutiveVenue}
        </span>
      </div>

      {/* 4-Pot Ceremony Board */}
      <section className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {([1, 2, 3, 4] as PotNumber[]).map((potNum) => {
          const potTeams = draw.teams.filter((t) => t.pot === potNum);
          const drawnInPot = potTeams.filter((t) => revealedSet.has(t.id)).length;
          return (
            <div
              key={potNum}
              className="rounded-lg border border-[#1E2B48] bg-[#0B1224]"
            >
              <div className="flex items-baseline justify-between border-b border-[#1E2B48] px-4 py-3">
                <h3
                  className={`font-[var(--font-display)] text-base font-semibold ${
                    potNum === 1 ? 'text-[#E5C76B]' : 'text-[#F8FAFC]'
                  }`}
                >
                  Pot {potNum}
                </h3>
                <span className="font-[var(--font-mono)] text-xs text-[#64748B] tabular-nums">
                  {drawnInPot} / {potTeams.length}
                </span>
              </div>
              <ul className="divide-y divide-[#141F36] px-2 py-1">
                {potTeams.map((team) => {
                  const isRevealed = revealedSet.has(team.id);
                  const isActive = activeTeamId === team.id;
                  return (
                    <li key={team.id}>
                      <button
                        type="button"
                        disabled={!isRevealed}
                        onClick={() => setFocusedTeamId(team.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-2 text-left text-sm transition-colors ${
                          isActive
                            ? 'bg-[#1D4ED8]/25 text-[#F8FAFC] ring-1 ring-inset ring-[#3B82F6]/60'
                            : isRevealed
                              ? 'text-[#E2E8F0] hover:bg-[#111A30]'
                              : 'cursor-default text-[#475569]'
                        }`}
                      >
                        <span className="truncate">
                          {isRevealed ? team.name : 'Undrawn club'}
                        </span>
                        <span className="shrink-0 font-[var(--font-mono)] text-[11px] text-[#64748B]">
                          {isRevealed ? team.country || '—' : '•••'}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>
    </div>
  );
};
