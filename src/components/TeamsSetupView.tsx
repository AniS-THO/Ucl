import React, { useState } from 'react';
import {
  ClipboardPaste,
  GripVertical,
  Plus,
  Shuffle,
  Trash2,
  Sparkles,
  Play,
  RotateCcw,
} from 'lucide-react';
import { FORMAT_PRESETS, FormatPreset, PotNumber, Team } from '../types';

const HERO_HALL_IMAGE = '/src/assets/images/hero_ucl_draw_hall_1797617046801.jpg';

interface TeamsSetupViewProps {
  tournamentName: string;
  onChangeTournamentName: (name: string) => void;
  preset: FormatPreset;
  onChangeFormat: (preset: FormatPreset) => void;
  countryProtection: boolean;
  onToggleCountryProtection: (enabled: boolean) => void;
  teams: Team[];
  onAddTeam: (pot: PotNumber, name: string, country: string) => void;
  onUpdateTeam: (id: string, patch: Partial<Pick<Team, 'name' | 'country' | 'pot'>>) => void;
  onRemoveTeam: (id: string) => void;
  onMoveTeamToPot: (id: string, targetPot: PotNumber) => void;
  onShufflePots: () => void;
  onLoadSample: () => void;
  onClearAll: () => void;
  onOpenBulkPaste: () => void;
  onRunDraw: () => void;
  canRunDraw: boolean;
  validationMessage: string;
}

const POT_LABEL_ACCENT: Record<PotNumber, string> = {
  1: 'text-[#E5C76B]',
  2: 'text-[#93C5FD]',
  3: 'text-[#CBD5E1]',
  4: 'text-[#94A3B8]',
};

const POT_SUBTITLE: Record<PotNumber, string> = {
  1: 'Top seeds',
  2: 'Second tier',
  3: 'Third tier',
  4: 'Fourth tier',
};

