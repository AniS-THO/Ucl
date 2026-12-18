import { useEffect, useMemo, useState } from 'react';
import {
  AppView,
  DrawFormatId,
  DrawResult,
  FormatPreset,
  KnockoutRoundId,
  KnockoutState,
  MatchScore,
  PotNumber,
  Team,
  getFormatPreset,
} from './types';
import { generateLeaguePhaseDraw } from './lib/drawEngine';
import {
  ROUND_LABELS,
  computeStandings,
  createKnockoutBracket,
  recalculateBracketProgression,
  simulateAllKnockout,
  simulateKnockoutRound,
  simulateLeagueScores,
} from './lib/knockoutEngine';
import { createSampleTeams, createTeamId } from './lib/sampleClubs';
import { Header } from './components/Header';
import { TeamsSetupView } from './components/TeamsSetupView';
import { DrawStageView } from './components/DrawStageView';
import { MatrixView } from './components/MatrixView';
import { MatchdaysView } from './components/MatchdaysView';
import { KnockoutView } from './components/KnockoutView';
import { BulkPasteModal } from './components/BulkPasteModal';
import { TeamDetailDrawer } from './components/TeamDetailDrawer';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const STORAGE_KEY = 'eurodraw_state_v1';

interface PersistedState {
  tournamentName: string;
  formatId: DrawFormatId;
  countryProtection: boolean;
  teams: Team[];
  lastDraw: DrawResult | null;
  scores: Record<string, MatchScore>;
  knockout: KnockoutState | null;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const preset = getFormatPreset(parsed.formatId ?? 'ucl-36');
      return {
        tournamentName: parsed.tournamentName || 'Champions League Draw',
        formatId: preset.id,
        countryProtection: parsed.countryProtection ?? true,
        teams: Array.isArray(parsed.teams) ? parsed.teams : [],
        lastDraw: parsed.lastDraw ?? null,
        scores: parsed.scores ?? {},
        knockout: parsed.knockout ?? null,
      };
    }
  } catch {
    // Ignore storage read errors
  }

  return {
    tournamentName: 'Champions League Draw',
    formatId: 'ucl-36',
    countryProtection: true,
    teams: [],
    lastDraw: null,
    scores: {},
    knockout: null,
  };
}

