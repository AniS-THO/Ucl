import React, { useMemo, useState } from 'react';
import {
  Copy,
  Printer,
  RotateCcw,
  Sparkles,
  Trophy,
  Shuffle,
  ArrowRight,
} from 'lucide-react';
import {
  DrawResult,
  KnockoutRoundId,
  KnockoutState,
  KnockoutTie,
  LeagueStandingRow,
  MatchScore,
  Team,
} from '../types';
import {
  ROUND_LABELS,
  exportKnockoutToText,
  getTieAggregate,
} from '../lib/knockoutEngine';
import { StandingsTable } from './StandingsTable';
import { TieEditorModal } from './TieEditorModal';

const STADIUM_IMAGE = '/src/assets/images/stadium_night_pitch_1797617045777.jpg';

interface KnockoutViewProps {
  draw: DrawResult;
  standings: LeagueStandingRow[];
  scoredMatches: number;
  knockout: KnockoutState | null;
  onSimulateLeagueAndDraw: () => void;
  onGenerateKnockout: (source: 'standings' | 'seeded-order') => void;
  onUpdateTie: (
    tieId: string,
    patch: {
      leg1: MatchScore | null;
      leg2: MatchScore | null;
      penWinnerId: string | null;
    }
  ) => void;
  onSimulateRound: (round: KnockoutRoundId) => void;
  onSimulateAllKnockout: () => void;
  onClearKnockoutScores: () => void;
  onGoToMatchdays: () => void;
  onInspectTeam: (teamId: string) => void;
  onNotify: (message: string) => void;
}

type KnockoutTab = 'bracket' | 'rounds' | 'standings';

interface BracketTieCardProps {
  tie: KnockoutTie;
  teamById: Map<string, Team>;
  onEdit: (tieId: string) => void;
  compact?: boolean;
}

const BracketTieCard: React.FC<BracketTieCardProps> = ({
  tie,
  teamById,
  onEdit,
  compact = false,
}) => {
  const teamA = tie.teamAId ? teamById.get(tie.teamAId) ?? null : null;
  const teamB = tie.teamBId ? teamById.get(tie.teamBId) ?? null : null;
  const agg = getTieAggregate(tie);
  const canEdit = Boolean(teamA && teamB);
  const isFinal = tie.round === 'final';

  const rowClass = (teamId: string | null, isTop: boolean) => {
    const isWinner = Boolean(teamId && tie.winnerId === teamId);
    const isLoser = Boolean(tie.winnerId && teamId && tie.winnerId !== teamId);
    return `flex items-center justify-between gap-2 px-2.5 ${
      compact ? 'py-1.5' : 'py-2'
    } ${isTop ? 'border-b border-[#141F36]' : ''} ${
      isWinner ? 'text-[#F8FAFC] font-semibold' : isLoser ? 'text-[#64748B]' : 'text-[#CBD5E1]'
    }`;
  };

  return (
    <button
      type="button"
      onClick={() => onEdit(tie.id)}
      disabled={!canEdit}
      title={
        canEdit
          ? `Click to enter score for ${teamA?.name} vs ${teamB?.name}`
          : 'Waiting for previous round winner'
      }
      className={`group w-full overflow-hidden rounded-md border text-left transition-colors ${
        isFinal
          ? 'border-[#E5C76B]/60 bg-[#0F1930] hover:border-[#E5C76B]'
          : canEdit
            ? 'border-[#1E2B48] bg-[#0B1224] hover:border-[#3B82F6]'
            : 'cursor-default border-[#141F36] bg-[#080E1E]'
      }`}
    >
      {/* Top Team (Team A / Leg 1 Host) */}
      <div className={rowClass(tie.teamAId, true)}>
        <span className="truncate text-xs">
          {teamA ? (
            teamA.name
          ) : (
            <span className="text-[#475569]">{tie.slotALabel}</span>
          )}
        </span>
        <span className="shrink-0 font-[var(--font-mono)] text-xs tabular-nums">
          {tie.leg1 || tie.leg2 ? agg.scoreA : ''}
          {agg.isDraw && tie.winnerId === tie.teamAId && (
            <span className="ml-1 text-[10px] text-[#E5C76B]">p</span>
          )}
        </span>
      </div>

      {/* Bottom Team (Team B / Leg 2 Host / Seeded) */}
      <div className={rowClass(tie.teamBId, false)}>
        <span className="truncate text-xs">
          {teamB ? (
            teamB.name
          ) : (
            <span className="text-[#475569]">{tie.slotBLabel}</span>
          )}
        </span>
        <span className="shrink-0 font-[var(--font-mono)] text-xs tabular-nums">
          {tie.leg1 || tie.leg2 ? agg.scoreB : ''}
          {agg.isDraw && tie.winnerId === tie.teamBId && (
            <span className="ml-1 text-[10px] text-[#E5C76B]">p</span>
          )}
        </span>
      </div>

      {/* Tiny leg breakdown line when played */}
      {!isFinal && (tie.leg1 || tie.leg2) && (
        <div className="flex items-center justify-between border-t border-[#141F36] bg-[#080D1A] px-2.5 py-0.5 font-[var(--font-mono)] text-[10px] text-[#64748B] tabular-nums">
          <span>L1 {tie.leg1 ? `${tie.leg1.home}-${tie.leg1.away}` : '–'}</span>
          <span>L2 {tie.leg2 ? `${tie.leg2.away}-${tie.leg2.home}` : '–'}</span>
        </div>
      )}
    </button>
  );
};

