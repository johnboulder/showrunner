import type { PerformerProfile } from '../../../../services/performer-service';

export interface FuzzyPerformerMatch {
  performer: PerformerProfile;
  score: number; // 0..1, higher is closer
}

const NICKNAME_GROUPS: string[][] = [
  ['mike', 'michael'],
  ['rob', 'bob', 'robert'],
  ['bill', 'will', 'william'],
  ['chris', 'christopher'],
  ['matt', 'matthew'],
  ['dan', 'danny', 'daniel'],
  ['dave', 'david'],
  ['joe', 'joseph'],
  ['sam', 'samuel'],
  ['alex', 'alexander'],
  ['ben', 'benjamin'],
  ['nick', 'nicholas'],
  ['tom', 'thomas'],
  ['jim', 'james'],
  ['kat', 'kate', 'katherine'],
  ['jen', 'jennifer'],
  ['liz', 'beth', 'elizabeth'],
  ['pat', 'patrick'],
];

const NICKNAME_MAP = new Map<string, Set<string>>();
for (const group of NICKNAME_GROUPS) {
  const groupSet = new Set(group);
  for (const name of group) {
    NICKNAME_MAP.set(name, groupSet);
  }
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Computes the Levenshtein edit distance between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[b.length];
}

function editDistanceThreshold(maxLen: number): number {
  if (maxLen <= 4) return 1;
  if (maxLen <= 9) return 2;
  return 3;
}

function scoreCandidate(normalizedTyped: string, normalizedCandidate: string): number {
  const compactTyped = normalizedTyped.replace(/\s+/g, '');
  const compactCandidate = normalizedCandidate.replace(/\s+/g, '');

  let bestScore = 0;
  if (compactTyped === compactCandidate) {
    bestScore = 0.95;
  }

  const maxLen = Math.max(normalizedTyped.length, normalizedCandidate.length);
  const dist = levenshteinDistance(normalizedTyped, normalizedCandidate);
  if (dist <= editDistanceThreshold(maxLen)) {
    bestScore = Math.max(bestScore, 1 - dist / maxLen);
  }

  const typedTokens = normalizedTyped.split(' ');
  const candidateTokens = normalizedCandidate.split(' ');
  if (typedTokens.length >= 2 && candidateTokens.length >= 2) {
    const typedLast = typedTokens[typedTokens.length - 1];
    const candidateLast = candidateTokens[candidateTokens.length - 1];
    if (typedLast === candidateLast) {
      const typedFirst = typedTokens[0];
      const candidateFirst = candidateTokens[0];
      if (NICKNAME_MAP.get(typedFirst)?.has(candidateFirst)) {
        bestScore = Math.max(bestScore, 0.88);
      } else if (
        Math.min(typedFirst.length, candidateFirst.length) >= 3 &&
        (candidateFirst.startsWith(typedFirst) || typedFirst.startsWith(candidateFirst))
      ) {
        bestScore = Math.max(bestScore, 0.85);
      }
    }
  }

  return bestScore;
}

/**
 * Finds fuzzy performer matches in `catalog` for `typedName`, returning `[]`
 * when an exact normalized match already exists.
 */
export function findFuzzyPerformerMatches(
  typedName: string,
  catalog: PerformerProfile[],
  maxResults = 3
): FuzzyPerformerMatch[] {
  const normalizedTyped = normalizeName(typedName);
  if (!normalizedTyped || maxResults <= 0) {
    return [];
  }

  const candidates: Array<{ performer: PerformerProfile; normalized: string }> = [];
  for (const performer of catalog) {
    const rawName = performer.stageName;
    if (!rawName) continue;
    const normalized = normalizeName(rawName);
    if (!normalized) continue;
    if (normalized === normalizedTyped) {
      return [];
    }
    candidates.push({ performer, normalized });
  }

  const matches: FuzzyPerformerMatch[] = [];
  for (const { performer, normalized } of candidates) {
    const score = scoreCandidate(normalizedTyped, normalized);
    if (score > 0) {
      matches.push({ performer, score });
    }
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.performer.stageName ?? '').localeCompare(b.performer.stageName ?? '');
  });

  return matches.slice(0, maxResults);
}
