import React, { useState, useEffect, useMemo } from 'react';
import { X, Trophy, Target, Shield, Flame, Activity, ArrowUpRight } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { supabase } from '../../lib/supabase';
import { formatSurvivalTime, formatDate } from '../../lib/formatters';

interface PlayerProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: string | null;
  playerName: string;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  isOpen,
  onClose,
  playerId,
  playerName,
}) => {
  const [loading, setLoading] = useState(true);
  const [playerInfo, setPlayerInfo] = useState<any>(null);
  const [inningsHistory, setInningsHistory] = useState<any[]>([]);
  const [nemesisBowlers, setNemesisBowlers] = useState<any[]>([]);
  const [careerStats, setCareerStats] = useState<any>(null);

  useEffect(() => {
    if (!isOpen || !playerId) return;

    let isMounted = true;
    async function loadPlayerData() {
      setLoading(true);
      try {
        // 0. Fetch player record for batting & bowling style
        const { data: pData } = await supabase
          .from('players')
          .select('*')
          .eq('id', playerId)
          .maybeSingle();

        // 1. Fetch batting stats overall for this player
        const { data: bStats } = await supabase
          .from('batting_stats_overall')
          .select('*')
          .eq('player_id', playerId)
          .maybeSingle();

        // 2. Fetch all completed innings for trend chart
        const { data: innings } = await supabase
          .from('v_innings_detailed')
          .select('*')
          .eq('batsman_id', playerId)
          .not('duration_seconds', 'is', null)
          .order('started_at', { ascending: true });

        // 3. Fetch nemesis bowlers (who dismisses him most)
        const { data: h2h } = await supabase
          .from('v_head_to_head')
          .select('*')
          .eq('batsman_id', playerId)
          .order('dismissal_count', { ascending: false })
          .limit(5);

        if (isMounted) {
          setPlayerInfo(pData);
          setCareerStats(bStats);
          setInningsHistory(innings || []);
          setNemesisBowlers(h2h || []);
          setLoading(false);
        }
      } catch (err) {
        console.warn('Failed to load player profile:', err);
        if (isMounted) setLoading(false);
      }
    }

    loadPlayerData();
    return () => { isMounted = false; };
  }, [isOpen, playerId]);

  // Chart data: survival time (in minutes) trend over match innings
  const chartData = useMemo(() => {
    return inningsHistory.map((inn, idx) => ({
      name: `Inn ${idx + 1}`,
      minutes: Number(((inn.duration_seconds || 0) / 60).toFixed(1)),
      seconds: inn.duration_seconds || 0,
      formattedTime: formatSurvivalTime(inn.duration_seconds),
      date: formatDate(inn.match_date),
      bowler: inn.bowler_name,
      outType: inn.out_type,
    }));
  }, [inningsHistory]);

  // Dismissal breakdown
  const bowledCount = careerStats?.times_bowled || 0;
  const caughtCount = careerStats?.times_caught || 0;
  const totalOuts = bowledCount + caughtCount;
  const bowledPct = totalOuts > 0 ? Math.round((bowledCount / totalOuts) * 100) : 0;
  const caughtPct = totalOuts > 0 ? 100 - bowledPct : 0;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-cricket-600/20 text-cricket-400 border border-cricket-500/30 flex items-center justify-center text-lg font-black">
              👤
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base font-black text-white">{playerName}</h3>
                {playerInfo?.player_role && (
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                    playerInfo.player_role === 'batsman'
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : playerInfo.player_role === 'bowler'
                      ? 'bg-cricket-500/20 text-cricket-400 border border-cricket-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {playerInfo.player_role === 'batsman' ? 'Batsman' : playerInfo.player_role === 'bowler' ? 'Bowler' : 'All-Rounder'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                {playerInfo ? (
                  <>
                    <span>{playerInfo.batting_style === 'left_hand' ? 'LHB' : 'RHB'}</span>
                    <span> • </span>
                    <span>
                      {playerInfo.bowling_hand === 'none'
                        ? 'No bowl'
                        : `${playerInfo.bowling_hand === 'left_arm' ? 'LA' : 'RA'} ${playerInfo.bowling_style === 'spin' ? 'Spin' : 'Pace'}`}
                    </span>
                  </>
                ) : (
                  'Player Career Profile'
                )}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="overflow-y-auto flex-1 pr-1 space-y-4 py-3">
          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/50 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total Survival
              </span>
              <span className="font-mono text-sm font-black text-cricket-400 mt-1 block">
                {formatSurvivalTime(careerStats?.total_survival_seconds)}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/50 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Avg / Innings
              </span>
              <span className="font-mono text-sm font-black text-white mt-1 block">
                {formatSurvivalTime(careerStats?.avg_survival_seconds)}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700/50 text-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Best Innings
              </span>
              <span className="font-mono text-sm font-black text-amber-400 mt-1 block">
                {formatSurvivalTime(careerStats?.best_single_seconds)}
              </span>
            </div>
          </div>

          {/* Survival Trend Line Chart (Recharts) */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 uppercase tracking-wider">
                <Activity className="w-4 h-4 text-cricket-400" />
                <span>Survival Trend (Mins)</span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                {chartData.length} innings tracked
              </span>
            </div>

            {chartData.length > 1 ? (
              <div className="w-full h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis 
                      dataKey="name" 
                      stroke="#64748b" 
                      fontSize={10} 
                      tickLine={false} 
                    />
                    <YAxis 
                      stroke="#64748b" 
                      fontSize={10} 
                      tickLine={false} 
                      unit="m" 
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          return (
                            <div className="bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs shadow-xl">
                              <p className="font-bold text-white">{data.name} ({data.date})</p>
                              <p className="text-cricket-400 font-mono font-bold mt-0.5">⏱️ {data.formattedTime}</p>
                              {data.bowler && (
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {data.outType} by {data.bowler}
                                </p>
                              )}
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="minutes"
                      stroke="#22c55e"
                      strokeWidth={3}
                      dot={{ fill: '#22c55e', r: 4 }}
                      activeDot={{ r: 6, fill: '#4ade80' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-32 flex items-center justify-center text-xs text-slate-400 italic">
                Play more matches to view the survival trend curve.
              </div>
            )}
          </div>

          {/* Dismissal Split (Bowled vs Caught) */}
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5">
              Favorite Way of Getting Out
            </h4>

            {totalOuts > 0 ? (
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                  <span className="text-red-400">Bowled: {bowledCount} ({bowledPct}%)</span>
                  <span className="text-amber-400">Caught: {caughtCount} ({caughtPct}%)</span>
                </div>
                {/* Visual bar */}
                <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden flex">
                  <div 
                    className="bg-red-500 h-full transition-all"
                    style={{ width: `${bowledPct}%` }}
                  />
                  <div 
                    className="bg-amber-500 h-full transition-all"
                    style={{ width: `${caughtPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No dismissals recorded yet.</p>
            )}
          </div>

          {/* Head-to-Head: Nemesis Bowlers */}
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-2xl p-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-red-400" />
              <span>Nemesis Bowlers (Dismissed By Most)</span>
            </h4>

            <div className="space-y-1.5">
              {nemesisBowlers.map((b, idx) => (
                <div
                  key={b.bowler_id}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-4 font-mono text-[10px] text-slate-400">#{idx + 1}</span>
                    <span className="font-semibold text-white">{b.bowler_name}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-red-400 font-mono">{b.dismissal_count} times</span>
                    <span className="text-[10px] text-slate-400 ml-1.5">
                      ({b.bowled_count}B / {b.caught_count}C)
                    </span>
                  </div>
                </div>
              ))}

              {nemesisBowlers.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-2 italic">
                  No dismissal data available yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 shrink-0">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs active:scale-98 transition-all"
          >
            Close Profile
          </button>
        </div>
      </div>
    </div>
  );
};