export const KnockoutView: React.FC<KnockoutViewProps> = ({
  draw,
  standings,
  scoredMatches,
  knockout,
  onSimulateLeagueAndDraw,
  onGenerateKnockout,
  onUpdateTie,
  onSimulateRound,
  onSimulateAllKnockout,
  onClearKnockoutScores,
  onGoToMatchdays,
  onInspectTeam,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<KnockoutTab>('bracket');
  const [editingTieId, setEditingTieId] = useState<string | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  const teamById = useMemo(
    () => new Map<string, Team>(draw.teams.map((t) => [t.id, t])),
    [draw.teams]
  );

  const editingTie = useMemo(() => {
    if (!editingTieId || !knockout) return null;
    return knockout.ties.find((t) => t.id === editingTieId) ?? null;
  }, [editingTieId, knockout]);

  const leagueComplete = scoredMatches === draw.fixtures.length;
  const champion = knockout?.championId
    ? teamById.get(knockout.championId) ?? null
    : null;

  const handleCopy = async () => {
    if (!knockout) return;
    try {
      await navigator.clipboard.writeText(exportKnockoutToText(draw, knockout));
      onNotify('Knockout bracket summary copied to clipboard.');
    } catch {
      onNotify('Unable to copy automatically.');
    }
  };

  // Pre-draw state: show Standings + quick bracket launch options
  if (!knockout) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 border-b border-[#1E2B48] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Knockout Phase &amp; Standings
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8] tabular-nums">
              {scoredMatches} of {draw.fixtures.length} League Phase matches scored
              {draw.teams.length >= 24
                ? ' · Top 8 straight to Round of 16, 9th–24th play Play-offs'
                : draw.teams.length >= 16
                  ? ' · All 16 advance to the Round of 16 bracket'
                  : ' · Top 4 bye to Quarter-finals, 5th–12th play Play-offs'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!leagueComplete && (
              <button
                type="button"
                onClick={onSimulateLeagueAndDraw}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <Sparkles className="h-4 w-4" />
                Simulate League &amp; Draw Bracket
              </button>
            )}
            <button
              type="button"
              onClick={() => onGenerateKnockout('standings')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
                leagueComplete
                  ? 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                  : 'border border-[#334155] bg-[#0B1224] text-[#F8FAFC] hover:border-[#60A5FA]'
              }`}
            >
              <Shuffle className="h-4 w-4" />
              Draw Knockout Bracket
            </button>
            <button
              type="button"
              onClick={onGoToMatchdays}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3.5 py-2 text-sm font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
            >
              Enter Scores
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <StandingsTable standings={standings} onInspectTeam={onInspectTeam} />
      </div>
    );
  }

  const tiesByRoundAndSide = (round: KnockoutRoundId, side: 'left' | 'right' | 'center') =>
    knockout.ties
      .filter((t) => t.round === round && t.side === side)
      .sort((a, b) => a.order - b.order);

  const leftPO = tiesByRoundAndSide('playoffs', 'left');
  const rightPO = tiesByRoundAndSide('playoffs', 'right');
  const leftR16 = tiesByRoundAndSide('r16', 'left');
  const rightR16 = tiesByRoundAndSide('r16', 'right');
  const leftQF = tiesByRoundAndSide('qf', 'left');
  const rightQF = tiesByRoundAndSide('qf', 'right');
  const leftSF = tiesByRoundAndSide('sf', 'left');
  const rightSF = tiesByRoundAndSide('sf', 'right');
  const finalTie = tiesByRoundAndSide('final', 'center')[0] ?? null;

  const roundOrder: KnockoutRoundId[] = (
    ['playoffs', 'r16', 'qf', 'sf', 'final'] as KnockoutRoundId[]
  ).filter((r) => knockout.ties.some((t) => t.round === r));

  const hasAnyScore = knockout.ties.some((t) => t.leg1 || t.leg2);

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Header & Controls */}
      <div className="mb-5 flex flex-col gap-4 border-b border-[#1E2B48] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#F8FAFC]">
            Knockout Phase
          </h1>
          <p className="mt-0.5 text-xs text-[#94A3B8] tabular-nums">
            {draw.tournamentName} · Paired bracket draw · Click any tie to enter Leg 1 &amp; Leg 2 scores
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Knockout view"
            className="flex items-center gap-0.5 rounded-md border border-[#1E2B48] bg-[#0B1224] p-0.5"
          >
            {(
              [
                { id: 'bracket', label: 'Bracket' },
                { id: 'rounds', label: 'Round by Round' },
                { id: 'standings', label: 'Standings' },
              ] as { id: KnockoutTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onSimulateAllKnockout}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#334155] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#E5C76B] hover:border-[#E5C76B]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Simulate Knockout
          </button>

          <button
            type="button"
            onClick={() => onGenerateKnockout('standings')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Redraw Bracket
          </button>

          <button
            type="button"
            disabled={!hasAnyScore}
            onClick={onClearKnockoutScores}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#7F1D1D] hover:text-[#FCA5A5] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Scores
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* Champion Banner when Final completes */}
      {champion && (
        <section className="relative mb-6 overflow-hidden rounded-xl border border-[#E5C76B]/60 bg-[#0B1224]">
          {!bannerImgFailed && (
            <img
              src={STADIUM_IMAGE}
              alt="Championship night stadium"
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#060B18]/92 via-[#060B18]/80 to-[#060B18]/92"
          />
          <div className="relative z-10 flex flex-col items-center justify-center px-6 py-7 text-center">
            <Trophy className="mb-2 h-7 w-7 text-[#E5C76B]" />
            <div className="text-xs font-medium text-[#E5C76B]">
              {draw.tournamentName} Champion
            </div>
            <h2 className="mt-1 font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F8FAFC] sm:text-4xl">
              {champion.name}
            </h2>
            {champion.country && (
              <div className="mt-1 text-xs text-[#94A3B8]">
                Pot {champion.pot} · {champion.country}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Symmetrical Tournament Bracket */}
      {activeTab === 'bracket' && (
        <div className="overflow-x-auto pb-4">
          <div className="flex min-w-[1180px] items-stretch justify-between gap-3">
            {/* Left Path: Play-offs -> R16 -> QF -> SF */}
            {knockout.hasPlayoffs && (
              <div className="flex w-[160px] shrink-0 flex-col">
                <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                  Play-offs
                </div>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {leftPO.map((tie) => (
                    <BracketTieCard
                      key={tie.id}
                      tie={tie}
                      teamById={teamById}
                      onEdit={setEditingTieId}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}

            {knockout.hasR16 && (
              <div className="flex w-[160px] shrink-0 flex-col">
                <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                  Round of 16
                </div>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {leftR16.map((tie) => (
                    <BracketTieCard
                      key={tie.id}
                      tie={tie}
                      teamById={teamById}
                      onEdit={setEditingTieId}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="flex w-[160px] shrink-0 flex-col">
              <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                Quarter-finals
              </div>
              <div className="flex flex-1 flex-col justify-around gap-6">
                {leftQF.map((tie) => (
                  <BracketTieCard
                    key={tie.id}
                    tie={tie}
                    teamById={teamById}
                    onEdit={setEditingTieId}
                  />
                ))}
              </div>
            </div>

            <div className="flex w-[160px] shrink-0 flex-col">
              <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                Semi-final
              </div>
              <div className="flex flex-1 flex-col justify-center">
                {leftSF.map((tie) => (
                  <BracketTieCard
                    key={tie.id}
                    tie={tie}
                    teamById={teamById}
                    onEdit={setEditingTieId}
                  />
                ))}
              </div>
            </div>

            {/* Center: Final */}
            <div className="flex w-[184px] shrink-0 flex-col px-1">
              <div className="mb-3 text-center text-xs font-semibold text-[#E5C76B]">
                Final
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-3">
                <Trophy
                  className={`h-6 w-6 ${
                    champion ? 'text-[#E5C76B]' : 'text-[#475569]'
                  }`}
                />
                {finalTie && (
                  <BracketTieCard
                    tie={finalTie}
                    teamById={teamById}
                    onEdit={setEditingTieId}
                  />
                )}
                {champion && (
                  <div className="text-center text-xs font-semibold text-[#E5C76B]">
                    {champion.name}
                  </div>
                )}
              </div>
            </div>

            {/* Right Path: SF -> QF -> R16 -> Play-offs */}
            <div className="flex w-[160px] shrink-0 flex-col">
              <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                Semi-final
              </div>
              <div className="flex flex-1 flex-col justify-center">
                {rightSF.map((tie) => (
                  <BracketTieCard
                    key={tie.id}
                    tie={tie}
                    teamById={teamById}
                    onEdit={setEditingTieId}
                  />
                ))}
              </div>
            </div>

            <div className="flex w-[160px] shrink-0 flex-col">
              <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                Quarter-finals
              </div>
              <div className="flex flex-1 flex-col justify-around gap-6">
                {rightQF.map((tie) => (
                  <BracketTieCard
                    key={tie.id}
                    tie={tie}
                    teamById={teamById}
                    onEdit={setEditingTieId}
                  />
                ))}
              </div>
            </div>

            {knockout.hasR16 && (
              <div className="flex w-[160px] shrink-0 flex-col">
                <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                  Round of 16
                </div>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {rightR16.map((tie) => (
                    <BracketTieCard
                      key={tie.id}
                      tie={tie}
                      teamById={teamById}
                      onEdit={setEditingTieId}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}

            {knockout.hasPlayoffs && (
              <div className="flex w-[160px] shrink-0 flex-col">
                <div className="mb-3 text-center text-xs font-medium text-[#94A3B8]">
                  Play-offs
                </div>
                <div className="flex flex-1 flex-col justify-around gap-3">
                  {rightPO.map((tie) => (
                    <BracketTieCard
                      key={tie.id}
                      tie={tie}
                      teamById={teamById}
                      onEdit={setEditingTieId}
                      compact
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Round-by-Round List View */}
      {activeTab === 'rounds' && (
        <div className="space-y-6">
          {roundOrder.map((round) => {
            const roundTies = knockout.ties
              .filter((t) => t.round === round)
              .sort((a, b) => a.order - b.order);
            const canSimRound = roundTies.some((t) => t.teamAId && t.teamBId);
            return (
              <section
                key={round}
                className="rounded-lg border border-[#1E2B48] bg-[#0B1224]"
              >
                <div className="flex items-center justify-between border-b border-[#1E2B48] px-5 py-3.5">
                  <div>
                    <h2 className="font-[var(--font-display)] text-lg font-semibold text-[#F8FAFC]">
                      {ROUND_LABELS[round]}
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      {round === 'final'
                        ? 'Single-leg match'
                        : 'Two-legged tie · Seeded team hosts Leg 2'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canSimRound}
                    onClick={() => onSimulateRound(round)}
                    className="no-print whitespace-nowrap text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] disabled:text-[#475569]"
                  >
                    Simulate {ROUND_LABELS[round]}
                  </button>
                </div>

                <div className="grid grid-cols-1 divide-y divide-[#141F36] lg:grid-cols-2 lg:divide-y-0">
                  {roundTies.map((tie, idx) => {
                    const teamA = tie.teamAId ? teamById.get(tie.teamAId) : null;
                    const teamB = tie.teamBId ? teamById.get(tie.teamBId) : null;
                    const agg = getTieAggregate(tie);
                    const isFinal = round === 'final';
                    const borderRight =
                      !isFinal && idx % 2 === 0
                        ? 'lg:border-r lg:border-[#141F36]'
                        : '';
                    const borderBottom =
                      !isFinal &&
                      idx < roundTies.length - (roundTies.length % 2 === 0 ? 2 : 1)
                        ? 'lg:border-b lg:border-[#141F36]'
                        : '';

                    return (
                      <button
                        key={tie.id}
                        type="button"
                        disabled={!teamA || !teamB}
                        onClick={() => setEditingTieId(tie.id)}
                        className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[#111A30]/70 disabled:cursor-default ${borderRight} ${borderBottom} ${
                          isFinal ? 'lg:col-span-2' : ''
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                          <span
                            className={`truncate text-sm ${
                              tie.winnerId === tie.teamAId
                                ? 'font-bold text-[#F8FAFC]'
                                : teamA
                                  ? 'text-[#CBD5E1]'
                                  : 'text-[#475569]'
                            }`}
                          >
                            {teamA?.name ?? tie.slotALabel}
                          </span>
                        </div>

                        <div className="shrink-0 text-center">
                          <div className="font-[var(--font-mono)] text-xs font-semibold text-[#F8FAFC] tabular-nums">
                            {tie.leg1 || tie.leg2
                              ? `${agg.scoreA} – ${agg.scoreB}`
                              : 'vs'}
                          </div>
                          {!isFinal && (tie.leg1 || tie.leg2) && (
                            <div className="font-[var(--font-mono)] text-[10px] text-[#64748B] tabular-nums">
                              {tie.leg1 ? `${tie.leg1.home}-${tie.leg1.away}` : '–'} /{' '}
                              {tie.leg2 ? `${tie.leg2.away}-${tie.leg2.home}` : '–'}
                            </div>
                          )}
                          {agg.isDraw && tie.winnerId && (
                            <div className="text-[10px] text-[#E5C76B]">
                              pen.
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 items-center justify-start gap-2 text-left">
                          <span
                            className={`truncate text-sm ${
                              tie.winnerId === tie.teamBId
                                ? 'font-bold text-[#F8FAFC]'
                                : teamB
                                  ? 'text-[#CBD5E1]'
                                  : 'text-[#475569]'
                            }`}
                          >
                            {teamB?.name ?? tie.slotBLabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* League Standings Reference Tab */}
      {activeTab === 'standings' && (
        <StandingsTable standings={standings} onInspectTeam={onInspectTeam} />
      )}

      <TieEditorModal
        tie={editingTie}
        teamById={teamById}
        onClose={() => setEditingTieId(null)}
        onSave={onUpdateTie}
      />
    </div>
  );
};
