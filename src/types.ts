export type PotNumber = 1 | 2 | 3 | 4;

export type DrawFormatId = 'ucl-36' | 'league-24' | 'league-16-8' | 'league-16-4' | 'league-12-8';

export type OpponentsPerPot = 1 | 2;

export interface FormatPreset {
  id: DrawFormatId;
  label: string;
  shortLabel: string;
  totalTeams: number;
  potSize: number;
  opponentsPerPot: OpponentsPerPot;
  matchesPerTeam: number;
  description: string;
}

export interface Team {
  id: string;
  name: string;
  country: string;
  pot: PotNumber;
  seedOrder: number;
}

export interface MatchFixture {
  id: string;
  homeId: string;
  awayId: string;
  matchday: number; // 1-indexed
}

export interface MatchScore {
  home: number;
  away: number;
}

export interface TeamOpponentEntry {
  opponentId: string;
  opponentPot: PotNumber;
  venue: 'H' | 'A';
  matchday: number;
}

export interface ConstraintIssue {
  type: 'same-country' | 'max-two-country';
  teamId: string;
  message: string;
}

export interface DrawValidation {
  validFormat: boolean;
  sameCountryConflicts: number;
  maxTwoCountryViolations: number;
  duplicateMatches: number;
  homeAwayBalanced: boolean;
  potBalanceOk: boolean;
  matchdaysComplete: boolean;
  maxConsecutiveVenue: number;
  issues: ConstraintIssue[];
}

export interface DrawResult {
  id: string;
  createdAt: string;
  formatId: DrawFormatId;
  tournamentName: string;
  countryProtection: boolean;
  teams: Team[];
  fixtures: MatchFixture[];
  /** Team ID -> ordered list of opponents (sorted by pot, then venue H before A) */
  scheduleByTeam: Record<string, TeamOpponentEntry[]>;
  /** Exact order teams are revealed during the live draw ceremony */
  revealOrder: string[];
  validation: DrawValidation;
}

export type QualificationZone = 'r16' | 'qf' | 'playoffs' | 'eliminated';

export interface LeagueStandingRow {
  rank: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  awayGoals: number;
  points: number;
  zone: QualificationZone;
}

export type KnockoutRoundId = 'playoffs' | 'r16' | 'qf' | 'sf' | 'final';

export interface KnockoutTie {
  id: string;
  round: KnockoutRoundId;
  order: number;
  side: 'left' | 'right' | 'center';
  /** In two-legged ties, teamA is typically the unseeded/leg-1 host; teamB is the seeded/leg-2 host */
  teamAId: string | null;
  teamBId: string | null;
  /** Human label shown when a team slot is still awaiting a winner */
  slotALabel: string;
  slotBLabel: string;
  /** Leg 1: teamA (home) vs teamB (away). For Final (single leg): teamA vs teamB */
  leg1: MatchScore | null;
  /** Leg 2: teamB (home) vs teamA (away). Null/unused for Final */
  leg2: MatchScore | null;
  /** Winner chosen via penalties when aggregate is level */
  penWinnerId: string | null;
  /** Computed winning team ID (if tie complete) */
  winnerId: string | null;
  /** Next tie ID where winner advances */
  nextTieId: string | null;
  nextSlot: 'A' | 'B' | null;
}

export interface KnockoutState {
  createdAt: string;
  source: 'standings' | 'seeded-order';
  hasPlayoffs: boolean;
  hasR16: boolean;
  ties: KnockoutTie[];
  championId: string | null;
}

export type AppView = 'setup' | 'draw' | 'matrix' | 'matchdays' | 'knockout';

export const FORMAT_PRESETS: FormatPreset[] = [
  {
    id: 'ucl-36',
    label: '36 Teams · Official',
    shortLabel: '36 Teams',
    totalTeams: 36,
    potSize: 9,
    opponentsPerPot: 2,
    matchesPerTeam: 8,
    description: '4 pots of 9 · 8 matches (1 home & 1 away vs each pot)',
  },
  {
    id: 'league-24',
    label: '24 Teams · 8 Matches',
    shortLabel: '24 Teams',
    totalTeams: 24,
    potSize: 6,
    opponentsPerPot: 2,
    matchesPerTeam: 8,
    description: '4 pots of 6 · 8 matches (1 home & 1 away vs each pot)',
  },
  {
    id: 'league-16-8',
    label: '16 Teams · 8 Matches',
    shortLabel: '16 (8M)',
    totalTeams: 16,
    potSize: 4,
    opponentsPerPot: 2,
    matchesPerTeam: 8,
    description: '4 pots of 4 · 8 matches (1 home & 1 away vs each pot)',
  },
  {
    id: 'league-16-4',
    label: '16 Teams · 4 Matches',
    shortLabel: '16 (4M)',
    totalTeams: 16,
    potSize: 4,
    opponentsPerPot: 1,
    matchesPerTeam: 4,
    description: '4 pots of 4 · 4 matches (1 opponent per pot, 2H & 2A)',
  },
  {
    id: 'league-12-8',
    label: '12 Teams · 8 Matches',
    shortLabel: '12 Teams',
    totalTeams: 12,
    potSize: 3,
    opponentsPerPot: 2,
    matchesPerTeam: 8,
    description: '4 pots of 3 · 8 matches (1 home & 1 away vs each pot)',
  },
];

export function getFormatPreset(id: DrawFormatId): FormatPreset {
  return FORMAT_PRESETS.find((f) => f.id === id) ?? FORMAT_PRESETS[0];
}
