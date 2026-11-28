import React, { useMemo } from 'react';
import { 
  Trophy, 
  Target, 
  Clock, 
  Download, 
  Share2, 
  ChevronLeft, 
  Award,
  Calendar,
  CheckCircle2
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { formatSurvivalTime, formatDate, exportToCSV } from '../../lib/formatters';
import { ShareCard } from './ShareCard';
import { Match, Round, Innings, MatchPlayer } from '../../types';

interface MatchSummaryViewProps {
  onBack?: () => void;
  targetMatchId?: string;
}

export const MatchSummaryView: React.FC<MatchSummaryViewProps> = ({
  onBack,
  targetMatchId,
}) => {
  const { currentMatch, rounds, matchPlayers, matchInnings } = useMatchStore();

  const match = currentMatch;

  // Batting matrix: aggregate stats per player across all rounds
  const playerBattingStats = useMemo(() => {
    const statsMap = new Map<string, {
      player_id: string;
      name: string;
      total_seconds: number;
      best_seconds: number;
      innings_count: number;
      round_times: Record<number, number>;
      times_bowled: number;
      times_caught: number;
      not_outs: number;
    }>();

    matchPlayers.forEach(mp => {
      statsMap.set(mp.player_id, {
        player_id: mp.player_id,
        name: mp.player_name,
        total_seconds: 0,
        best_seconds: 0,
        innings_count: 0,
        round_times: {},
        times_bowled: 0,
        times_caught: 0,
        not_outs: 0,
      });
    });

    matchInnings.forEach(inn => {
      const existing = statsMap.get(inn.batsman_id);
      if (existing && inn.duration_seconds !== null && inn.duration_seconds !== undefined) {
        existing.total_seconds += inn.duration_seconds;
        existing.best_seconds = Math.max(existing.best_seconds, inn.duration_seconds);
        existing.innings_count += 1;

        const roundObj = rounds.find(r => r.id === inn.round_id);
        if (roundObj) {
          existing.round_times[roundObj.round_number] = inn.duration_seconds;
        }

        if (inn.out_type === 'bowled') existing.times_bowled += 1;
        if (inn.out_type === 'caught') existing.times_caught += 1;
        if (inn.is_not_out) existing.not_outs += 1;
      }
    });

    // Rank: total survival time DESC, then best single innings DESC
    return Array.from(statsMap.values()).sort((a, b) => {
      if (b.total_seconds !== a.total_seconds) return b.total_seconds - a.total_seconds;
      return b.best_seconds - a.best_seconds;
    });
  }, [matchPlayers, matchInnings, rounds]);

  // Bowling stats per player across all rounds
  const playerBowlingStats = useMemo(() => {
    const statsMap = new Map<string, {
      player_id: string;
      name: string;
      wickets: number;
      bowled: number;
      caught: number;
      round_wickets: Record<number, number>;
    }>();

    matchPlayers.forEach(mp => {
      statsMap.set(mp.player_id, {
        player_id: mp.player_id,
        name: mp.player_name,
        wickets: 0,
        bowled: 0,
        caught: 0,
        round_wickets: {},
      });
    });

    matchInnings.forEach(inn => {
      if (inn.bowler_id && inn.out_type) {
        const existing = statsMap.get(inn.bowler_id);
        if (existing) {
          existing.wickets += 1;
          if (inn.out_type === 'bowled') existing.bowled += 1;
          if (inn.out_type === 'caught') existing.caught += 1;

          const roundObj = rounds.find(r => r.id === inn.round_id);
          if (roundObj) {
            existing.round_wickets[roundObj.round_number] = (existing.round_wickets[roundObj.round_number] || 0) + 1;
          }
        }
      }
    });

    // Rank: total wickets DESC, then bowled count DESC
    return Array.from(statsMap.values()).sort((a, b) => {
      if (b.wickets !== a.wickets) return b.wickets - a.wickets;
      return b.bowled - a.bowled;
    });
  }, [matchPlayers, matchInnings, rounds]);

  // Overall Match Winners
  const bestBatsman = playerBattingStats.length > 0 ? playerBattingStats[0] : null;
  const bestBowler = playerBowlingStats.length > 0 && playerBowlingStats[0].wickets > 0 ? playerBowlingStats[0] : null;

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Rank',
      'Player Name',
      'Total Survival Time',
      'Total Seconds',
      'Avg Survival Time',
      'Best Single Innings',
      'Innings Played',
      ...rounds.map(r => `Round ${r.round_number} Time`),
      'Wickets Taken',
      'Bowled',
      'Caught'
    ];

    const rows = playerBattingStats.map((p, idx) => {
      const bowl = playerBowlingStats.find(b => b.player_id === p.player_id);
      const avgSecs = p.innings_count > 0 ? Math.round(p.total_seconds / p.innings_count) : 0;

      return [
        idx + 1,
        p.name,
        formatSurvivalTime(p.total_seconds),
        p.total_seconds,
        formatSurvivalTime(avgSecs),
        formatSurvivalTime(p.best_seconds),
        p.innings_count,
        ...rounds.map(r => formatSurvivalTime(p.round_times[r.round_number] || 0)),
        bowl?.wickets || 0,
        bowl?.bowled || 0,
        bowl?.caught || 0
      ];
    });

    exportToCSV(`BeatOut_Match_${match?.match_date || 'Summary'}`, headers, rows);
  };

  if (!match) {
    return (
      <div className="p-6 text-center text-slate-400">
        No match data found.
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-4 pb-content-nav select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h2 className="text-base font-black text-white">Full Match Summary</h2>
            <p className="text-xs text-slate-400">{formatDate(match.match_date)}</p>
          </div>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold active:scale-95 transition-all"
          title="Download Match CSV"
        >
          <Download className="w-3.5 h-3.5 text-cricket-400" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* SHARE CARD WITH WHATSAPP COPY BUTTON */}
      <ShareCard
        matchTitle={match.title || undefined}
        matchDate={match.match_date}
        bestBatsman={bestBatsman ? { name: bestBatsman.name, time: formatSurvivalTime(bestBatsman.total_seconds) } : undefined}
        bestBowler={bestBowler ? { name: bestBowler.name, wickets: bestBowler.wickets, bowled: bestBowler.bowled, caught: bestBowler.caught } : undefined}
        batsmenRankings={playerBattingStats.map((p, idx) => ({
          rank: idx + 1,
          name: p.name,
          time: formatSurvivalTime(p.total_seconds),
        }))}
        bowlersRankings={playerBowlingStats.filter(b => b.wickets > 0).map((b, idx) => ({
          rank: idx + 1,
          name: b.name,
          wickets: b.wickets,
          bowled: b.bowled,
          caught: b.caught,
        }))}
      />

      {/* MATCH WINNERS SPOTLIGHT */}
      <div className="grid grid-cols-2 gap-3">
        {/* Batsman of the Match */}
        <div className="bg-gradient-to-br from-cricket-950 via-slate-900 to-slate-900 border border-cricket-500/50 rounded-2xl p-3.5 text-center shadow-lg">
          <div className="w-8 h-8 mx-auto rounded-full bg-cricket-500/20 text-cricket-400 flex items-center justify-center mb-1">
            <Trophy className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold text-cricket-400 uppercase tracking-wider block">
            Best Batsman of Match
          </span>
          <p className="text-sm font-black text-white mt-0.5 truncate">
            {bestBatsman?.name || '—'}
          </p>
          <p className="font-mono text-base font-black text-cricket-400 mt-0.5">
            {formatSurvivalTime(bestBatsman?.total_seconds)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            Best single: {formatSurvivalTime(bestBatsman?.best_seconds)}
          </p>
        </div>

        {/* Bowler of the Match */}
        <div className="bg-gradient-to-br from-red-950/60 via-slate-900 to-slate-900 border border-red-500/50 rounded-2xl p-3.5 text-center shadow-lg">
          <div className="w-8 h-8 mx-auto rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-1">
            <Target className="w-4 h-4" />
          </div>
          <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider block">
            Best Bowler of Match
          </span>
          <p className="text-sm font-black text-white mt-0.5 truncate">
            {bestBowler?.name || '—'}
          </p>
          <p className="font-mono text-base font-black text-red-400 mt-0.5">
            {bestBowler ? `${bestBowler.wickets} Wkts` : '0 Wkts'}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">
            {bestBowler ? `${bestBowler.bowled} bowled • ${bestBowler.caught} caught` : '—'}
          </p>
        </div>
      </div>

      {/* PER-ROUND TIME BREAKDOWN MATRIX */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
            Player Survival by Round
          </h3>
          <span className="text-[11px] text-slate-400">{rounds.length} rounds played</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-3">Player</th>
                {rounds.map(r => (
                  <th key={r.id} className="py-2 px-2 text-center">R{r.round_number}</th>
                ))}
                <th className="py-2 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {playerBattingStats.map((p, idx) => (
                <tr key={p.player_id} className="hover:bg-slate-800/40">
                  <td className="py-2 pr-2 font-mono text-[11px] text-slate-400 font-bold">
                    {idx + 1}
                  </td>
                  <td className="py-2 pr-3 font-semibold text-slate-200 truncate max-w-[120px]">
                    {p.name}
                  </td>
                  {rounds.map(r => (
                    <td key={r.id} className="py-2 px-2 text-center font-mono text-[11px] text-slate-300">
                      {p.round_times[r.round_number] !== undefined 
                        ? formatSurvivalTime(p.round_times[r.round_number]) 
                        : '—'}
                    </td>
                  ))}
                  <td className="py-2 pl-3 text-right font-mono font-black text-cricket-400">
                    {formatSurvivalTime(p.total_seconds)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* BOWLER PERFORMANCE SUMMARY */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
          Bowler Wickets Breakdown
        </h3>
        <div className="space-y-1.5">
          {playerBowlingStats.filter(b => b.wickets > 0).map((bw, idx) => (
            <div
              key={bw.player_id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-800/40 border border-slate-700/40 text-xs"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 font-mono text-[11px] font-black text-slate-400">
                  #{idx + 1}
                </span>
                <span className="font-semibold text-slate-200">{bw.name}</span>
              </div>
              <div className="text-right">
                <span className="font-bold text-white font-mono">{bw.wickets} wickets</span>
                <span className="text-[10px] text-slate-400 ml-1.5">
                  ({bw.bowled} bowled, {bw.caught} caught)
                </span>
              </div>
            </div>
          ))}

          {playerBowlingStats.filter(b => b.wickets > 0).length === 0 && (
            <p className="text-xs text-slate-400 text-center py-4 italic">
              No wickets were recorded in this match.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
