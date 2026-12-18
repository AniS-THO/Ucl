import {
  ConstraintIssue,
  DrawResult,
  DrawValidation,
  FormatPreset,
  MatchFixture,
  PotNumber,
  Team,
  TeamOpponentEntry,
} from '../types';

interface DirectedEdge {
  home: number; // team index in flat array
  away: number; // team index in flat array
  kind: 'intra' | 'inter';
  potA: number; // 0..3
  potB: number; // 0..3 (potA <= potB)
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function randomPermutation(n: number): number[] {
  return shuffle(Array.from({ length: n }, (_, i) => i));
}

function randomDerangementRelativeTo(target: number[]): number[] {
  const n = target.length;
  for (let attempt = 0; attempt < 200; attempt++) {
    const p = randomPermutation(n);
    let ok = true;
    for (let i = 0; i < n; i++) {
      if (p[i] === target[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return p;
  }
  // Guaranteed construction: cyclic shift by 1..n-1
  const shift = 1 + Math.floor(Math.random() * Math.max(1, n - 1));
  return target.map((_, i) => target[(i + shift) % n]);
}

function pairKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/**
 * Generates a guaranteed valid simple directed graph where:
 * - For `opponentsPerPot === 2`: EVERY team has exact 1 Home and 1 Away against EVERY pot (including its own).
 * - For `opponentsPerPot === 1`: EVERY team plays 1 opponent from each pot, with exact 2 Home and 2 Away total.
 */
function buildInitialEdges(
  potIndices: number[][],
  opponentsPerPot: 1 | 2
): DirectedEdge[] {
  const edges: DirectedEdge[] = [];
  const potSize = potIndices[0].length;

  if (opponentsPerPot === 2) {
    // 1. Intra-pot: random directed Hamiltonian cycle => outdeg=1, indeg=1 inside own pot (no self-loop, no duplicate for P >= 3)
    for (let p = 0; p < 4; p++) {
      const order = shuffle(potIndices[p]);
      for (let i = 0; i < order.length; i++) {
        edges.push({
          home: order[i],
          away: order[(i + 1) % order.length],
          kind: 'intra',
          potA: p,
          potB: p,
        });
      }
    }

    // 2. Inter-pot: for every pair (pa < pb), pick perm pi1 (pa hosts pb) and derangement pi2 (pb hosts pa)
    for (let pa = 0; pa < 4; pa++) {
      for (let pb = pa + 1; pb < 4; pb++) {
        const listA = potIndices[pa];
        const listB = potIndices[pb];
        const pi1 = randomPermutation(potSize);
        const pi2 = randomDerangementRelativeTo(pi1);
        for (let i = 0; i < potSize; i++) {
          edges.push({
            home: listA[i],
            away: listB[pi1[i]],
            kind: 'inter',
            potA: pa,
            potB: pb,
          });
          edges.push({
            home: listB[pi2[i]],
            away: listA[i],
            kind: 'inter',
            potA: pa,
            potB: pb,
          });
        }
      }
    }
  } else {
    // opponentsPerPot === 1 (requires even potSize >= 2)
    // Intra-pot: perfect matching
    for (let p = 0; p < 4; p++) {
      const order = shuffle(potIndices[p]);
      for (let i = 0; i < order.length; i += 2) {
        edges.push({
          home: order[i],
          away: order[i + 1],
          kind: 'intra',
          potA: p,
          potB: p,
        });
      }
    }

    // Inter-pot: one random bijection per pair of pots (pa < pb), orienting half each way
    const potPairs: [number, number][] = [
      [0, 1],
      [2, 3],
      [0, 2],
      [1, 3],
      [0, 3],
      [1, 2],
    ];
    for (const [pa, pb] of potPairs) {
      const listA = potIndices[pa];
      const permB = shuffle(potIndices[pb]);
      for (let i = 0; i < potSize; i++) {
        const aHosts = i % 2 === 0;
        edges.push({
          home: aHosts ? listA[i] : permB[i],
          away: aHosts ? permB[i] : listA[i],
          kind: 'inter',
          potA: pa,
          potB: pb,
        });
      }
    }

    // Re-orient edges so every single team ends up with exact 2 Home and 2 Away
    balanceHomeAwayOrientations(edges, potIndices.flat().length, 2);
  }

  return edges;
}

/**
 * Flips edge directions (preserving matchups) so every team has `targetHome` home matches.
 */
function balanceHomeAwayOrientations(
  edges: DirectedEdge[],
  teamCount: number,
  targetHome: number
): void {
  const homeCount = new Array(teamCount).fill(0);
  for (const e of edges) homeCount[e.home]++;

  const score = () =>
    homeCount.reduce((sum, h) => sum + Math.abs(h - targetHome), 0);

  let current = score();
  for (let iter = 0; iter < 500 && current > 0; iter++) {
    let improved = false;
    // Direct greedy flip
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (homeCount[e.home] > targetHome && homeCount[e.away] < targetHome) {
        homeCount[e.home]--;
        homeCount[e.away]++;
        [e.home, e.away] = [e.away, e.home];
        current = score();
        improved = true;
        if (current === 0) return;
      }
    }
    if (!improved) {
      // Allow lateral or random flip along a surplus->deficit path
      const surplus = homeCount.findIndex((h) => h > targetHome);
      if (surplus === -1) break;
      const candidates = edges
        .map((e, idx) => ({ e, idx }))
        .filter(({ e }) => e.home === surplus);
      if (candidates.length === 0) break;
      const pick = candidates[Math.floor(Math.random() * candidates.length)].e;
      homeCount[pick.home]--;
      homeCount[pick.away]++;
      [pick.home, pick.away] = [pick.away, pick.home];
      current = score();
    }
  }
}

function normalizeCountry(c: string): string {
  return c.trim().toUpperCase();
}

interface CountryCost {
  sameCountry: number;
  maxTwo: number;
  total: number;
}

function computeCountryCost(edges: DirectedEdge[], countries: string[]): CountryCost {
  const n = countries.length;
  const oppCountryCounts: Map<string, number>[] = Array.from(
    { length: n },
    () => new Map()
  );

  let sameCountry = 0;

  for (const e of edges) {
    const cu = countries[e.home];
    const cv = countries[e.away];
    if (cu && cv && cu === cv) {
      sameCountry++;
    }
    if (cv) {
      oppCountryCounts[e.home].set(cv, (oppCountryCounts[e.home].get(cv) ?? 0) + 1);
    }
    if (cu) {
      oppCountryCounts[e.away].set(cu, (oppCountryCounts[e.away].get(cu) ?? 0) + 1);
    }
  }

  let maxTwo = 0;
  for (let i = 0; i < n; i++) {
    for (const count of oppCountryCounts[i].values()) {
      if (count > 2) {
        maxTwo += count - 2;
      }
    }
  }

  return {
    sameCountry,
    maxTwo,
    total: sameCountry * 100 + maxTwo * 25,
  };
}

/**
 * Optimizes country protection constraints using valid degree- & pot-preserving edge swaps.
 */
function optimizeCountryConstraints(
  edges: DirectedEdge[],
  teams: Team[],
  opponentsPerPot: 1 | 2
): DirectedEdge[] {
  const countries = teams.map((t) => normalizeCountry(t.country));
  const hasCountries = countries.some((c) => c.length > 0);
  if (!hasCountries) return edges;

  const working = edges.map((e) => ({ ...e }));
  const usedPairs = new Set<string>(working.map((e) => pairKey(e.home, e.away)));

  // Group edge indices by (potA, potB, direction) so swaps strictly preserve home/away per pot!
  const buckets = new Map<string, number[]>();
  working.forEach((e, idx) => {
    const dir =
      e.kind === 'intra'
        ? `intra-${e.potA}`
        : opponentsPerPot === 2
          ? `inter-${teams[e.home].pot - 1}->${teams[e.away].pot - 1}`
          : `inter-${e.potA}-${e.potB}`;
    if (!buckets.has(dir)) buckets.set(dir, []);
    buckets.get(dir)!.push(idx);
  });

  const bucketList = Array.from(buckets.values()).filter((b) => b.length >= 2);
  let currentCost = computeCountryCost(working, countries);
  if (currentCost.total === 0) return working;

  let bestEdges = working.map((e) => ({ ...e }));
  let bestCost = currentCost;

  const maxIterations = 8000;
  for (let iter = 0; iter < maxIterations && bestCost.total > 0; iter++) {
    const bucket = bucketList[Math.floor(Math.random() * bucketList.length)];
    const bi = Math.floor(Math.random() * bucket.length);
    let bj = Math.floor(Math.random() * (bucket.length - 1));
    if (bj >= bi) bj++;

    const idx1 = bucket[bi];
    const idx2 = bucket[bj];
    const e1 = working[idx1];
    const e2 = working[idx2];

    const u = e1.home;
    const v = e1.away;
    const x = e2.home;
    const y = e2.away;

    if (u === y || x === v || u === x || v === y) continue;

    // For 1_per_pot inter-pot, keep pot orientation compatible
    const newHome1 = u;
    const newAway1 = y;
    const newHome2 = x;
    const newAway2 = v;

    if (opponentsPerPot === 1 && e1.kind === 'inter') {
      const pU = teams[u].pot;
      const pV = teams[v].pot;
      const pX = teams[x].pot;
      const pY = teams[y].pot;
      if (pU !== pX || pV !== pY) {
        // Flip e2 interpretation in thought: only swap same pot->pot direction
        continue;
      }
    }

    const oldK1 = pairKey(u, v);
    const oldK2 = pairKey(x, y);
    const newK1 = pairKey(newHome1, newAway1);
    const newK2 = pairKey(newHome2, newAway2);

    if (newK1 === newK2) continue;
    if (newK1 !== oldK1 && newK1 !== oldK2 && usedPairs.has(newK1)) continue;
    if (newK2 !== oldK1 && newK2 !== oldK2 && usedPairs.has(newK2)) continue;

    // Temporarily apply
    e1.home = newHome1;
    e1.away = newAway1;
    e2.home = newHome2;
    e2.away = newAway2;

    const nextCost = computeCountryCost(working, countries);
    const delta = nextCost.total - currentCost.total;
    const temp = Math.max(0.5, 40 * (1 - iter / maxIterations));

    if (delta <= 0 || Math.random() < Math.exp(-delta / temp)) {
      // Accept
      usedPairs.delete(oldK1);
      usedPairs.delete(oldK2);
      usedPairs.add(newK1);
      usedPairs.add(newK2);
      currentCost = nextCost;
      if (nextCost.total < bestCost.total) {
        bestCost = nextCost;
        bestEdges = working.map((e) => ({ ...e }));
      }
    } else {
      // Revert
      e1.home = u;
      e1.away = v;
      e2.home = x;
      e2.away = y;
    }
  }

  return bestEdges;
}

/**
 * Edge-colors a regular graph of degree `numMatchdays` into `numMatchdays` perfect matchings
 * so every team plays exactly once on every matchday.
 * Uses randomized greedy + augmenting Kempe-chain swap.
 */
function assignMatchdays(
  edges: DirectedEdge[],
  teamCount: number,
  numMatchdays: number
): number[] {
  const tryColor = (order: number[]): number[] | null => {
    const colorOf = new Array<number>(edges.length).fill(-1);
    const adj: number[][] = Array.from({ length: teamCount }, () =>
      new Array<number>(numMatchdays).fill(-1)
    );
    const queue = [...order];
    let steps = 0;
    const maxSteps = edges.length * 140;

    while (queue.length > 0 && steps < maxSteps) {
      steps++;
      const eIdx = queue.shift()!;
      const { home: u, away: v } = edges[eIdx];

      // 1. Common free color (fastest path)
      const freeColors: number[] = [];
      for (let c = 0; c < numMatchdays; c++) {
        if (adj[u][c] === -1 && adj[v][c] === -1) freeColors.push(c);
      }
      if (freeColors.length > 0) {
        const c = freeColors[Math.floor(Math.random() * freeColors.length)];
        colorOf[eIdx] = c;
        adj[u][c] = eIdx;
        adj[v][c] = eIdx;
        continue;
      }

      // 2. Kempe-chain swap
      const freeU: number[] = [];
      const freeV: number[] = [];
      for (let c = 0; c < numMatchdays; c++) {
        if (adj[u][c] === -1) freeU.push(c);
        if (adj[v][c] === -1) freeV.push(c);
      }

      let placed = false;
      for (const cA of shuffle(freeU)) {
        for (const cB of shuffle(freeV)) {
          if (cA === cB) continue;
          const pathEdges: { idx: number; oldC: number; newC: number }[] = [];
          let curr = u;
          let wantColor = cB;
          const visited = new Set<number>();
          let hitV = false;

          while (true) {
            const nextEdgeIdx = adj[curr][wantColor];
            if (nextEdgeIdx === -1) break;
            if (visited.has(nextEdgeIdx)) {
              hitV = true;
              break;
            }
            visited.add(nextEdgeIdx);
            const ne = edges[nextEdgeIdx];
            const nextNode = ne.home === curr ? ne.away : ne.home;
            pathEdges.push({
              idx: nextEdgeIdx,
              oldC: wantColor,
              newC: wantColor === cB ? cA : cB,
            });
            curr = nextNode;
            if (curr === v) {
              hitV = true;
              break;
            }
            wantColor = wantColor === cB ? cA : cB;
          }

          if (!hitV) {
            for (const step of pathEdges) {
              const ne = edges[step.idx];
              adj[ne.home][step.oldC] = -1;
              adj[ne.away][step.oldC] = -1;
            }
            for (const step of pathEdges) {
              const ne = edges[step.idx];
              colorOf[step.idx] = step.newC;
              adj[ne.home][step.newC] = step.idx;
              adj[ne.away][step.newC] = step.idx;
            }
            colorOf[eIdx] = cB;
            adj[u][cB] = eIdx;
            adj[v][cB] = eIdx;
            placed = true;
            break;
          }
        }
        if (placed) break;
      }

      if (placed) continue;

      // 3. Eviction swap: place eIdx in a color free at u (evicting the single conflicting edge at v),
      //    or vice versa, and push the evicted edge back to the front/back of the queue.
      const swapAtU = Math.random() < 0.5;
      const freePool = swapAtU ? freeU : freeV;
      const victimNode = swapAtU ? v : u;
      if (freePool.length > 0) {
        const chosenC = freePool[Math.floor(Math.random() * freePool.length)];
        const evictedIdx = adj[victimNode][chosenC];
        if (evictedIdx !== -1) {
          const ev = edges[evictedIdx];
          adj[ev.home][chosenC] = -1;
          adj[ev.away][chosenC] = -1;
          colorOf[evictedIdx] = -1;
          colorOf[eIdx] = chosenC;
          adj[u][chosenC] = eIdx;
          adj[v][chosenC] = eIdx;
          queue.push(evictedIdx);
          continue;
        }
      }

      // 4. Random fallback: couldn't place
      return null;
    }

    if (queue.length > 0 || colorOf.some((c) => c === -1)) return null;
    return colorOf;
  };

  for (let restart = 0; restart < 30; restart++) {
    const order = shuffle(Array.from({ length: edges.length }, (_, i) => i));
    const colored = tryColor(order);
    if (colored) {
      return optimizeMatchdayOrder(edges, colored, teamCount, numMatchdays);
    }
  }

  // Fallback greedy assignment (should never trigger on valid regular graphs)
  const colorOf = new Array<number>(edges.length).fill(-1);
  const used: Set<number>[] = Array.from({ length: numMatchdays }, () => new Set());
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i];
    let assigned = -1;
    for (let c = 0; c < numMatchdays; c++) {
      if (!used[c].has(e.home) && !used[c].has(e.away)) {
        assigned = c;
        break;
      }
    }
    if (assigned === -1) assigned = i % numMatchdays;
    colorOf[i] = assigned;
    used[assigned].add(e.home);
    used[assigned].add(e.away);
  }
  return colorOf;
}

/**
 * Reorders matchday columns to minimize consecutive 3x/4x Home or Away streaks (like UEFA scheduling).
 */
function optimizeMatchdayOrder(
  edges: DirectedEdge[],
  colorOf: number[],
  teamCount: number,
  numMatchdays: number
): number[] {
  const venueMatrix: ('H' | 'A')[][] = Array.from({ length: teamCount }, () =>
    new Array<'H' | 'A'>(numMatchdays).fill('H')
  );
  edges.forEach((e, idx) => {
    const c = colorOf[idx];
    if (c >= 0 && c < numMatchdays) {
      venueMatrix[e.home][c] = 'H';
      venueMatrix[e.away][c] = 'A';
    }
  });

  const streakPenalty = (perm: number[]) => {
    let pen = 0;
    for (let t = 0; t < teamCount; t++) {
      let run = 1;
      for (let m = 1; m < numMatchdays; m++) {
        if (venueMatrix[t][perm[m]] === venueMatrix[t][perm[m - 1]]) {
          run++;
          if (run === 3) pen += 10;
          if (run >= 4) pen += 200;
        } else {
          run = 1;
        }
      }
      if (numMatchdays >= 2 && venueMatrix[t][perm[0]] === venueMatrix[t][perm[1]]) {
        pen += 0.25;
      }
      if (
        numMatchdays >= 2 &&
        venueMatrix[t][perm[numMatchdays - 1]] === venueMatrix[t][perm[numMatchdays - 2]]
      ) {
        pen += 0.25;
      }
    }
    return pen;
  };

  let bestPerm = Array.from({ length: numMatchdays }, (_, i) => i);
  let bestScore = streakPenalty(bestPerm);

  for (let attempt = 0; attempt < 220 && bestScore > 0; attempt++) {
    const cand = shuffle(bestPerm);
    let score = streakPenalty(cand);
    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < numMatchdays; i++) {
        for (let j = i + 1; j < numMatchdays; j++) {
          [cand[i], cand[j]] = [cand[j], cand[i]];
          const next = streakPenalty(cand);
          if (next < score - 1e-6) {
            score = next;
            improved = true;
          } else {
            [cand[i], cand[j]] = [cand[j], cand[i]];
          }
        }
      }
    }
    if (score < bestScore) {
      bestScore = score;
      bestPerm = cand;
    }
  }

  const inverse = new Array<number>(numMatchdays);
  bestPerm.forEach((oldColor, newDay) => {
    inverse[oldColor] = newDay;
  });

  return colorOf.map((c) => inverse[c]);
}

