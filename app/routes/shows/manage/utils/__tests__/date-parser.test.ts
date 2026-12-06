import { parseInlineShowDate } from '../date-parser';

describe('parseInlineShowDate', () => {
  it('parses YYYY-MM-DD without time as local 20:00', () => {
    const result = parseInlineShowDate('2026-12-20');
    expect(result).not.toBeNull();
    expect(result!.hasExplicitTime).toBe(false);
    const parsed = new Date(result!.isoDate);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(20);
    expect(parsed.getHours()).toBe(20);
    expect(parsed.getMinutes()).toBe(0);
  });

  it('parses MM/DD/YYYY and M/D/YY without time as local 20:00', () => {
    const full = parseInlineShowDate('12/20/2026');
    expect(full).not.toBeNull();
    expect(full!.hasExplicitTime).toBe(false);
    const fullDate = new Date(full!.isoDate);
    expect(fullDate.getFullYear()).toBe(2026);
    expect(fullDate.getMonth()).toBe(11);
    expect(fullDate.getDate()).toBe(20);
    expect(fullDate.getHours()).toBe(20);
    expect(fullDate.getMinutes()).toBe(0);

    const short = parseInlineShowDate('12/5/26');
    expect(short).not.toBeNull();
    expect(short!.hasExplicitTime).toBe(false);
    const shortDate = new Date(short!.isoDate);
    expect(shortDate.getFullYear()).toBe(2026);
    expect(shortDate.getMonth()).toBe(11);
    expect(shortDate.getDate()).toBe(5);
    expect(shortDate.getHours()).toBe(20);
    expect(shortDate.getMinutes()).toBe(0);
  });

  it('parses dates with explicit 12h and 24h times', () => {
    const r1 = parseInlineShowDate('12/20/2026 8:00 PM');
    expect(r1).not.toBeNull();
    expect(r1!.hasExplicitTime).toBe(true);
    expect(new Date(r1!.isoDate).getHours()).toBe(20);
    expect(new Date(r1!.isoDate).getMinutes()).toBe(0);

    const r2 = parseInlineShowDate('12/20/2026 7pm');
    expect(r2).not.toBeNull();
    expect(r2!.hasExplicitTime).toBe(true);
    expect(new Date(r2!.isoDate).getHours()).toBe(19);
    expect(new Date(r2!.isoDate).getMinutes()).toBe(0);

    const r3 = parseInlineShowDate('2026-12-20 19:30');
    expect(r3).not.toBeNull();
    expect(r3!.hasExplicitTime).toBe(true);
    expect(new Date(r3!.isoDate).getHours()).toBe(19);
    expect(new Date(r3!.isoDate).getMinutes()).toBe(30);

    const r4 = parseInlineShowDate('Dec 20, 2026 9:15 PM');
    expect(r4).not.toBeNull();
    expect(r4!.hasExplicitTime).toBe(true);
    const d4 = new Date(r4!.isoDate);
    expect(d4.getFullYear()).toBe(2026);
    expect(d4.getMonth()).toBe(11);
    expect(d4.getDate()).toBe(20);
    expect(d4.getHours()).toBe(21);
    expect(d4.getMinutes()).toBe(15);
  });

  it('parses Month D, YYYY without time as local 20:00', () => {
    const result = parseInlineShowDate('Dec 20, 2026');
    expect(result).not.toBeNull();
    expect(result!.hasExplicitTime).toBe(false);
    const d = new Date(result!.isoDate);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(20);
    expect(d.getHours()).toBe(20);
  });

  it('rejects empty, invalid, and calendar-rollover dates', () => {
    expect(parseInlineShowDate('')).toBeNull();
    expect(parseInlineShowDate('   ')).toBeNull();
    expect(parseInlineShowDate('not a date')).toBeNull();
    expect(parseInlineShowDate('13/40/2026')).toBeNull();
    expect(parseInlineShowDate('02/30/2026')).toBeNull();
  });
});
