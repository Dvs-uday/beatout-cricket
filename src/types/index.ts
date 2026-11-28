// TypeScript definitions for BeatOut Casual Cricket

export type DismissalType = 'bowled' | 'caught';
export type MatchStatus = 'setup' | 'live' | 'completed';
export type RoundStatus = 'live' | 'completed';

export type BattingHand = 'right_hand' | 'left_hand';
export type BowlingHand = 'right_arm' | 'left_arm' | 'none';
export type BowlingStyle = 'pace' | 'spin' | 'none';
export type PlayerRole = 'batsman' | 'bowler' | 'all_rounder';

export interface Player {
  id: string;
  name: string;
  is_active: boolean;
  batting_style?: BattingHand | string;
  bowling_hand?: BowlingHand | string;
  bowling_style?: BowlingStyle | string;
  player_role?: PlayerRole | string;
  created_at?: string;
}

export interface MatchPlayer {
  id: string;
  match_id: string;
  player_id: string;
  batting_order: number;
  is_present: boolean;
  created_at?: string;
  player?: Player;
}

export interface Match {
  id: string;
  match_date: string;
  title?: string | null;
  status: MatchStatus;
  created_at: string;
  completed_at?: string | null;
}

export interface Round {
  id: string;
  match_id: string;
  round_number: number;
  status: RoundStatus;
  started_at: string;
  ended_at?: string | null;
}

export interface Innings {
  id: string;
  round_id: string;
  match_id: string;
  batsman_id: string;
  bowler_id?: string | null;
  out_type?: DismissalType | null;
  started_at: string;
  ended_at?: string | null;
  paused_at?: string | null;
  paused_total_seconds: number;
  duration_seconds?: number | null;
  is_not_out: boolean;
  sequence_no: number;
  created_at?: string;
  // joined fields
  batsman_name?: string;
  bowler_name?: string;
}

export interface BattingStat {
  player_id: string;
  player_name: string;
  total_innings: number;
  total_survival_seconds: number;
  avg_survival_seconds: number;
  best_single_seconds: number;
  times_bowled: number;
  times_caught: number;
  not_outs: number;
  matches_played?: number;
  rank: number;
}

export interface BowlingStat {
  player_id: string;
  player_name: string;
  total_wickets: number;
  bowled_count: number;
  caught_count: number;
  matches_bowled_in: number;
  wickets_per_match: number;
  wickets_per_round: number;
  rank: number;
}

export interface HeadToHeadStat {
  batsman_id: string;
  batsman_name: string;
  bowler_id: string;
  bowler_name: string;
  dismissal_count: number;
  bowled_count: number;
  caught_count: number;
}

export interface AuditLog {
  id: string;
  action: string;
  entity_id?: string | null;
  details?: Record<string, unknown> | null;
  created_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}

export type TimeFilter = 'all' | 'year' | 'month' | 'match';
