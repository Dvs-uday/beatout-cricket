import React, { useState, useMemo } from 'react';
import { X, Trophy, Target, Award, Clock, Users } from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { formatSurvivalTime } from '../../lib/formatters';

interface RoundSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RoundSummaryModal: React.FC<RoundSummaryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { currentMatch, rounds, matchInnings, matchPlayers } = useMatchStore();

  const [selectedRoundNumber, setSelectedRoundNumber] = useState<number>(
    rounds.length > 0 ? rounds[rounds.length - 1].round_number : 1
  );

  const selectedRound = useMemo(() => {
    return rounds.find(r => r.round_number === selectedRoundNumber) || rounds[rounds.length - 1];
  }, [rounds, selectedRoundNumber]);

  // Innings for selected round
  const roundInningsList = useMemo(() => {
    if (!selectedRound) return [];
    return matchInnings.filter(inn => inn.round_id === selectedRound.id);
  }, [selectedRound, matchInnings]);

  // Batsmen ranked by survival time DESC
  const rankedBatsmen = useMemo(() => {
    return [...roundInningsList]
      .filter(inn => inn.duration_seconds !== null && inn.duration_seconds !== undefined)
      .sort((a, b) => (b.duration_seconds || 0) - (a.duration_seconds || 0));
  }, [roundInningsList]);

  // Best Batsman of the Round
  const bestBatsman = rankedBatsmen.length > 0 ? rankedBatsmen[0] : null;

  // Bowlers ranked by wickets in this round
  const rankedBowlers = useMemo(() => {
    const map = new Map<string, { player_id: string; name: string; wickets: number; bowled: number; caught: number }>();

    roundInningsList.forEach(inn => {
      if (inn.bowler_id && inn.out_type) {
        const existing = map.get(inn.bowler_id) || {
          player_id: inn.bowler_id,
          name: inn.bowler_name || 'Bowler',
          wickets: 0,
          bowled: 0,
          caught: 0,
        };
        existing.wickets += 1;
        if (inn.out_type === 'bowled') existing.bowled += 1;
        if (inn.out_type === 'caught') existing.caught += 1;
        map.set(inn.bowler_id, existing);
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (b.wickets !== a.wickets) return b.wickets - a.wickets;
      return b.bowled - a.bowled; // tie-breaker
    });
  }, [roundInningsList]);

  // Best Bowler of the Round
  const bestBowler = rankedBowlers.length > 0 ? rankedBowlers[0] : null;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-extrabold text-white">Round Summary</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Round Switcher Tabs */}
        {rounds.length > 1 && (
          <div className="flex gap-2 overflow-x-auto py-2.5 border-b border-slate-800/80 shrink-0">
            {rounds.map(r => (
              <button
                key={r.id}
                onClick={() => setSelectedRoundNumber(r.round_number)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                  selectedRoundNumber === r.round_number
                    ? 'bg-cricket-600 text-white shadow-md'
                    : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Round {r.round_number}
              </button>
            ))}
          </div>
        )}

        {/* Content Area */}
        <div className="overflow-y-auto flex-1 pr-1 space-y-4 py-3">
          {/* Highlights Grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Best Batsman Highlight */}
            <div className="bg-gradient-to-br from-cricket-950 to-slate-900 border border-cricket-600/40 rounded-2xl p-3 text-center">
              <span className="text-[10px] font-bold text-cricket-400 uppercase tracking-wider block">
                👑 Best Batsman
              </span>
              <p className="text-sm font-black text-white mt-1 truncate">
                {bestBatsman?.batsman_name || '—'}
              </p>
              <div className="font-mono text-base font-black text-cricket-400 mt-0.5">
                {formatSurvivalTime(bestBatsman?.duration_seconds)}
              </div>
            </div>

            {/* Best Bowler Highlight */}
            <div className="bg-gradient-to-br from-red-950/60 to-slate-900 border border-red-700/40 rounded-2xl p-3 text-center">
              <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider block">
                🎯 Best Bowler
              </span>
              <p className="text-sm font-black text-white mt-1 truncate">
                {bestBowler?.name || '—'}
              </p>
              <div className="text-sm font-black text-white mt-0.5">
                {bestBowler ? `${bestBowler.wickets} wkts` : '—'}
                {bestBowler && (
                  <span className="text-[11px] text-slate-400 ml-1 font-normal">
                    ({bestBowler.bowled}B / {bestBowler.caught}C)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Batsmen Survival Standings */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>Batsman Survival Rankings</span>
              <span>Time</span>
            </h4>
            <div className="space-y-1.5">
              {rankedBatsmen.map((b, idx) => (
                <div
                  key={b.id}
                  className={`flex items-center justify-between p-2.5 rounded-xl text-xs border ${
                    idx === 0
                      ? 'bg-cricket-950/80 border-cricket-500/60 text-white'
                      : 'bg-slate-800/40 border-slate-700/40 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2">
                    <span className={`w-5 font-mono text-[11px] font-black ${
                      idx === 0 ? 'text-amber-400' : 'text-slate-400'
                    }`}>
                      #{idx + 1}
                    </span>
                    <span className="font-semibold truncate">{b.batsman_name}</span>
                    {b.is_not_out ? (
                      <span className="text-[10px] font-bold text-amber-400 bg-amber-950/80 px-1.5 rounded">
                        not out
                      </span>
                    ) : b.bowler_name && (
                      <span className="text-[10px] text-slate-400 truncate">
                        ({b.out_type} by {b.bowler_name})
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-bold text-cricket-400 shrink-0">
                    {formatSurvivalTime(b.duration_seconds)}
                  </span>
                </div>
              ))}

              {rankedBatsmen.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4 italic">
                  No completed innings in this round yet.
                </p>
              )}
            </div>
          </div>

          {/* Bowlers Standings */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Bowler Wicket Haul
            </h4>
            <div className="space-y-1.5">
              {rankedBowlers.map((bw, idx) => (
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

              {rankedBowlers.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4 italic">
                  No wickets recorded in this round yet.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 shrink-0">
          <button
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs active:scale-98 transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
