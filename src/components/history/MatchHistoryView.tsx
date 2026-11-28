import React, { useState, useEffect } from 'react';
import { 
  History, 
  Calendar, 
  Trophy, 
  ChevronRight, 
  Clock, 
  Edit3, 
  Eye,
  CheckCircle2
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAdminStore } from '../../store/useAdminStore';
import { useMatchStore } from '../../store/useMatchStore';
import { formatDate, formatSurvivalTime } from '../../lib/formatters';
import { InningsEditModal } from './InningsEditModal';
import { Match, Innings, Player } from '../../types';

interface MatchHistoryViewProps {
  onSelectMatchSummary: (matchId: string) => void;
  onOpenPinModal: (callback?: () => void) => void;
}

export const MatchHistoryView: React.FC<MatchHistoryViewProps> = ({
  onSelectMatchSummary,
  onOpenPinModal,
}) => {
  const { isAdmin } = useAdminStore();
  const { players } = useMatchStore();

  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [matchInnings, setMatchInnings] = useState<Innings[]>([]);
  const [editingInnings, setEditingInnings] = useState<Innings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMatches = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .order('match_date', { ascending: false });

      if (error) throw error;
      setMatches(data || []);
    } catch (err) {
      console.warn('Failed to load matches:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
  }, []);

  const handleOpenMatchDetails = async (m: Match) => {
    setSelectedMatch(m);
    try {
      const { data } = await supabase
        .from('v_innings_detailed')
        .select('*')
        .eq('match_id', m.id)
        .order('sequence_no', { ascending: true });

      setMatchInnings(data || []);
    } catch (err) {
      console.warn('Failed to load match innings:', err);
    }
  };

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-4 pb-content-nav select-none">
      {/* Header */}
      <div>
        <h2 className="text-base font-black text-white flex items-center gap-2">
          <History className="w-5 h-5 text-cricket-400" />
          <span>Match History & Archives</span>
        </h2>
        <p className="text-xs text-slate-400">Past casual cricket matches and scorecard edits</p>
      </div>

      {/* Match Cards List */}
      {!selectedMatch ? (
        <div className="space-y-2">
          {matches.map(m => (
            <div
              key={m.id}
              onClick={() => handleOpenMatchDetails(m)}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cricket-500/50 cursor-pointer active:scale-98 transition-all flex items-center justify-between group"
            >
              <div className="space-y-1 truncate pr-2">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-400">
                    {formatDate(m.match_date)}
                  </span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-bold ${
                    m.status === 'live'
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-slate-800 text-slate-400'
                  }`}>
                    {m.status.toUpperCase()}
                  </span>
                </div>
                <h3 className="font-extrabold text-sm text-white truncate group-hover:text-cricket-400 transition-colors">
                  {m.title || 'Casual Match'}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectMatchSummary(m.id);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 flex items-center gap-1 active:scale-95"
                >
                  <Eye className="w-3.5 h-3.5 text-cricket-400" />
                  <span>Summary</span>
                </button>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-white" />
              </div>
            </div>
          ))}

          {!isLoading && matches.length === 0 && (
            <div className="p-8 text-center text-slate-400 text-xs">
              No recorded matches found. Start a new match in the Setup tab!
            </div>
          )}
        </div>
      ) : (
        /* Detailed Match View with Innings Editor for Scorer Admin */
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <button
              onClick={() => setSelectedMatch(null)}
              className="text-xs text-cricket-400 hover:underline font-bold"
            >
              ← Back to Match List
            </button>
            <span className="text-xs text-slate-400 font-mono">
              {formatDate(selectedMatch.match_date)}
            </span>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <h3 className="text-base font-extrabold text-white">{selectedMatch.title || 'Casual Match'}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {matchInnings.length} Innings recorded across rounds
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider px-1">
              <span>All Recorded Innings</span>
              {isAdmin && <span className="text-cricket-400 font-normal">*Tap edit to correct</span>}
            </div>

            {matchInnings.map(inn => (
              <div
                key={inn.id}
                className="p-3 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center justify-between text-xs"
              >
                <div className="truncate pr-2">
                  <div className="font-bold text-white truncate">
                    Round {inn.sequence_no ? Math.ceil(inn.sequence_no / 10) : ''} • {inn.batsman_name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {inn.is_not_out ? (
                      <span className="text-amber-400 font-bold">Not Out</span>
                    ) : (
                      <span>{inn.out_type} by <b className="text-slate-300">{inn.bowler_name || 'Bowler'}</b></span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-cricket-400">
                    {formatSurvivalTime(inn.duration_seconds)}
                  </span>
                  {isAdmin ? (
                    <button
                      onClick={() => setEditingInnings(inn)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 active:scale-90"
                      title="Edit this record"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-cricket-400" />
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Innings Edit Modal */}
      {editingInnings && (
        <InningsEditModal
          isOpen={Boolean(editingInnings)}
          onClose={() => setEditingInnings(null)}
          innings={editingInnings}
          availableBowlers={players}
          onSuccess={() => {
            if (selectedMatch) handleOpenMatchDetails(selectedMatch);
          }}
        />
      )}
    </div>
  );
};