function validateDraw(
  teams: Team[],
  fixtures: MatchFixture[],
  preset: FormatPreset,
  countryProtection: boolean
): DrawValidation {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const homeCounts = new Map<string, number>();
  const awayCounts = new Map<string, number>();
  const potCounts = new Map<string, Map<PotNumber, { h: number; a: number }>>();
  const seenPairs = new Set<string>();
  const issues: ConstraintIssue[] = [];

  for (const t of teams) {
    homeCounts.set(t.id, 0);
    awayCounts.set(t.id, 0);
    potCounts.set(
      t.id,
      new Map<PotNumber, { h: number; a: number }>([
        [1, { h: 0, a: 0 }],
        [2, { h: 0, a: 0 }],
        [3, { h: 0, a: 0 }],
        [4, { h: 0, a: 0 }],
      ])
    );
  }

  let duplicateMatches = 0;
  let sameCountryConflicts = 0;
  const oppCountries = new Map<string, Map<string, number>>();
  teams.forEach((t) => oppCountries.set(t.id, new Map()));

  const matchdayTeams = new Map<number, Set<string>>();
  for (let m = 1; m <= preset.matchesPerTeam; m++) {
    matchdayTeams.set(m, new Set());
  }

  for (const f of fixtures) {
    const k = f.homeId < f.awayId ? `${f.homeId}__${f.awayId}` : `${f.awayId}__${f.homeId}`;
    if (seenPairs.has(k)) duplicateMatches++;
    seenPairs.add(k);

    const h = teamById.get(f.homeId)!;
    const a = teamById.get(f.awayId)!;
    homeCounts.set(h.id, (homeCounts.get(h.id) ?? 0) + 1);
    awayCounts.set(a.id, (awayCounts.get(a.id) ?? 0) + 1);

    potCounts.get(h.id)!.get(a.pot)!.h++;
    potCounts.get(a.id)!.get(h.pot)!.a++;

    matchdayTeams.get(f.matchday)?.add(h.id);
    matchdayTeams.get(f.matchday)?.add(a.id);

    const hc = normalizeCountry(h.country);
    const ac = normalizeCountry(a.country);
    if (countryProtection && hc && ac) {
      if (hc === ac) {
        sameCountryConflicts++;
        issues.push({
          type: 'same-country',
          teamId: h.id,
          message: `${h.name} and ${a.name} share association ${hc}`,
        });
      }
      oppCountries.get(h.id)!.set(ac, (oppCountries.get(h.id)!.get(ac) ?? 0) + 1);
      oppCountries.get(a.id)!.set(hc, (oppCountries.get(a.id)!.get(hc) ?? 0) + 1);
    }
  }

  let maxTwoCountryViolations = 0;
  if (countryProtection) {
    for (const t of teams) {
      for (const [country, count] of oppCountries.get(t.id)!.entries()) {
        if (count > 2) {
          maxTwoCountryViolations += count - 2;
          issues.push({
            type: 'max-two-country',
            teamId: t.id,
            message: `${t.name} plays ${count} teams from ${country} (max 2 recommended)`,
          });
        }
      }
    }
  }

  const expectedHA = preset.matchesPerTeam / 2;
  const homeAwayBalanced = teams.every(
    (t) => homeCounts.get(t.id) === expectedHA && awayCounts.get(t.id) === expectedHA
  );

  const potBalanceOk = teams.every((t) => {
    const map = potCounts.get(t.id)!;
    for (const p of [1, 2, 3, 4] as PotNumber[]) {
      const entry = map.get(p)!;
      if (preset.opponentsPerPot === 2) {
        if (entry.h !== 1 || entry.a !== 1) return false;
      } else {
        if (entry.h + entry.a !== 1) return false;
      }
    }
    return true;
  });

  let matchdaysComplete = true;
  for (let m = 1; m <= preset.matchesPerTeam; m++) {
    if (matchdayTeams.get(m)?.size !== teams.length) {
      matchdaysComplete = false;
      break;
    }
  }

  // Max consecutive Home or Away streak
  let maxConsecutiveVenue = 1;
  for (const t of teams) {
    const tFixtures = fixtures
      .filter((f) => f.homeId === t.id || f.awayId === t.id)
      .sort((a, b) => a.matchday - b.matchday);
    let streak = 1;
    for (let i = 1; i < tFixtures.length; i++) {
      const prevH = tFixtures[i - 1].homeId === t.id;
      const curH = tFixtures[i].homeId === t.id;
      if (prevH === curH) {
        streak++;
        if (streak > maxConsecutiveVenue) maxConsecutiveVenue = streak;
      } else {
        streak = 1;
      }
    }
  }

  return {
    validFormat: duplicateMatches === 0 && homeAwayBalanced && potBalanceOk,
    sameCountryConflicts,
    maxTwoCountryViolations,
    duplicateMatches,
    homeAwayBalanced,
    potBalanceOk,
    matchdaysComplete,
    maxConsecutiveVenue,
    issues,
  };
}

