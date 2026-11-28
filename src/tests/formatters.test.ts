import { describe, it, expect } from 'vitest';
import { formatSurvivalTime, generateWhatsAppSummary } from '../lib/formatters';

describe('formatSurvivalTime', () => {
  it('formats zero seconds', () => {
    expect(formatSurvivalTime(0)).toBe('00:00');
  });

  it('formats single digit seconds with leading zero', () => {
    expect(formatSurvivalTime(9)).toBe('00:09');
  });

  it('formats standard mm:ss times', () => {
    expect(formatSurvivalTime(45)).toBe('00:45');
    expect(formatSurvivalTime(60)).toBe('01:00');
    expect(formatSurvivalTime(135)).toBe('02:15');
    expect(formatSurvivalTime(345)).toBe('05:45');
    expect(formatSurvivalTime(599)).toBe('09:59');
  });

  it('formats over an hour as h:mm:ss', () => {
    expect(formatSurvivalTime(3600)).toBe('1:00:00');
    expect(formatSurvivalTime(3665)).toBe('1:01:05');
    expect(formatSurvivalTime(7325)).toBe('2:02:05');
  });

  it('safely handles null, undefined, NaN, and negative seconds', () => {
    expect(formatSurvivalTime(null)).toBe('00:00');
    expect(formatSurvivalTime(undefined)).toBe('00:00');
    expect(formatSurvivalTime(NaN)).toBe('00:00');
    expect(formatSurvivalTime(-15)).toBe('00:00');
  });
});

describe('generateWhatsAppSummary', () => {
  it('generates nicely formatted text for WhatsApp group with rankings', () => {
    const summary = generateWhatsAppSummary({
      matchTitle: 'Sunday Super Cup',
      matchDate: '2026-11-28',
      roundNumber: 2,
      bestBatsman: { name: 'Rahul Dravid (RD)', time: '08:45' },
      bestBowler: { name: 'Amit Sharma', wickets: 4, bowled: 3, caught: 1 },
      batsmenRankings: [
        { rank: 1, name: 'Rahul Dravid (RD)', time: '08:45' },
        { rank: 2, name: 'Vikram Malhotra', time: '06:15' },
      ],
      bowlersRankings: [
        { rank: 1, name: 'Amit Sharma', wickets: 4, bowled: 3, caught: 1 },
      ],
    });

    expect(summary).toContain('BEATOUT CASUAL CRICKET');
    expect(summary).toContain('Sunday Super Cup');
    expect(summary).toContain('*Round:* 2');
    expect(summary).toContain('Rahul Dravid (RD)');
    expect(summary).toContain('Amit Sharma');
    expect(summary).toContain('08:45');
    expect(summary).toContain('4 wkts (3 bowled, 1 caught)');
  });
});
