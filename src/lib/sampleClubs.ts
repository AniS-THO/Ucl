import { PotNumber, Team } from '../types';

interface ClubSeed {
  name: string;
  country: string;
}

const SAMPLE_CLUBS_36: ClubSeed[] = [
  // Pot 1
  { name: 'Real Madrid', country: 'ESP' },
  { name: 'Manchester City', country: 'ENG' },
  { name: 'Bayern Munich', country: 'GER' },
  { name: 'Paris Saint-Germain', country: 'FRA' },
  { name: 'Liverpool', country: 'ENG' },
  { name: 'Inter Milan', country: 'ITA' },
  { name: 'Borussia Dortmund', country: 'GER' },
  { name: 'RB Leipzig', country: 'GER' },
  { name: 'Barcelona', country: 'ESP' },
  // Pot 2
  { name: 'Bayer Leverkusen', country: 'GER' },
  { name: 'Atletico Madrid', country: 'ESP' },
  { name: 'Atalanta', country: 'ITA' },
  { name: 'Juventus', country: 'ITA' },
  { name: 'Benfica', country: 'POR' },
  { name: 'Arsenal', country: 'ENG' },
  { name: 'Club Brugge', country: 'BEL' },
  { name: 'Shakhtar Donetsk', country: 'UKR' },
  { name: 'AC Milan', country: 'ITA' },
  // Pot 3
  { name: 'Feyenoord', country: 'NED' },
  { name: 'Sporting CP', country: 'POR' },
  { name: 'PSV Eindhoven', country: 'NED' },
  { name: 'Dinamo Zagreb', country: 'CRO' },
  { name: 'Red Bull Salzburg', country: 'AUT' },
  { name: 'Lille', country: 'FRA' },
  { name: 'Red Star Belgrade', country: 'SRB' },
  { name: 'Young Boys', country: 'SUI' },
  { name: 'Celtic', country: 'SCO' },
  // Pot 4
  { name: 'Slovan Bratislava', country: 'SVK' },
  { name: 'AS Monaco', country: 'FRA' },
  { name: 'Sparta Prague', country: 'CZE' },
  { name: 'Aston Villa', country: 'ENG' },
  { name: 'Bologna', country: 'ITA' },
  { name: 'Girona', country: 'ESP' },
  { name: 'VfB Stuttgart', country: 'GER' },
  { name: 'Sturm Graz', country: 'AUT' },
  { name: 'Brest', country: 'FRA' },
];

export function createSampleTeams(potSize: number): Team[] {
  const result: Team[] = [];
  for (let p = 1; p <= 4; p++) {
    const startIdx = (p - 1) * 9;
    const slice = SAMPLE_CLUBS_36.slice(startIdx, startIdx + potSize);
    slice.forEach((club, idx) => {
      result.push({
        id: `team-p${p}-${idx + 1}-${Math.random().toString(36).slice(2, 7)}`,
        name: club.name,
        country: club.country,
        pot: p as PotNumber,
        seedOrder: idx + 1,
      });
    });
  }
  return result;
}

export function createTeamId(): string {
  return `team-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Parses lines like:
 * - "Real Madrid, ESP"
 * - "Barcelona - ESP"
 * - "Liverpool\tENG"
 * - "Arsenal (ENG)"
 * - "Ajax"
 */
export function parseTeamLines(raw: string): { name: string; country: string }[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line) => {
    // Strip leading numbering like "1. " or "01) "
    const cleaned = line.replace(/^\d+[\.\)\-:]\s*/, '').trim();

    // Parenthetical country: "Arsenal (ENG)"
    const parenMatch = cleaned.match(/^(.+?)\s*\(([A-Za-z]{2,4})\)\s*$/);
    if (parenMatch) {
      return {
        name: parenMatch[1].trim(),
        country: parenMatch[2].toUpperCase(),
      };
    }

    // Comma, tab, semicolon, pipe, or spaced dash
    const sepMatch = cleaned.split(/\s*[,;\t|]\s*|\s+-\s+/);
    if (sepMatch.length >= 2) {
      return {
        name: sepMatch[0].trim(),
        country: sepMatch[1].trim().slice(0, 4).toUpperCase(),
      };
    }

    return { name: cleaned, country: '' };
  });
}
