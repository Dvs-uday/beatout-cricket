import { describe, it, expect } from 'vitest';

interface PlayerBattingRecord {
  playerId: string;
  name: string;
  totalSeconds: number;
  bestSingleSeconds: number;
}

interface PlayerBowlingRecord {
  playerId: string;
  name: string;
  wickets: number;
  bowledCount: number;
  caughtCount: number;
  roundsCount: number;
}

// Emulate SQL View tie-breaker logic for batting
export function rankBatsmen(records: PlayerBattingRecord[]): (PlayerBattingRecord & { rank: number })[] {
  const sorted = [...records].sort((a, b) => {
    // Primary: Total survival time DESC
    if (b.totalSeconds !== a.totalSeconds) {
      return b.totalSeconds - a.totalSeconds;
    }
    // Secondary tie-breaker: Best single innings DESC
    return b.bestSingleSeconds - a.bestSingleSeconds;
  });

  return sorted.map((item, index) => ({
    ...item,
    rank: index + 1,
  }));
}

// Emulate SQL View tie-breaker logic for bowling
export function rankBowlers(records: PlayerBowlingRecord[]): (PlayerBowlingRecord & { rank: number })[] {
  const sorted = [...records].sort((a, b) => {
    // Primary: Total wickets DESC
    if (b.wickets !== a.wickets) {
      return b.wickets - a.wickets;
    }
    // Secondary tie-breaker: Bowled count DESC
    return b.bowledCount - a.bowledCount;
  });

  return sorted.map((item, index) => ({
    ...item,
    rank: index + 1,
  }));
}

// Emulate server-side duration calculation
export function calculateInningsDuration(
  startedAtMs: number,
  endedAtMs: number,
  pausedTotalSeconds: number
): number {
  const grossSeconds = Math.max(0, Math.floor((endedAtMs - startedAtMs) / 1000));
  return Math.max(0, grossSeconds - pausedTotalSeconds);
}

describe('BeatOut Ranking and Tie-Breaker Logic', () => {
  it('ranks batsmen by total survival time correctly', () => {
    const list: PlayerBattingRecord[] = [
      { playerId: '1', name: 'Player A', totalSeconds: 150, bestSingleSeconds: 150 },
      { playerId: '2', name: 'Player B', totalSeconds: 300, bestSingleSeconds: 200 },
      { playerId: '3', name: 'Player C', totalSeconds: 80, bestSingleSeconds: 80 },
    ];

    const ranked = rankBatsmen(list);
    expect(ranked[0].name).toBe('Player B');
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].name).toBe('Player A');
    expect(ranked[1].rank).toBe(2);
    expect(ranked[2].name).toBe('Player C');
    expect(ranked[2].rank).toBe(3);
  });

  it('breaks batting ties using best single innings duration', () => {
    const list: PlayerBattingRecord[] = [
      { playerId: '1', name: 'Player Tied-A', totalSeconds: 400, bestSingleSeconds: 220 },
      { playerId: '2', name: 'Player Tied-B', totalSeconds: 400, bestSingleSeconds: 310 }, // higher single best
    ];

    const ranked = rankBatsmen(list);
    expect(ranked[0].name).toBe('Player Tied-B');
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].name).toBe('Player Tied-A');
    expect(ranked[1].rank).toBe(2);
  });

  it('ranks bowlers by total wickets and breaks ties with clean bowled count', () => {
    const list: PlayerBowlingRecord[] = [
      { playerId: '1', name: 'Bowler 1', wickets: 4, bowledCount: 2, caughtCount: 2, roundsCount: 2 },
      { playerId: '2', name: 'Bowler 2', wickets: 4, bowledCount: 4, caughtCount: 0, roundsCount: 2 }, // 4 bowled > 2 bowled
      { playerId: '3', name: 'Bowler 3', wickets: 2, bowledCount: 2, caughtCount: 0, roundsCount: 2 },
    ];

    const ranked = rankBowlers(list);
    expect(ranked[0].name).toBe('Bowler 2');
    expect(ranked[0].rank).toBe(1);
    expect(ranked[1].name).toBe('Bowler 1');
    expect(ranked[1].rank).toBe(2);
    expect(ranked[2].name).toBe('Bowler 3');
    expect(ranked[2].rank).toBe(3);
  });

  it('accurately calculates survival duration excluding paused intervals', () => {
    const start = 1700000000000;
    const end = start + 320 * 1000; // 320 gross seconds
    const pausedSeconds = 45; // 45 seconds paused for ball searching

    const duration = calculateInningsDuration(start, end, pausedSeconds);
    expect(duration).toBe(275); // 320 - 45 = 275 seconds
  });
});