export interface GenerateDrawOptions {
  teams: Team[];
  preset: FormatPreset;
  countryProtection: boolean;
  tournamentName: string;
}

export function generateLeaguePhaseDraw(options: GenerateDrawOptions): DrawResult {
  const { teams, preset, countryProtection, tournamentName } = options;

  // Order teams cleanly by pot then seedOrder
  const orderedTeams = [...teams].sort((a, b) =>
    a.pot !== b.pot ? a.pot - b.pot : a.seedOrder - b.seedOrder
  );

  const potIndices: number[][] = [[], [], [], []];
  orderedTeams.forEach((team, idx) => {
    potIndices[team.pot - 1].push(idx);
  });

  // Try several restarts to get 0 country violations when protection is enabled
  const hasCountries =
    countryProtection && orderedTeams.some((t) => t.country.trim().length > 0);
  const restarts = hasCountries ? 40 : 1;

  let bestEdges: DirectedEdge[] = [];
  let bestScore = Infinity;

  for (let r = 0; r < restarts; r++) {
    const initial = buildInitialEdges(potIndices, preset.opponentsPerPot);
    const optimized = hasCountries
      ? optimizeCountryConstraints(initial, orderedTeams, preset.opponentsPerPot)
      : initial;

    if (!hasCountries) {
      bestEdges = optimized;
      bestScore = 0;
      break;
    }

    const cost = computeCountryCost(
      optimized,
      orderedTeams.map((t) => normalizeCountry(t.country))
    );
    if (cost.total < bestScore) {
      bestScore = cost.total;
      bestEdges = optimized;
    }
    if (bestScore === 0) break;
  }

  // Assign matchdays with Kempe-chain edge coloring
  const matchdayIndices = assignMatchdays(
    bestEdges,
    orderedTeams.length,
    preset.matchesPerTeam
  );

  const fixtures: MatchFixture[] = bestEdges.map((e, i) => ({
    id: `fx-${i + 1}`,
    homeId: orderedTeams[e.home].id,
    awayId: orderedTeams[e.away].id,
    matchday: matchdayIndices[i] + 1,
  }));

  fixtures.sort((a, b) => {
    if (a.matchday !== b.matchday) return a.matchday - b.matchday;
    return a.id.localeCompare(b.id);
  });

  const teamById = new Map(orderedTeams.map((t) => [t.id, t]));
  const scheduleByTeam: Record<string, TeamOpponentEntry[]> = {};
  orderedTeams.forEach((t) => {
    scheduleByTeam[t.id] = [];
  });

  for (const f of fixtures) {
    const homeTeam = teamById.get(f.homeId)!;
    const awayTeam = teamById.get(f.awayId)!;
    scheduleByTeam[homeTeam.id].push({
      opponentId: awayTeam.id,
      opponentPot: awayTeam.pot,
      venue: 'H',
      matchday: f.matchday,
    });
    scheduleByTeam[awayTeam.id].push({
      opponentId: homeTeam.id,
      opponentPot: homeTeam.pot,
      venue: 'A',
      matchday: f.matchday,
    });
  }

  for (const id of Object.keys(scheduleByTeam)) {
    scheduleByTeam[id].sort((a, b) => {
      if (a.opponentPot !== b.opponentPot) return a.opponentPot - b.opponentPot;
      if (a.venue !== b.venue) return a.venue === 'H' ? -1 : 1;
      return a.matchday - b.matchday;
    });
  }

  // Reveal order: Pot 1 randomized, then Pot 2 randomized, Pot 3, Pot 4 (just like the real ceremony!)
  const revealOrder: string[] = [];
  for (let p = 0; p < 4; p++) {
    const potIds = shuffle(potIndices[p].map((idx) => orderedTeams[idx].id));
    revealOrder.push(...potIds);
  }

  const validation = validateDraw(orderedTeams, fixtures, preset, countryProtection);

  return {
    id: `draw-${Date.now()}`,
    createdAt: new Date().toISOString(),
    formatId: preset.id,
    tournamentName: tournamentName.trim() || 'European League Phase',
    countryProtection,
    teams: orderedTeams,
    fixtures,
    scheduleByTeam,
    revealOrder,
    validation,
  };
}

