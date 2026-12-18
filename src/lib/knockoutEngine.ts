import {
  DrawResult,
  KnockoutRoundId,
  KnockoutState,
  KnockoutTie,
  LeagueStandingRow,
  MatchScore,
  QualificationZone,
  Team,
} from '../types';

export const ROUND_LABELS: Record<KnockoutRoundId, string> = {
  playoffs: 'Play-offs',
  r16: 'Round of 16',
  qf: 'Quarter-finals',
  sf: 'Semi-finals',
  final: 'Final',
};

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getZoneForRank(rank: number, totalTeams: number): QualificationZone {
  if (totalTeams >= 24) {
    if (rank <= 8) return 'r16';
    if (rank <= 24) return 'playoffs';
    return 'eliminated';
  }
  if (totalTeams >= 16) {
    return rank <= 16 ? 'r16' : 'eliminated';
  }
  // 12-team format: 1-4 bye directly to QF, 5-12 play-offs
  if (rank <= 4) return 'qf';
  if (rank <= 12) return 'playoffs';
  return 'eliminated';
}

export function computeStandings(
  draw: DrawResult,
  scores: Record<string, MatchScore>
): LeagueStandingRow[] {
  const rows = new Map<string, LeagueStandingRow>();

  for (const team of draw.teams) {
    rows.set(team.id, {
      rank: 0,
      team,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      awayGoals: 0,
      points: 0,
      zone: 'eliminated',
    });
  }

  for (const fixture of draw.fixtures) {
    const score = scores[fixture.id];
    if (!score) continue;
    const home = rows.get(fixture.homeId);
    const away = rows.get(fixture.awayId);
    if (!home || !away) continue;

    const hg = Math.max(0, Math.floor(score.home));
    const ag = Math.max(0, Math.floor(score.away));

    home.played += 1;
    away.played += 1;
    home.gf += hg;
    home.ga += ag;
    away.gf += ag;
    away.ga += hg;
    away.awayGoals += ag;

    if (hg > ag) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (hg < ag) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  const list = Array.from(rows.values()).map((r) => ({
    ...r,
    gd: r.gf - r.ga,
  }));

  list.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.gd !== a.gd) return b.gd - a.gd;
    if (b.gf !== a.gf) return b.gf - a.gf;
    if (b.awayGoals !== a.awayGoals) return b.awayGoals - a.awayGoals;
    if (b.won !== a.won) return b.won - a.won;
    if (a.team.pot !== b.team.pot) return a.team.pot - b.team.pot;
    return a.team.name.localeCompare(b.team.name);
  });

  return list.map((row, idx) => ({
    ...row,
    rank: idx + 1,
    zone: getZoneForRank(idx + 1, draw.teams.length),
  }));
}

/**
 * Poisson-like goal sampler biased slightly by pot strength and home advantage.
 */
function sampleGoals(expected: number): number {
  const L = Math.exp(-Math.max(0.25, expected));
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > L && k < 7);
  return Math.max(0, k - 1);
}

function teamStrength(team: Team): number {
  // Subtle pot strength: Pot 1 strongest, Pot 4 slightly lower
  return 1.85 - (team.pot - 1) * 0.24;
}

export function simulateLeagueScores(
  draw: DrawResult,
  existing: Record<string, MatchScore>,
  options: { onlyMissing?: boolean; matchday?: number } = {}
): Record<string, MatchScore> {
  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const next: Record<string, MatchScore> = { ...existing };

  for (const fx of draw.fixtures) {
    if (options.matchday !== undefined && fx.matchday !== options.matchday) {
      continue;
    }
    if (options.onlyMissing && next[fx.id]) continue;

    const home = teamById.get(fx.homeId);
    const away = teamById.get(fx.awayId);
    if (!home || !away) continue;

    const homeExp = teamStrength(home) + 0.32;
    const awayExp = Math.max(0.55, teamStrength(away) - 0.12);
    next[fx.id] = {
      home: sampleGoals(homeExp),
      away: sampleGoals(awayExp),
    };
  }

  return next;
}