export const TeamsSetupView: React.FC<TeamsSetupViewProps> = ({
  tournamentName,
  onChangeTournamentName,
  preset,
  onChangeFormat,
  countryProtection,
  onToggleCountryProtection,
  teams,
  onAddTeam,
  onUpdateTeam,
  onRemoveTeam,
  onMoveTeamToPot,
  onShufflePots,
  onLoadSample,
  onClearAll,
  onOpenBulkPaste,
  onRunDraw,
  canRunDraw,
  validationMessage,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [quickNames, setQuickNames] = useState<Record<PotNumber, string>>({
    1: '',
    2: '',
    3: '',
    4: '',
  });
  const [quickCountries, setQuickCountries] = useState<Record<PotNumber, string>>({
    1: '',
    2: '',
    3: '',
    4: '',
  });
  const [draggedTeamId, setDraggedTeamId] = useState<string | null>(null);
  const [dragOverPot, setDragOverPot] = useState<PotNumber | null>(null);

  const handleQuickAdd = (pot: PotNumber) => {
    const rawName = quickNames[pot].trim();
    if (!rawName) return;
    const potCount = teams.filter((t) => t.pot === pot).length;
    if (potCount >= preset.potSize) return;
    onAddTeam(pot, rawName, quickCountries[pot].trim().toUpperCase().slice(0, 4));
    setQuickNames((prev) => ({ ...prev, [pot]: '' }));
    setQuickCountries((prev) => ({ ...prev, [pot]: '' }));
  };

  const handleDropOnPot = (targetPot: PotNumber) => {
    if (draggedTeamId) {
      onMoveTeamToPot(draggedTeamId, targetPot);
    }
    setDraggedTeamId(null);
    setDragOverPot(null);
  };

  const totalMatches = (preset.totalTeams * preset.matchesPerTeam) / 2;
  const filledCount = teams.length;
  const isFull = filledCount === preset.totalTeams;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Compact Broadcast Hero Banner */}
      <section className="relative overflow-hidden rounded-xl border border-[#1E2B48] bg-[#0B1224]">
        {!heroImgFailed ? (
          <img
            src={HERO_HALL_IMAGE}
            alt="European tournament draw auditorium with glass bowl of draw spheres"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="h-[220px] w-full object-cover object-center sm:h-[240px]"
          />
        ) : (
          <div className="h-[220px] w-full bg-gradient-to-br from-[#0F1E3D] via-[#0B1224] to-[#060B18] sm:h-[240px]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#060B18]/95 via-[#060B18]/78 to-[#060B18]/45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#060B18]/90 via-transparent to-transparent"
        />

        <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1] tabular-nums">
                <span>League Phase Format</span>
                <span aria-hidden="true">·</span>
                <span>{preset.totalTeams} teams</span>
                <span aria-hidden="true">·</span>
                <span>{preset.matchesPerTeam} matchdays</span>
                <span aria-hidden="true">·</span>
                <span>{totalMatches} total fixtures</span>
              </div>
              <input
                type="text"
                aria-label="Tournament name"
                value={tournamentName}
                onChange={(e) => onChangeTournamentName(e.target.value)}
                placeholder="Enter tournament name"
                className="w-full max-w-xl bg-transparent font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#F8FAFC] placeholder-[#64748B] border-b border-transparent hover:border-[#334155] focus:border-[#E5C76B] focus:outline-none sm:text-4xl"
              />
              <p className="mt-2 max-w-xl text-sm text-[#CBD5E1]">
                {preset.description}. Enter your own teams below, seed them across four pots, and run the draw ceremony.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenBulkPaste}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#334155] bg-[#0B1224]/85 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] backdrop-blur transition-colors hover:border-[#60A5FA] hover:bg-[#111A30]"
              >
                <ClipboardPaste className="h-4 w-4 text-[#93C5FD]" />
                Paste List
              </button>
              <button
                type="button"
                onClick={onLoadSample}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-md border border-[#334155] bg-[#0B1224]/85 px-4 py-2.5 text-sm font-medium text-[#F8FAFC] backdrop-blur transition-colors hover:border-[#E5C76B] hover:bg-[#111A30]"
              >
                <Sparkles className="h-4 w-4 text-[#E5C76B]" />
                Fill {preset.totalTeams} Clubs
              </button>
              <button
                type="button"
                disabled={!canRunDraw}
                onClick={onRunDraw}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-[#1E2B48] disabled:text-[#64748B]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Draw
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Format & Controls Toolbar */}
      <section className="mt-6 flex flex-col gap-4 border-b border-[#1E2B48] pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-[#94A3B8]">Format</span>
          <div
            role="group"
            aria-label="Tournament format"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1E2B48] bg-[#0B1224] p-1"
          >
            {FORMAT_PRESETS.map((f) => {
              const active = preset.id === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onChangeFormat(f)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {f.shortLabel}
                </button>
              );
            })}
          </div>

          <label className="ml-1 inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#1E2B48] bg-[#0B1224] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#334155]">
            <input
              type="checkbox"
              checked={countryProtection}
              onChange={(e) => onToggleCountryProtection(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#2563EB]"
            />
            <span>Country protection</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`mr-2 text-xs font-medium tabular-nums ${
              isFull ? 'text-[#34D399]' : 'text-[#94A3B8]'
            }`}
          >
            {validationMessage}
          </span>
          <button
            type="button"
            disabled={teams.length < 2}
            onClick={onShufflePots}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#334155] hover:text-[#F8FAFC] disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle Pots
          </button>
          <button
            type="button"
            disabled={teams.length === 0}
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1E2B48] bg-[#0B1224] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#7F1D1D] hover:text-[#FCA5A5] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear All
          </button>
        </div>
      </section>

      {/* 4-Column Seeded Pots Grid */}
      <section className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {([1, 2, 3, 4] as PotNumber[]).map((potNum) => {
          const potTeams = teams
            .filter((t) => t.pot === potNum)
            .sort((a, b) => a.seedOrder - b.seedOrder);
          const isPotFull = potTeams.length >= preset.potSize;
          const isDropTarget = dragOverPot === potNum;

          return (
            <div
              key={potNum}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverPot !== potNum) setDragOverPot(potNum);
              }}
              onDragLeave={() => {
                if (dragOverPot === potNum) setDragOverPot(null);
              }}
              onDrop={() => handleDropOnPot(potNum)}
              className={`flex flex-col rounded-lg border bg-[#0B1224] transition-colors ${
                isDropTarget
                  ? 'border-[#3B82F6] bg-[#0F1B33]'
                  : 'border-[#1E2B48]'
              }`}
            >
              {/* Pot Header */}
              <div className="flex items-baseline justify-between border-b border-[#1E2B48] px-4 py-3.5">
                <div>
                  <h2
                    className={`font-[var(--font-display)] text-lg font-semibold ${POT_LABEL_ACCENT[potNum]}`}
                  >
                    Pot {potNum}
                  </h2>
                  <p className="text-xs text-[#64748B]">{POT_SUBTITLE[potNum]}</p>
                </div>
                <span
                  className={`font-[var(--font-mono)] text-xs tabular-nums ${
                    isPotFull ? 'text-[#34D399]' : 'text-[#94A3B8]'
                  }`}
                >
                  {potTeams.length} / {preset.potSize}
                </span>
              </div>

              {/* Team Rows */}
              <div className="flex-1 divide-y divide-[#141F36] px-2 py-1">
                {potTeams.length === 0 ? (
                  <div className="px-3 py-8 text-center text-xs text-[#64748B]">
                    No teams yet. Add a name below or drag a team here.
                  </div>
                ) : (
                  potTeams.map((team, idx) => (
                    <div
                      key={team.id}
                      draggable
                      onDragStart={() => setDraggedTeamId(team.id)}
                      onDragEnd={() => {
                        setDraggedTeamId(null);
                        setDragOverPot(null);
                      }}
                      className="group flex items-center gap-1.5 px-1.5 py-2 transition-colors hover:bg-[#111A30] rounded"
                    >
                      <span
                        title="Drag to move between pots"
                        className="cursor-grab text-[#334155] transition-colors group-hover:text-[#64748B] active:cursor-grabbing"
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>
                      <span className="w-5 shrink-0 font-[var(--font-mono)] text-[11px] text-[#64748B] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <input
                        type="text"
                        value={team.name}
                        aria-label={`Team name in Pot ${potNum}`}
                        onChange={(e) => onUpdateTeam(team.id, { name: e.target.value })}
                        className="min-w-0 flex-1 bg-transparent text-sm text-[#F8FAFC] placeholder-[#475569] focus:bg-[#060B18] focus:px-1.5 focus:rounded focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                      />
                      <input
                        type="text"
                        value={team.country}
                        maxLength={4}
                        placeholder="CC"
                        aria-label={`Country code for ${team.name}`}
                        title="Optional country / association code (e.g. ENG, ESP, GER)"
                        onChange={(e) =>
                          onUpdateTeam(team.id, {
                            country: e.target.value.toUpperCase().slice(0, 4),
                          })
                        }
                        className="w-11 shrink-0 bg-transparent text-center font-[var(--font-mono)] text-[11px] uppercase text-[#94A3B8] placeholder-[#334155] focus:bg-[#060B18] focus:text-[#F8FAFC] focus:rounded focus:outline-none focus:ring-1 focus:ring-[#3B82F6]"
                      />
                      <select
                        aria-label={`Move ${team.name} to pot`}
                        value={team.pot}
                        onChange={(e) =>
                          onMoveTeamToPot(team.id, Number(e.target.value) as PotNumber)
                        }
                        className="sr-only focus:not-sr-only rounded bg-[#060B18] text-[10px] text-[#CBD5E1]"
                      >
                        {[1, 2, 3, 4].map((p) => (
                          <option key={p} value={p}>
                            P{p}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onRemoveTeam(team.id)}
                        aria-label={`Remove ${team.name}`}
                        className="shrink-0 rounded p-1 text-[#475569] opacity-60 transition-colors hover:bg-[#1F2937] hover:text-[#F87171] group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Inline Add Row */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleQuickAdd(potNum);
                }}
                className="flex items-center gap-2 border-t border-[#1E2B48] p-3"
              >
                <input
                  type="text"
                  disabled={isPotFull}
                  value={quickNames[potNum]}
                  onChange={(e) =>
                    setQuickNames((prev) => ({ ...prev, [potNum]: e.target.value }))
                  }
                  placeholder={isPotFull ? 'Pot full' : `Add to Pot ${potNum}...`}
                  className="min-w-0 flex-1 rounded-md border border-[#1E2B48] bg-[#060B18] px-2.5 py-1.5 text-xs text-[#F8FAFC] placeholder-[#475569] focus:border-[#3B82F6] focus:outline-none disabled:opacity-50"
                />
                <input
                  type="text"
                  disabled={isPotFull}
                  maxLength={4}
                  value={quickCountries[potNum]}
                  onChange={(e) =>
                    setQuickCountries((prev) => ({
                      ...prev,
                      [potNum]: e.target.value.toUpperCase().slice(0, 4),
                    }))
                  }
                  placeholder="CC"
                  aria-label={`Country code for new Pot ${potNum} team`}
                  className="w-11 shrink-0 rounded-md border border-[#1E2B48] bg-[#060B18] px-1.5 py-1.5 text-center font-[var(--font-mono)] text-xs uppercase text-[#CBD5E1] placeholder-[#475569] focus:border-[#3B82F6] focus:outline-none disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isPotFull || !quickNames[potNum].trim()}
                  aria-label={`Add team to Pot ${potNum}`}
                  className="inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md bg-[#1E2B48] text-[#F8FAFC] transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          );
        })}
      </section>

      {/* Bottom Helpful Guidance Strip */}
      <section className="mt-6 flex flex-col gap-3 rounded-lg border border-[#1E2B48] bg-[#0B1224] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-xs text-[#94A3B8]">
          <strong className="text-[#CBD5E1]">Tip:</strong> Country code (<span className="font-[var(--font-mono)]">CC</span>) is optional. When entered with country protection enabled, teams from the same country avoid playing each other and face at most 2 opponents from any single association.
        </div>
        <button
          type="button"
          disabled={!canRunDraw}
          onClick={onRunDraw}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:bg-[#1E2B48] disabled:text-[#64748B]"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          Generate League Phase Draw
        </button>
      </section>
    </div>
  );
};
