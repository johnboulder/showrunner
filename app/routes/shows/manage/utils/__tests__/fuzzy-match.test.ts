import type { PerformerProfile } from '../../../../../services/performer-service';
import { findFuzzyPerformerMatches, levenshteinDistance } from '../fuzzy-match';

function makePerformer(id: string, stageName: string): PerformerProfile {
  return {
    id,
    userId: null,
    stageName,
    specialties: [],
    experienceLevel: 'intermediate',
    currency: 'USD',
    availabilityStatus: 'available',
    location: {},
    socialLinks: {},
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
}

describe('levenshteinDistance', () => {
  it('computes edit distance accurately', () => {
    expect(levenshteinDistance('kitten', 'sitting')).toBe(3);
    expect(levenshteinDistance('', 'abc')).toBe(3);
    expect(levenshteinDistance('abc', '')).toBe(3);
    expect(levenshteinDistance('same', 'same')).toBe(0);
  });
});

describe('findFuzzyPerformerMatches', () => {
  const catalog: PerformerProfile[] = [
    makePerformer('1', 'John Doe'),
    makePerformer('2', 'Michael Smith'),
    makePerformer('3', 'Bob Jones'),
    makePerformer('4', 'Jane Roe'),
  ];

  it('returns closest typo match first', () => {
    const matches = findFuzzyPerformerMatches('Jhon Doe', catalog);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].performer.stageName).toBe('John Doe');
    expect(matches[0].score).toBeGreaterThan(0);
    expect(matches[0].score).toBeLessThanOrEqual(1);
  });

  it('matches common nickname + same last name', () => {
    const matches = findFuzzyPerformerMatches('Mike Smith', catalog);
    expect(matches.some((m) => m.performer.stageName === 'Michael Smith')).toBe(true);
  });

  it('matches when space is missing between words', () => {
    const matches = findFuzzyPerformerMatches('JohnDoe', catalog);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].performer.stageName).toBe('John Doe');
  });

  it('returns empty array when exact match exists (case-insensitive)', () => {
    expect(findFuzzyPerformerMatches('John Doe', catalog)).toEqual([]);
    expect(findFuzzyPerformerMatches('  john doe  ', catalog)).toEqual([]);
  });

  it('restricts short names (<= 4 chars) to edit distance <= 1', () => {
    const shortCatalog = [makePerformer('10', 'Bob'), makePerformer('11', 'Ali')];
    const alMatches = findFuzzyPerformerMatches('Al', shortCatalog);
    expect(alMatches.some((m) => m.performer.stageName === 'Bob')).toBe(false);
    expect(alMatches.some((m) => m.performer.stageName === 'Ali')).toBe(true);
  });
});