export function getTieAggregate(tie: KnockoutTie): {
  scoreA: number;
  scoreB: number;
  complete: boolean;
  isDraw: boolean;
} {
  if (tie.round === 'final') {
    if (!tie.leg1) {
      return { scoreA: 0, scoreB: 0, complete: false, isDraw: false };
    }
    return {
      scoreA: tie.leg1.home,
      scoreB: tie.leg1.away,
      complete: true,
      isDraw: tie.leg1.home === tie.leg1.away,
    };
  }

  if (!tie.leg1 && !tie.leg2) {
    return { scoreA: 0, scoreB: 0, complete: false, isDraw: false };
  }

  // Leg 1: teamA (home) vs teamB (away)
  // Leg 2: teamB (home) vs teamA (away)
  const scoreA = (tie.leg1?.home ?? 0) + (tie.leg2?.away ?? 0);
  const scoreB = (tie.leg1?.away ?? 0) + (tie.leg2?.home ?? 0);
  const complete = Boolean(tie.leg1 && tie.leg2);
  return {
    scoreA,
    scoreB,
    complete,
    isDraw: complete && scoreA === scoreB,
  };
}

export function recalculateBracketProgression(ties: KnockoutTie[]): {
  ties: KnockoutTie[];
  championId: string | null;
} {
  const map = new Map<string, KnockoutTie>(
    ties.map((t) => [t.id, { ...t }])
  );

  // Order rounds chronologically so earlier winners propagate cleanly
  const roundOrder: KnockoutRoundId[] = ['playoffs', 'r16', 'qf', 'sf', 'final'];

  // First clear any slots that are fed by another tie so we recompute from scratch
  for (const t of map.values()) {
    if (t.nextTieId && t.nextSlot) {
      const target = map.get(t.nextTieId);
      if (target) {
        if (t.nextSlot === 'A') target.teamAId = null;
        if (t.nextSlot === 'B') target.teamBId = null;
      }
    }
  }

  let championId: string | null = null;

  for (const round of roundOrder) {
    const roundTies = Array.from(map.values())
      .filter((t) => t.round === round)
      .sort((a, b) => a.order - b.order);

    for (const tie of roundTies) {
      if (!tie.teamAId || !tie.teamBId) {
        tie.winnerId = null;
        continue;
      }
      const agg = getTieAggregate(tie);
      if (!agg.complete) {
        tie.winnerId = null;
      } else if (agg.scoreA > agg.scoreB) {
        tie.winnerId = tie.teamAId;
      } else if (agg.scoreB > agg.scoreA) {
        tie.winnerId = tie.teamBId;
      } else if (
        tie.penWinnerId === tie.teamAId ||
        tie.penWinnerId === tie.teamBId
      ) {
        tie.winnerId = tie.penWinnerId;
      } else {
        tie.winnerId = null;
      }

      if (tie.nextTieId && tie.nextSlot) {
        const target = map.get(tie.nextTieId);
        if (target) {
          const prevId = tie.nextSlot === 'A' ? target.teamAId : target.teamBId;
          if (tie.nextSlot === 'A') {
            target.teamAId = tie.winnerId;
          } else {
            target.teamBId = tie.winnerId;
          }
          // If participant changed, keep downstream consistent by clearing winner if now empty
          if (prevId !== tie.winnerId && !tie.winnerId) {
            target.winnerId = null;
          }
        }
      }

      if (round === 'final') {
        championId = tie.winnerId;
      }
    }
  }

  return {
    ties: Array.from(map.values()),
    championId,
  };
}

/**
 * Splits a seeded pair into [leftSideTeam, rightSideTeam] randomly,
 * reproducing the official UEFA Champions League paired bracket draw.
 */
function drawPair(team1: Team | undefined, team2: Team | undefined): [string | null, string | null] {
  const pair = shuffle([team1?.id ?? null, team2?.id ?? null]);
  return [pair[0], pair[1]];
}

/**
 * Builds the official Champions League post-league knockout bracket with paired seeding draw.
 */
