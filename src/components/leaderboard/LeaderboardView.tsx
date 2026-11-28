import React, { useState, useEffect, useMemo } from 'react';
import { 
  Trophy, 
  Target, 
  Search, 
  Download, 
  Filter, 
  Clock, 
  ChevronRight,
  TrendingUp,
  Sparkles
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { BattingStat, BowlingStat, TimeFilter } from '../../types';
import { formatSurvivalTime, exportToCSV } from '../../lib/formatters';
import { PlayerProfileModal } from './PlayerProfileModal';

export const LeaderboardView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'batting' | 'bowling'>('batting');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [battingData, setBattingData] = useState<BattingStat[]>([]);
  const [bowlingData, setBowlingData] = useState<BowlingStat[]>([]);

  // Selected player for profile modal
  const [selectedPlayer, setSelectedPlayer] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchLeaderboards() {
      setIsLoading(true);
      try {
        if (timeFilter === 'all') {
          // All-time views
          const { data: bat } = await supabase
            .from('batting_stats_overall')
            .select('*');

          const { data: bowl } = await supabase
            .from('bowling_stats_overall')
            .select('*');

          if (isMounted) {
            setBattingData(bat || []);
            setBowlingData(bowl || []);
            setIsLoading(false);
          }
        } else {
          // Filtered by date or last match using v_innings_detailed
          let query = supabase.from('v_innings_detailed').select('*');

          const now = new Date();
          if (timeFilter === 'year') {
            const startOfYear = new Date(now.getFullYear(), 0, 1).toISOString();
            query = query.gte('match_date', startOfYear.slice(0, 10));
          } else if (timeFilter === 'month') {
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
            query = query.gte('match_date', startOfMonth.slice(0, 10));
          } else if (timeFilter === 'match') {
            // Find latest match id
            const { data: lastMatch } = await supabase
              .from('matches')
              .select('id')
              .order('match_date', { ascending: false })
              .limit(1);

            if (lastMatch && lastMatch.length > 0) {
              query = query.eq('match_id', lastMatch[0].id);
            }
          }

          const { data: filteredInnings } = await query;
          const inningsList = filteredInnings || [];

          // Aggregate batting on client for the period
          const batMap = new Map<string, BattingStat>();
          // Aggregate bowling on client for the period
          const bowlMap = new Map<string, BowlingStat>();

          inningsList.forEach(inn => {
            // Batting aggregation
            if (inn.duration_seconds !== null && inn.duration_seconds !== undefined) {
              const b = batMap.get(inn.batsman_id) || {
                player_id: inn.batsman_id,
                player_name: inn.batsman_name,
                total_innings: 0,
                total_survival_seconds: 0,
                avg_survival_seconds: 0,
                best_single_seconds: 0,
                times_bowled: 0,
                times_caught: 0,
                not_outs: 0,
                matches_played: 1,
                rank: 0,
              };
              b.total_innings += 1;
              b.total_survival_seconds += inn.duration_seconds;
              b.best_single_seconds = Math.max(b.best_single_seconds, inn.duration_seconds);
              if (inn.out_type === 'bowled') b.times_bowled += 1;
              if (inn.out_type === 'caught') b.times_caught += 1;
              if (inn.is_not_out) b.not_outs += 1;
              batMap.set(inn.batsman_id, b);
            }

            // Bowling aggregation
            if (inn.bowler_id && inn.out_type) {
              const bw = bowlMap.get(inn.bowler_id) || {
                player_id: inn.bowler_id,
                player_name: inn.bowler_name,
                total_wickets: 0,
                bowled_count: 0,
                caught_count: 0,
                matches_bowled_in: 1,
                wickets_per_match: 0,
                wickets_per_round: 0,
                rank: 0,
              };
              bw.total_wickets += 1;
              if (inn.out_type === 'bowled') bw.bowled_count += 1;
              if (inn.out_type === 'caught') bw.caught_count += 1;
              bowlMap.set(inn.bowler_id, bw);
            }
          });

          // Finalize averages and ranks
          const sortedBat = Array.from(batMap.values()).map(b => ({
            ...b,
            avg_survival_seconds: b.total_innings > 0 ? Math.round(b.total_survival_seconds / b.total_innings) : 0,
          })).sort((a, b) => {
            if (b.total_survival_seconds !== a.total_survival_seconds) {
              return b.total_survival_seconds - a.total_survival_seconds;
            }
            return b.best_single_seconds - a.best_single_seconds;
          }).map((b, idx) => ({ ...b, rank: idx + 1 }));

          const sortedBowl = Array.from(bowlMap.values()).sort((a, b) => {
            if (b.total_wickets !== a.total_wickets) return b.total_wickets - a.total_wickets;
            return b.bowled_count - a.bowled_count;
          }).map((b, idx) => ({ ...b, rank: idx + 1 }));

          if (isMounted) {
            setBattingData(sortedBat);
            setBowlingData(sortedBowl);
            setIsLoading(false);
          }
        }
      } catch (err) {
        console.warn('Failed to load leaderboards:', err);
        if (isMounted) setIsLoading(false);
      }
    }

    fetchLeaderboards();
    return () => { isMounted = false; };
  }, [timeFilter]);

  // Filtered by search query
  const filteredBatting = useMemo(() => {
    return battingData.filter(p =>
      p.player_name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [battingData, searchQuery]);

  const filteredBowling = useMemo(() => {
    return bowlingData.filter(p =>
      p.player_name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [bowlingData, searchQuery]);

  // CSV Export for Leaderboard
  const handleExportCSV = () => {
    if (activeTab === 'batting') {
      const headers = ['Rank', 'Player Name', 'Total Time', 'Avg Time', 'Best Single', 'Innings', 'Times Bowled', 'Times Caught', 'Not Outs'];
      const rows = filteredBatting.map(b => [
        b.rank,
        b.player_name,
        formatSurvivalTime(b.total_survival_seconds),
        formatSurvivalTime(b.avg_survival_seconds),
        formatSurvivalTime(b.best_single_seconds),
        b.total_innings,
        b.times_bowled,
        b.times_caught,
        b.not_outs,
      ]);
      exportToCSV(`BeatOut_Batting_Leaderboard_${timeFilter}`, headers, rows);
    } else {
      const headers = ['Rank', 'Player Name', 'Total Wickets', 'Bowled', 'Caught', 'Matches Bowled'];
      const rows = filteredBowling.map(b => [
        b.rank,
        b.player_name,
        b.total_wickets,
        b.bowled_count,
        b.caught_count,
        b.matches_bowled_in || 1,
      ]);
      exportToCSV(`BeatOut_Bowling_Leaderboard_${timeFilter}`, headers, rows);
    }
  };

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-3 pb-content-nav select-none">
      {/* Title & CSV Export */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span>Leaderboard</span>
          </h2>
          <p className="text-xs text-slate-400">Casual Cricket Survival & Wicket Rankings</p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold active:scale-95 transition-all"
        >
          <Download className="w-3.5 h-3.5 text-cricket-400" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Batting vs Bowling Tab Toggle */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 border border-slate-800 rounded-2xl">
        <button
          onClick={() => setActiveTab('batting')}
          className={`min-h-[44px] rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
            activeTab === 'batting'
              ? 'bg-cricket-600 text-white shadow-lg shadow-cricket-900/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>🏏 Batting (Survival)</span>
        </button>

        <button
          onClick={() => setActiveTab('bowling')}
          className={`min-h-[44px] rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
            activeTab === 'bowling'
              ? 'bg-red-600 text-white shadow-lg shadow-red-950/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>🎯 Bowling (Wickets)</span>
        </button>
      </div>

      {/* Time Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        {[
          { id: 'all' as TimeFilter, label: 'All-Time' },
          { id: 'year' as TimeFilter, label: 'This Year' },
          { id: 'month' as TimeFilter, label: 'This Month' },
          { id: 'match' as TimeFilter, label: 'Last Match' },
        ].map(filter => (
          <button
            key={filter.id}
            onClick={() => setTimeFilter(filter.id)}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all ${
              timeFilter === filter.id
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'bg-slate-900/60 text-slate-400 hover:text-slate-300 border border-transparent'
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder={`Search ${activeTab === 'batting' ? 'batsmen' : 'bowlers'}...`}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
        />
      </div>

      {/* LEADERBOARD LIST */}
      <div className="space-y-2">
        {activeTab === 'batting' ? (
          filteredBatting.map(b => (
            <div
              key={b.player_id}
              onClick={() => setSelectedPlayer({ id: b.player_id, name: b.player_name })}
              className="p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cricket-500/50 flex items-center justify-between cursor-pointer active:scale-98 transition-all group"
            >
              <div className="flex items-center gap-3 truncate pr-2">
                <span className={`w-6 font-mono text-xs font-black text-center ${
                  b.rank === 1 ? 'text-amber-400 font-extrabold text-sm' :
                  b.rank === 2 ? 'text-slate-300' :
                  b.rank === 3 ? 'text-amber-600' : 'text-slate-400'
                }`}>
                  #{b.rank}
                </span>
                <div className="truncate">
                  <div className="font-bold text-white text-xs truncate group-hover:text-cricket-400 transition-colors">
                    {b.player_name}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {b.total_innings} inn • Avg: {formatSurvivalTime(b.avg_survival_seconds)} • Best: {formatSurvivalTime(b.best_single_seconds)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <span className="font-mono font-black text-sm text-cricket-400 block">
                    {formatSurvivalTime(b.total_survival_seconds)}
                  </span>
                  <span className="text-[9px] text-slate-400">
                    {b.times_bowled}B / {b.times_caught}C
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </div>
            </div>
          ))
        ) : (
          filteredBowling.map(bw => (
            <div
              key={bw.player_id}
              onClick={() => setSelectedPlayer({ id: bw.player_id, name: bw.player_name })}
              className="p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-red-500/50 flex items-center justify-between cursor-pointer active:scale-98 transition-all group"
            >
              <div className="flex items-center gap-3 truncate pr-2">
                <span className={`w-6 font-mono text-xs font-black text-center ${
                  bw.rank === 1 ? 'text-amber-400 font-extrabold text-sm' :
                  bw.rank === 2 ? 'text-slate-300' :
                  bw.rank === 3 ? 'text-amber-600' : 'text-slate-400'
                }`}>
                  #{bw.rank}
                </span>
                <div className="truncate">
                  <div className="font-bold text-white text-xs truncate group-hover:text-red-400 transition-colors">
                    {bw.player_name}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {bw.bowled_count} bowled • {bw.caught_count} caught
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <span className="font-mono font-black text-sm text-red-400 block">
                    {bw.total_wickets} Wkts
                  </span>
                  <span className="text-[9px] text-slate-400">
                    {bw.wickets_per_match ? `${bw.wickets_per_match}/m` : ''}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-white" />
              </div>
            </div>
          ))
        )}

        {!isLoading && ((activeTab === 'batting' && filteredBatting.length === 0) || (activeTab === 'bowling' && filteredBowling.length === 0)) && (
          <div className="p-8 text-center text-slate-400 text-xs">
            No statistics recorded for this period yet.
          </div>
        )}
      </div>

      {/* PLAYER PROFILE MODAL */}
      <PlayerProfileModal
        isOpen={Boolean(selectedPlayer)}
        onClose={() => setSelectedPlayer(null)}
        playerId={selectedPlayer?.id || null}
        playerName={selectedPlayer?.name || ''}
      />
    </div>
  );
};