function renumberSeeds(teams: Team[]): Team[] {
  const counts: Record<PotNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  return teams.map((t) => {
    counts[t.pot] += 1;
    return { ...t, seedOrder: counts[t.pot] };
  });
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [tournamentName, setTournamentName] = useState(initial.tournamentName);
  const [formatId, setFormatId] = useState<DrawFormatId>(initial.formatId);
  const [countryProtection, setCountryProtection] = useState(
    initial.countryProtection
  );
  const [teams, setTeams] = useState<Team[]>(initial.teams);
  const [draw, setDraw] = useState<DrawResult | null>(initial.lastDraw);
  const [scores, setScores] = useState<Record<string, MatchScore>>(initial.scores);
  const [knockout, setKnockout] = useState<KnockoutState | null>(initial.knockout);
  const [activeView, setActiveView] = useState<AppView>('setup');
  const [revealedCount, setRevealedCount] = useState<number>(
    initial.lastDraw ? initial.lastDraw.revealOrder.length : 0
  );
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [inspectedTeamId, setInspectedTeamId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const preset = useMemo(() => getFormatPreset(formatId), [formatId]);

  const standings = useMemo(
    () => (draw ? computeStandings(draw, scores) : []),
    [draw, scores]
  );

  const scoredMatches = useMemo(() => {
    if (!draw) return 0;
    return draw.fixtures.filter((f) => Boolean(scores[f.id])).length;
  }, [draw, scores]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        tournamentName,
        formatId,
        countryProtection,
        teams,
        lastDraw: draw,
        scores,
        knockout,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [tournamentName, formatId, countryProtection, teams, draw, scores, knockout]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3000);
  };

  const potCounts = useMemo(() => {
    const counts: Record<PotNumber, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    teams.forEach((t) => {
      counts[t.pot] += 1;
    });
    return counts;
  }, [teams]);

  const hasEmptyName = teams.some((t) => t.name.trim().length === 0);
  const allPotsComplete =
    potCounts[1] === preset.potSize &&
    potCounts[2] === preset.potSize &&
    potCounts[3] === preset.potSize &&
    potCounts[4] === preset.potSize;

  const canRunDraw = allPotsComplete && !hasEmptyName;

  const validationMessage = useMemo(() => {
    if (teams.length === 0) {
      return `0 / ${preset.totalTeams} teams entered`;
    }
    if (hasEmptyName) {
      return 'Every team slot needs a name';
    }
    if (allPotsComplete) {
      return `Ready · ${preset.totalTeams} teams across 4 pots of ${preset.potSize}`;
    }
    const remaining = preset.totalTeams - teams.length;
    if (remaining > 0) {
      return `${teams.length} / ${preset.totalTeams} teams · Add ${remaining} more`;
    }
    return `Balance pots to ${preset.potSize} teams each`;
  }, [allPotsComplete, hasEmptyName, preset.potSize, preset.totalTeams, teams.length]);

  const handleChangeFormat = (nextPreset: FormatPreset) => {
    setFormatId(nextPreset.id);
    // Keep existing teams trimmed cleanly to new pot capacity
    setTeams((prev) => {
      const kept: Team[] = [];
      for (const p of [1, 2, 3, 4] as PotNumber[]) {
        const potTeams = prev.filter((t) => t.pot === p).slice(0, nextPreset.potSize);
        kept.push(...potTeams);
      }
      return renumberSeeds(kept);
    });
  };

  const handleAddTeam = (pot: PotNumber, name: string, country: string) => {
    setTeams((prev) => {
      const potLen = prev.filter((t) => t.pot === pot).length;
      if (potLen >= preset.potSize) return prev;
      return renumberSeeds([
        ...prev,
        {
          id: createTeamId(),
          name: name.trim(),
          country: country.trim().toUpperCase(),
          pot,
          seedOrder: potLen + 1,
        },
      ]);
    });
  };

  const handleUpdateTeam = (
    id: string,
    patch: Partial<Pick<Team, 'name' | 'country' | 'pot'>>
  ) => {
    setTeams((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleRemoveTeam = (id: string) => {
    setTeams((prev) => renumberSeeds(prev.filter((t) => t.id !== id)));
  };

  const handleMoveTeamToPot = (id: string, targetPot: PotNumber) => {
    setTeams((prev) => {
      const team = prev.find((t) => t.id === id);
      if (!team || team.pot === targetPot) return prev;
      const targetList = prev.filter((t) => t.pot === targetPot);
      if (targetList.length >= preset.potSize) {
        // Swap with the last team in target pot so dragging always works smoothly even when full!
        const swapTarget = targetList[targetList.length - 1];
        return renumberSeeds(
          prev.map((t) => {
            if (t.id === id) return { ...t, pot: targetPot };
            if (t.id === swapTarget.id) return { ...t, pot: team.pot };
            return t;
          })
        );
      }
      return renumberSeeds(
        prev.map((t) => (t.id === id ? { ...t, pot: targetPot } : t))
      );
    });
  };

  const handleShufflePots = () => {
    setTeams((prev) => {
      const shuffled = [...prev];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const reassigned = shuffled.map((t, idx) => ({
        ...t,
        pot: ((idx % 4) + 1) as PotNumber,
      }));
      return renumberSeeds(reassigned);
    });
    notify('Teams shuffled evenly across all four pots.');
  };

  const handleLoadSample = () => {
    setTeams(createSampleTeams(preset.potSize));
    notify(`Loaded ${preset.totalTeams} European clubs into 4 pots.`);
  };

  const handleClearAll = () => {
    setTeams([]);
    notify('All teams cleared.');
  };

  const handleBulkApply = (
    parsed: { name: string; country: string }[],
    options: { mode: 'replace' | 'fill-empty'; distribution: 'sequential' | 'round-robin' }
  ) => {
    const base = options.mode === 'replace' ? [] : [...teams];
    const remaining: Record<PotNumber, number> = {
      1: preset.potSize - base.filter((t) => t.pot === 1).length,
      2: preset.potSize - base.filter((t) => t.pot === 2).length,
      3: preset.potSize - base.filter((t) => t.pot === 3).length,
      4: preset.potSize - base.filter((t) => t.pot === 4).length,
    };

    const next = [...base];
    let rrCursor = 0;

    for (const item of parsed) {
      let chosenPot: PotNumber | null = null;
      if (options.distribution === 'sequential') {
        for (const p of [1, 2, 3, 4] as PotNumber[]) {
          if (remaining[p] > 0) {
            chosenPot = p;
            break;
          }
        }
      } else {
        for (let step = 0; step < 4; step++) {
          const p = (((rrCursor + step) % 4) + 1) as PotNumber;
          if (remaining[p] > 0) {
            chosenPot = p;
            rrCursor = (rrCursor + step + 1) % 4;
            break;
          }
        }
      }
      if (!chosenPot) break;
      remaining[chosenPot] -= 1;
      next.push({
        id: createTeamId(),
        name: item.name,
        country: item.country,
        pot: chosenPot,
        seedOrder: 1,
      });
    }

    setTeams(renumberSeeds(next));
    notify(`Imported ${next.length - base.length} teams into the pots.`);
  };

  const handleRunDraw = () => {
    if (!canRunDraw) {
      setActiveView('setup');
      notify(`Enter ${preset.potSize} teams in each pot to run the draw.`);
      return;
    }
    const result = generateLeaguePhaseDraw({
      teams,
      preset,
      countryProtection,
      tournamentName,
    });
    setDraw(result);
    setScores({});
    setKnockout(null);
    setRevealedCount(0);
    setActiveView('draw');
    notify('Draw generated. Start revealing teams on stage.');
  };

  const handleUpdateScore = (fixtureId: string, score: MatchScore | null) => {
    setScores((prev) => {
      if (!score) {
        const next = { ...prev };
        delete next[fixtureId];
        return next;
      }
      return { ...prev, [fixtureId]: score };
    });
  };

  const handleSimulateMatchday = (matchday: number) => {
    if (!draw) return;
    setScores((prev) => simulateLeagueScores(draw, prev, { matchday }));
    notify(`Simulated Matchday ${matchday} scores.`);
  };

  const handleSimulateAllLeague = () => {
    if (!draw) return;
    setScores((prev) => simulateLeagueScores(draw, prev, { onlyMissing: false }));
    notify('Simulated all League Phase match scores.');
  };

  const handleClearLeagueScores = () => {
    setScores({});
    notify('League Phase scores cleared.');
  };

  const handleGenerateKnockout = (source: 'standings' | 'seeded-order') => {
    if (!draw) return;
    const bracket = createKnockoutBracket(draw, standings, source);
    setKnockout(bracket);
    setActiveView('knockout');
    notify('Knockout Phase bracket drawn.');
  };

  const handleSimulateLeagueAndDraw = () => {
    if (!draw) return;
    const fullScores = simulateLeagueScores(draw, scores, { onlyMissing: true });
    setScores(fullScores);
    const updatedStandings = computeStandings(draw, fullScores);
    const bracket = createKnockoutBracket(draw, updatedStandings, 'standings');
    setKnockout(bracket);
    notify('League Phase simulated and Knockout bracket drawn.');
  };

  const handleUpdateTie = (
    tieId: string,
    patch: {
      leg1: MatchScore | null;
      leg2: MatchScore | null;
      penWinnerId: string | null;
    }
  ) => {
    setKnockout((prev) => {
      if (!prev) return null;
      const updated = prev.ties.map((t) =>
        t.id === tieId
          ? {
              ...t,
              leg1: patch.leg1,
              leg2: patch.leg2,
              penWinnerId: patch.penWinnerId,
            }
          : t
      );
      const { ties, championId } = recalculateBracketProgression(updated);
      return { ...prev, ties, championId };
    });
  };

  const handleSimulateRound = (round: KnockoutRoundId) => {
    if (!draw || !knockout) return;
    setKnockout(simulateKnockoutRound(draw, knockout, round));
    notify(`Simulated ${ROUND_LABELS[round]}.`);
  };

  const handleSimulateAllKnockout = () => {
    if (!draw || !knockout) return;
    setKnockout(simulateAllKnockout(draw, knockout));
    notify('Knockout Phase simulated through the Final.');
  };

  const handleClearKnockoutScores = () => {
    setKnockout((prev) => {
      if (!prev) return null;
      const cleared = prev.ties.map((t) => ({
        ...t,
        leg1: null,
        leg2: null,
        penWinnerId: null,
        winnerId: null,
      }));
      const { ties, championId } = recalculateBracketProgression(cleared);
      return { ...prev, ties, championId };
    });
    notify('Knockout scores reset.');
  };

  const inspectedTeam = useMemo(() => {
    if (!inspectedTeamId || !draw) return null;
    return draw.teams.find((t) => t.id === inspectedTeamId) ?? null;
  }, [draw, inspectedTeamId]);

  return (
    <div className="min-h-screen bg-[#060B18] text-[#F8FAFC] flex flex-col">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        hasDraw={Boolean(draw)}
        canRunDraw={canRunDraw}
        onRunDraw={handleRunDraw}
      />

      <main className="flex-1">
        {activeView === 'setup' && (
          <TeamsSetupView
            tournamentName={tournamentName}
            onChangeTournamentName={setTournamentName}
            preset={preset}
            onChangeFormat={handleChangeFormat}
            countryProtection={countryProtection}
            onToggleCountryProtection={setCountryProtection}
            teams={teams}
            onAddTeam={handleAddTeam}
            onUpdateTeam={handleUpdateTeam}
            onRemoveTeam={handleRemoveTeam}
            onMoveTeamToPot={handleMoveTeamToPot}
            onShufflePots={handleShufflePots}
            onLoadSample={handleLoadSample}
            onClearAll={handleClearAll}
            onOpenBulkPaste={() => setIsBulkOpen(true)}
            onRunDraw={handleRunDraw}
            canRunDraw={canRunDraw}
            validationMessage={validationMessage}
          />
        )}

        {activeView === 'draw' && draw && (
          <DrawStageView
            draw={draw}
            onRedraw={handleRunDraw}
            onGoToMatrix={() => setActiveView('matrix')}
            onInspectTeam={setInspectedTeamId}
            onNotify={notify}
            revealedCount={revealedCount}
            onChangeRevealedCount={setRevealedCount}
          />
        )}

        {activeView === 'matrix' && draw && (
          <MatrixView
            draw={draw}
            onInspectTeam={setInspectedTeamId}
            onNotify={notify}
          />
        )}

        {activeView === 'matchdays' && draw && (
          <MatchdaysView
            draw={draw}
            scores={scores}
            onUpdateScore={handleUpdateScore}
            onSimulateMatchday={handleSimulateMatchday}
            onSimulateAll={handleSimulateAllLeague}
            onClearScores={handleClearLeagueScores}
            onGoToKnockout={() => setActiveView('knockout')}
            onInspectTeam={setInspectedTeamId}
            onNotify={notify}
          />
        )}

        {activeView === 'knockout' && draw && (
          <KnockoutView
            draw={draw}
            standings={standings}
            scoredMatches={scoredMatches}
            knockout={knockout}
            onSimulateLeagueAndDraw={handleSimulateLeagueAndDraw}
            onGenerateKnockout={handleGenerateKnockout}
            onUpdateTie={handleUpdateTie}
            onSimulateRound={handleSimulateRound}
            onSimulateAllKnockout={handleSimulateAllKnockout}
            onClearKnockoutScores={handleClearKnockoutScores}
            onGoToMatchdays={() => setActiveView('matchdays')}
            onInspectTeam={setInspectedTeamId}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#141F36] py-5">
        <div className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-3 px-4 text-xs text-[#64748B] sm:flex-row sm:px-6 lg:px-8">
          <span>EuroDraw · Swiss-Format League Phase &amp; Knockout Draw</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <span>Saved locally in your browser</span>
            <PWAInstallButton />
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      <BulkPasteModal
        isOpen={isBulkOpen}
        onClose={() => setIsBulkOpen(false)}
        preset={preset}
        onApply={handleBulkApply}
      />

      <TeamDetailDrawer
        team={inspectedTeam}
        draw={draw}
        onClose={() => setInspectedTeamId(null)}
        onSelectTeam={(id) => setInspectedTeamId(id)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-6 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#334155] bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-[#F8FAFC] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