export function createKnockoutBracket(
  draw: DrawResult,
  standings: LeagueStandingRow[],
  source: 'standings' | 'seeded-order'
): KnockoutState {
  const ranked: Team[] =
    source === 'standings'
      ? standings.map((s) => s.team)
      : [...draw.teams].sort((a, b) =>
          a.pot !== b.pot ? a.pot - b.pot : a.seedOrder - b.seedOrder
        );

  const n = ranked.length;
  const ties: KnockoutTie[] = [];

  const finalTie: KnockoutTie = {
    id: 'final-1',
    round: 'final',
    order: 1,
    side: 'center',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner SF 1',
    slotBLabel: 'Winner SF 2',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: null,
    nextSlot: null,
  };

  const sf1: KnockoutTie = {
    id: 'sf-1',
    round: 'sf',
    order: 1,
    side: 'left',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner QF 1',
    slotBLabel: 'Winner QF 2',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'final-1',
    nextSlot: 'A',
  };

  const sf2: KnockoutTie = {
    id: 'sf-2',
    round: 'sf',
    order: 2,
    side: 'right',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner QF 3',
    slotBLabel: 'Winner QF 4',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'final-1',
    nextSlot: 'B',
  };

  const qf1: KnockoutTie = {
    id: 'qf-1',
    round: 'qf',
    order: 1,
    side: 'left',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner R16 1',
    slotBLabel: 'Winner R16 2',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'sf-1',
    nextSlot: 'A',
  };

  const qf2: KnockoutTie = {
    id: 'qf-2',
    round: 'qf',
    order: 2,
    side: 'left',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner R16 3',
    slotBLabel: 'Winner R16 4',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'sf-1',
    nextSlot: 'B',
  };

  const qf3: KnockoutTie = {
    id: 'qf-3',
    round: 'qf',
    order: 3,
    side: 'right',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner R16 5',
    slotBLabel: 'Winner R16 6',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'sf-2',
    nextSlot: 'A',
  };

  const qf4: KnockoutTie = {
    id: 'qf-4',
    round: 'qf',
    order: 4,
    side: 'right',
    teamAId: null,
    teamBId: null,
    slotALabel: 'Winner R16 7',
    slotBLabel: 'Winner R16 8',
    leg1: null,
    leg2: null,
    penWinnerId: null,
    winnerId: null,
    nextTieId: 'sf-2',
    nextSlot: 'B',
  };

  let hasPlayoffs = false;
  let hasR16 = true;

  if (n >= 24) {
    // Full official UEFA Champions League format:
    // Top 8 directly to R16 (seeded, host Leg 2)
    // 9-24 play two-legged Play-offs (9-16 seeded, host Leg 2)
    hasPlayoffs = true;
    hasR16 = true;

    const [s1L, s1R] = drawPair(ranked[0], ranked[1]); // 1st/2nd
    const [s3L, s3R] = drawPair(ranked[2], ranked[3]); // 3rd/4th
    const [s5L, s5R] = drawPair(ranked[4], ranked[5]); // 5th/6th
    const [s7L, s7R] = drawPair(ranked[6], ranked[7]); // 7th/8th

    const [p9L, p9R] = drawPair(ranked[8], ranked[9]); // 9th/10th
    const [p11L, p11R] = drawPair(ranked[10], ranked[11]); // 11th/12th
    const [p13L, p13R] = drawPair(ranked[12], ranked[13]); // 13th/14th
    const [p15L, p15R] = drawPair(ranked[14], ranked[15]); // 15th/16th

    const [u17L, u17R] = drawPair(ranked[16], ranked[17]); // 17th/18th
    const [u19L, u19R] = drawPair(ranked[18], ranked[19]); // 19th/20th
    const [u21L, u21R] = drawPair(ranked[20], ranked[21]); // 21st/22nd
    const [u23L, u23R] = drawPair(ranked[22], ranked[23]); // 23rd/24th

    // Left path (Silver):
    // R16-1: (1/2) vs PO winner (15/16 vs 17/18)
    // R16-2: (7/8) vs PO winner (9/10 vs 23/24)
    // R16-3: (5/6) vs PO winner (11/12 vs 21/22)
    // R16-4: (3/4) vs PO winner (13/14 vs 19/20)
    // Right path (Blue) mirrors cleanly!
    const poSpecs: {
      id: string;
      order: number;
      side: 'left' | 'right';
      teamAId: string | null;
      teamBId: string | null;
      slotA: string;
      slotB: string;
      nextR16: string;
    }[] = [
      { id: 'po-1', order: 1, side: 'left', teamAId: u17L, teamBId: p15L, slotA: '17th/18th', slotB: '15th/16th', nextR16: 'r16-1' },
      { id: 'po-2', order: 2, side: 'left', teamAId: u23L, teamBId: p9L, slotA: '23rd/24th', slotB: '9th/10th', nextR16: 'r16-2' },
      { id: 'po-3', order: 3, side: 'left', teamAId: u21L, teamBId: p11L, slotA: '21st/22nd', slotB: '11th/12th', nextR16: 'r16-3' },
      { id: 'po-4', order: 4, side: 'left', teamAId: u19L, teamBId: p13L, slotA: '19th/20th', slotB: '13th/14th', nextR16: 'r16-4' },
      { id: 'po-5', order: 5, side: 'right', teamAId: u17R, teamBId: p15R, slotA: '17th/18th', slotB: '15th/16th', nextR16: 'r16-5' },
      { id: 'po-6', order: 6, side: 'right', teamAId: u23R, teamBId: p9R, slotA: '23rd/24th', slotB: '9th/10th', nextR16: 'r16-6' },
      { id: 'po-7', order: 7, side: 'right', teamAId: u21R, teamBId: p11R, slotA: '21st/22nd', slotB: '11th/12th', nextR16: 'r16-7' },
      { id: 'po-8', order: 8, side: 'right', teamAId: u19R, teamBId: p13R, slotA: '19th/20th', slotB: '13th/14th', nextR16: 'r16-8' },
    ];

    for (const po of poSpecs) {
      ties.push({
        id: po.id,
        round: 'playoffs',
        order: po.order,
        side: po.side,
        teamAId: po.teamAId,
        teamBId: po.teamBId,
        slotALabel: po.slotA,
        slotBLabel: po.slotB,
        leg1: null,
        leg2: null,
        penWinnerId: null,
        winnerId: null,
        nextTieId: po.nextR16,
        nextSlot: 'A',
      });
    }

    const r16Specs: {
      id: string;
      order: number;
      side: 'left' | 'right';
      seedId: string | null;
      poLabel: string;
      nextQf: string;
      nextSlot: 'A' | 'B';
    }[] = [
      { id: 'r16-1', order: 1, side: 'left', seedId: s1L, poLabel: 'Winner PO 1', nextQf: 'qf-1', nextSlot: 'A' },
      { id: 'r16-2', order: 2, side: 'left', seedId: s7L, poLabel: 'Winner PO 2', nextQf: 'qf-1', nextSlot: 'B' },
      { id: 'r16-3', order: 3, side: 'left', seedId: s5L, poLabel: 'Winner PO 3', nextQf: 'qf-2', nextSlot: 'A' },
      { id: 'r16-4', order: 4, side: 'left', seedId: s3L, poLabel: 'Winner PO 4', nextQf: 'qf-2', nextSlot: 'B' },
      { id: 'r16-5', order: 5, side: 'right', seedId: s1R, poLabel: 'Winner PO 5', nextQf: 'qf-3', nextSlot: 'A' },
      { id: 'r16-6', order: 6, side: 'right', seedId: s7R, poLabel: 'Winner PO 6', nextQf: 'qf-3', nextSlot: 'B' },
      { id: 'r16-7', order: 7, side: 'right', seedId: s5R, poLabel: 'Winner PO 7', nextQf: 'qf-4', nextSlot: 'A' },
      { id: 'r16-8', order: 8, side: 'right', seedId: s3R, poLabel: 'Winner PO 8', nextQf: 'qf-4', nextSlot: 'B' },
    ];

    for (const r of r16Specs) {
      ties.push({
        id: r.id,
        round: 'r16',
        order: r.order,
        side: r.side,
        teamAId: null,
        teamBId: r.seedId,
        slotALabel: r.poLabel,
        slotBLabel: 'Top 8 seed',
        leg1: null,
        leg2: null,
        penWinnerId: null,
        winnerId: null,
        nextTieId: r.nextQf,
        nextSlot: r.nextSlot,
      });
    }
  } else if (n >= 16) {
    // 16-team format: All 16 advance to paired Round of 16 -> QF -> SF -> Final
    hasPlayoffs = false;
    hasR16 = true;

    const [s1L, s1R] = drawPair(ranked[0], ranked[1]);
    const [s3L, s3R] = drawPair(ranked[2], ranked[3]);
    const [s5L, s5R] = drawPair(ranked[4], ranked[5]);
    const [s7L, s7R] = drawPair(ranked[6], ranked[7]);

    const [u9L, u9R] = drawPair(ranked[8], ranked[9]);
    const [u11L, u11R] = drawPair(ranked[10], ranked[11]);
    const [u13L, u13R] = drawPair(ranked[12], ranked[13]);
    const [u15L, u15R] = drawPair(ranked[14], ranked[15]);

    const r16Specs = [
      { id: 'r16-1', order: 1, side: 'left' as const, a: u15L, b: s1L, nextQf: 'qf-1', nextSlot: 'A' as const },
      { id: 'r16-2', order: 2, side: 'left' as const, a: u9L, b: s7L, nextQf: 'qf-1', nextSlot: 'B' as const },
      { id: 'r16-3', order: 3, side: 'left' as const, a: u11L, b: s5L, nextQf: 'qf-2', nextSlot: 'A' as const },
      { id: 'r16-4', order: 4, side: 'left' as const, a: u13L, b: s3L, nextQf: 'qf-2', nextSlot: 'B' as const },
      { id: 'r16-5', order: 5, side: 'right' as const, a: u15R, b: s1R, nextQf: 'qf-3', nextSlot: 'A' as const },
      { id: 'r16-6', order: 6, side: 'right' as const, a: u9R, b: s7R, nextQf: 'qf-3', nextSlot: 'B' as const },
      { id: 'r16-7', order: 7, side: 'right' as const, a: u11R, b: s5R, nextQf: 'qf-4', nextSlot: 'A' as const },
      { id: 'r16-8', order: 8, side: 'right' as const, a: u13R, b: s3R, nextQf: 'qf-4', nextSlot: 'B' as const },
    ];

    for (const r of r16Specs) {
      ties.push({
        id: r.id,
        round: 'r16',
        order: r.order,
        side: r.side,
        teamAId: r.a,
        teamBId: r.b,
        slotALabel: 'Unseeded',
        slotBLabel: 'Seeded',
        leg1: null,
        leg2: null,
        penWinnerId: null,
        winnerId: null,
        nextTieId: r.nextQf,
        nextSlot: r.nextSlot,
      });
    }
  } else {
    // 12-team format: 1-4 bye directly to QF, 5-12 play Play-offs
    hasPlayoffs = true;
    hasR16 = false;

    const [s1L, s1R] = drawPair(ranked[0], ranked[1]); // 1st/2nd
    const [s3L, s3R] = drawPair(ranked[2], ranked[3]); // 3rd/4th
    const [p5L, p5R] = drawPair(ranked[4], ranked[5]); // 5th/6th
    const [p7L, p7R] = drawPair(ranked[6], ranked[7]); // 7th/8th
    const [u9L, u9R] = drawPair(ranked[8], ranked[9]); // 9th/10th
    const [u11L, u11R] = drawPair(ranked[10], ranked[11]); // 11th/12th

    ties.push(
      { id: 'po-1', round: 'playoffs', order: 1, side: 'left', teamAId: u11L, teamBId: p5L, slotALabel: '11th/12th', slotBLabel: '5th/6th', leg1: null, leg2: null, penWinnerId: null, winnerId: null, nextTieId: 'qf-1', nextSlot: 'A' },
      { id: 'po-2', round: 'playoffs', order: 2, side: 'left', teamAId: u9L, teamBId: p7L, slotALabel: '9th/10th', slotBLabel: '7th/8th', leg1: null, leg2: null, penWinnerId: null, winnerId: null, nextTieId: 'qf-2', nextSlot: 'A' },
      { id: 'po-3', round: 'playoffs', order: 3, side: 'right', teamAId: u11R, teamBId: p5R, slotALabel: '11th/12th', slotBLabel: '5th/6th', leg1: null, leg2: null, penWinnerId: null, winnerId: null, nextTieId: 'qf-3', nextSlot: 'A' },
      { id: 'po-4', round: 'playoffs', order: 4, side: 'right', teamAId: u9R, teamBId: p7R, slotALabel: '9th/10th', slotBLabel: '7th/8th', leg1: null, leg2: null, penWinnerId: null, winnerId: null, nextTieId: 'qf-4', nextSlot: 'A' }
    );

    qf1.teamBId = s1L;
    qf1.slotALabel = 'Winner PO 1';
    qf1.slotBLabel = 'Top 4 seed';

    qf2.teamBId = s3L;
    qf2.slotALabel = 'Winner PO 2';
    qf2.slotBLabel = 'Top 4 seed';

    qf3.teamBId = s1R;
    qf3.slotALabel = 'Winner PO 3';
    qf3.slotBLabel = 'Top 4 seed';

    qf4.teamBId = s3R;
    qf4.slotALabel = 'Winner PO 4';
    qf4.slotBLabel = 'Top 4 seed';
  }

  ties.push(qf1, qf2, qf3, qf4, sf1, sf2, finalTie);

  return {
    createdAt: new Date().toISOString(),
    source,
    hasPlayoffs,
    hasR16,
    ties,
    championId: null,
  };
}

