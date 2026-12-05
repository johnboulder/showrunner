import {
  DEFAULT_PERFORMANCE_TIME,
  parsePerformanceTime,
  normalizePerformanceTime,
  formatTotalRuntime,
} from '../performance-time';

describe('parsePerformanceTime', () => {
  describe('valid inputs', () => {
    it('should parse minutes notation', () => {
      expect(parsePerformanceTime('8m')).toBe(8);
    });

    it('should parse hours notation', () => {
      expect(parsePerformanceTime('1h')).toBe(60);
    });

    it('should parse large minute values', () => {
      expect(parsePerformanceTime('90m')).toBe(90);
    });

    it('should parse multi-digit hours', () => {
      expect(parsePerformanceTime('2h')).toBe(120);
    });

    it('should parse zero minutes', () => {
      expect(parsePerformanceTime('0m')).toBe(0);
    });

    it('should parse large minute values like 120m', () => {
      expect(parsePerformanceTime('120m')).toBe(120);
    });
  });

  describe('invalid inputs', () => {
    it('should return 0 for empty string', () => {
      expect(parsePerformanceTime('')).toBe(0);
    });

    it('should return 0 for alphabetic-only string', () => {
      expect(parsePerformanceTime('abc')).toBe(0);
    });

    it('should return 0 for decimal hours', () => {
      expect(parsePerformanceTime('1.5h')).toBe(0);
    });

    it('should return 0 for decimal minutes', () => {
      expect(parsePerformanceTime('1.5m')).toBe(0);
    });

    it('should return 0 for negative values', () => {
      expect(parsePerformanceTime('-5m')).toBe(0);
    });

    it('should parse plain positive integers as minutes', () => {
      expect(parsePerformanceTime('5')).toBe(5);
      expect(parsePerformanceTime(' 10 ')).toBe(10);
    });

    it('should return 0 for wrong unit', () => {
      expect(parsePerformanceTime('5s')).toBe(0);
    });

    it('should return 0 for number with space before unit', () => {
      expect(parsePerformanceTime('5 m')).toBe(0);
    });
  });
});

describe('formatTotalRuntime', () => {
  it('should format 0 minutes as "0h"', () => {
    expect(formatTotalRuntime(0)).toBe('0h');
  });

  it('should format less than 60 minutes as "{n}m"', () => {
    expect(formatTotalRuntime(8)).toBe('8m');
  });

  it('should format exactly 60 minutes as "1h"', () => {
    expect(formatTotalRuntime(60)).toBe('1h');
  });

  it('should format exactly 120 minutes as "2h"', () => {
    expect(formatTotalRuntime(120)).toBe('2h');
  });

  it('should format 90 minutes as "1h 30m"', () => {
    expect(formatTotalRuntime(90)).toBe('1h 30m');
  });

  it('should format 75 minutes as "1h 15m"', () => {
    expect(formatTotalRuntime(75)).toBe('1h 15m');
  });

  it('should format 59 minutes as "59m"', () => {
    expect(formatTotalRuntime(59)).toBe('59m');
  });

  it('should format 180 minutes as "3h"', () => {
    expect(formatTotalRuntime(180)).toBe('3h');
  });
});

describe('normalizePerformanceTime', () => {
  it('normalizes bare positive integers to "{n}m"', () => {
    expect(normalizePerformanceTime('10')).toBe('10m');
    expect(normalizePerformanceTime(' 15 ')).toBe('15m');
  });

  it('preserves valid "{n}m" and "{n}h" strings', () => {
    expect(normalizePerformanceTime('8m')).toBe('8m');
    expect(normalizePerformanceTime('1h')).toBe('1h');
  });

  it('returns null for empty, zero, or invalid inputs', () => {
    expect(normalizePerformanceTime('')).toBeNull();
    expect(normalizePerformanceTime('   ')).toBeNull();
    expect(normalizePerformanceTime('0')).toBeNull();
    expect(normalizePerformanceTime('0m')).toBeNull();
    expect(normalizePerformanceTime('abc')).toBeNull();
    expect(normalizePerformanceTime('-5m')).toBeNull();
  });

  it('exports DEFAULT_PERFORMANCE_TIME as "10m"', () => {
    expect(DEFAULT_PERFORMANCE_TIME).toBe('10m');
  });
});