/**
 * Exports the draw result as CSV text.
 */
export function exportDrawToCSV(draw: DrawResult): string {
  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const rows: string[] = ['Matchday,Home Team,Home Country,Home Pot,Away Team,Away Country,Away Pot'];
  for (const f of draw.fixtures) {
    const h = teamById.get(f.homeId);
    const a = teamById.get(f.awayId);
    if (!h || !a) continue;
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    rows.push(
      [
        f.matchday,
        esc(h.name),
        esc(h.country),
        `Pot ${h.pot}`,
        esc(a.name),
        esc(a.country),
        `Pot ${a.pot}`,
      ].join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Exports a clean readable text summary of every team's draw for sharing.
 */
export function exportDrawToText(draw: DrawResult): string {
  const teamById = new Map(draw.teams.map((t) => [t.id, t]));
  const lines: string[] = [
    `${draw.tournamentName} — League Phase Draw`,
    `${draw.teams.length} teams · ${draw.fixtures.length} fixtures`,
    '',
  ];
  for (const p of [1, 2, 3, 4] as PotNumber[]) {
    lines.push(`=== POT ${p} ===`);
    const potTeams = draw.teams.filter((t) => t.pot === p);
    for (const t of potTeams) {
      const opps = draw.scheduleByTeam[t.id] ?? [];
      const oppStr = opps
        .map((o) => {
          const ot = teamById.get(o.opponentId);
          return `${ot?.name ?? 'TBD'} (${o.venue}, P${o.opponentPot})`;
        })
        .join(' · ');
      lines.push(`${t.name}${t.country ? ` [${t.country}]` : ''}: ${oppStr}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