export function simulateKnockoutRound(
  draw: DrawResult,
  knockout: KnockoutState,
  round: KnockoutRoundId
): KnockoutState {
  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const updated = knockout.ties.map((tie) => {
    if (tie.round !== round || !tie.teamAId || !tie.teamBId) return tie;

    const teamA = teamById.get(tie.teamAId);
    const teamB = teamById.get(tie.teamBId);
    const sA = teamA ? teamStrength(teamA) : 1.4;
    const sB = teamB ? teamStrength(teamB) : 1.4;

    if (round === 'final') {
      const leg1: MatchScore = {
        home: sampleGoals(sA),
        away: sampleGoals(sB),
      };
      const penWinnerId =
        leg1.home === leg1.away
          ? Math.random() < 0.5
            ? tie.teamAId
            : tie.teamBId
          : null;
      return { ...tie, leg1, leg2: null, penWinnerId };
    }

    const leg1: MatchScore = {
      home: sampleGoals(sA + 0.28),
      away: sampleGoals(Math.max(0.55, sB - 0.1)),
    };
    const leg2: MatchScore = {
      home: sampleGoals(sB + 0.28),
      away: sampleGoals(Math.max(0.55, sA - 0.1)),
    };
    const aggA = leg1.home + leg2.away;
    const aggB = leg1.away + leg2.home;
    const penWinnerId =
      aggA === aggB
        ? Math.random() < 0.5
          ? tie.teamAId
          : tie.teamBId
        : null;

    return { ...tie, leg1, leg2, penWinnerId };
  });

  const { ties, championId } = recalculateBracketProgression(updated);
  return { ...knockout, ties, championId };
}

export function simulateAllKnockout(
  draw: DrawResult,
  knockout: KnockoutState
): KnockoutState {
  const rounds: KnockoutRoundId[] = ['playoffs', 'r16', 'qf', 'sf', 'final'];
  let current = knockout;
  for (const r of rounds) {
    if (!current.ties.some((t) => t.round === r)) continue;
    current = simulateKnockoutRound(draw, current, r);
  }
  return current;
}

export function exportKnockoutToText(
  draw: DrawResult,
  knockout: KnockoutState
): string {
  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const nameOf = (id: string | null, fallback: string) =>
    id ? teamById.get(id)?.name ?? fallback : fallback;

  const lines: string[] = [
    `${draw.tournamentName} — Knockout Phase`,
    '',
  ];

  const rounds: KnockoutRoundId[] = ['playoffs', 'r16', 'qf', 'sf', 'final'];
  for (const r of rounds) {
    const rTies = knockout.ties
      .filter((t) => t.round === r)
      .sort((a, b) => a.order - b.order);
    if (rTies.length === 0) continue;
    lines.push(`=== ${ROUND_LABELS[r].toUpperCase()} ===`);
    for (const tie of rTies) {
      const a = nameOf(tie.teamAId, tie.slotALabel);
      const b = nameOf(tie.teamBId, tie.slotBLabel);
      const agg = getTieAggregate(tie);
      if (r === 'final') {
        const score = tie.leg1 ? `${tie.leg1.home} - ${tie.leg1.away}` : 'vs';
        const pen = agg.isDraw && tie.winnerId ? ` (${nameOf(tie.winnerId, '')} pen.)` : '';
        lines.push(`${a} ${score} ${b}${pen}`);
      } else {
        const score = tie.leg1 || tie.leg2 ? `${agg.scoreA} - ${agg.scoreB} agg` : 'vs';
        const legStr =
          tie.leg1 || tie.leg2
            ? ` [${tie.leg1 ? `${tie.leg1.home}-${tie.leg1.away}` : '–'} / ${tie.leg2 ? `${tie.leg2.away}-${tie.leg2.home}` : '–'}]`
            : '';
        const pen = agg.isDraw && tie.winnerId ? ` (${nameOf(tie.winnerId, '')} pen.)` : '';
        lines.push(`${a} ${score} ${b}${legStr}${pen}`);
      }
    }
    lines.push('');
  }

  if (knockout.championId) {
    lines.push(`Champion: ${nameOf(knockout.championId, '')}`);
  }

  return lines.join('\n');
}
