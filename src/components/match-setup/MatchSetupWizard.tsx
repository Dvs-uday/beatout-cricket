import React, { useState, useMemo } from 'react';
import { 
  Play, 
  Shuffle, 
  CheckSquare, 
  Square, 
  ArrowUp, 
  ArrowDown, 
  Search, 
  Calendar, 
  Users, 
  Sparkles,
  Trophy
} from 'lucide-react';
import { useMatchStore } from '../../store/useMatchStore';
import { useAdminStore } from '../../store/useAdminStore';
import { useToast } from '../layout/ToastContainer';

interface MatchSetupWizardProps {
  onMatchStarted: () => void;
  onOpenPinModal: (callback?: () => void) => void;
}

export const MatchSetupWizard: React.FC<MatchSetupWizardProps> = ({
  onMatchStarted,
  onOpenPinModal,
}) => {
  const { players, createMatch, startMatch } = useMatchStore();
  const { isAdmin } = useAdminStore();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [matchDate, setMatchDate] = useState(new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active players from the pool
  const activePool = useMemo(() => {
    return players.filter(p => p.is_active);
  }, [players]);

  // Selected player IDs for today's match (default: select first 12 or all active)
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    return activePool.slice(0, 20).map(p => p.id);
  });

  // Ordered list of selected players
  const [orderedPlayerIds, setOrderedPlayerIds] = useState<string[]>(() => {
    return activePool.slice(0, 20).map(p => p.id);
  });

  // Search filtered pool
  const filteredPool = useMemo(() => {
    return activePool.filter(p =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [activePool, searchQuery]);

  // Toggle selection
  const handleTogglePlayer = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(prev => prev.filter(x => x !== id));
      setOrderedPlayerIds(prev => prev.filter(x => x !== id));
    } else {
      setSelectedIds(prev => [...prev, id]);
      setOrderedPlayerIds(prev => [...prev, id]);
    }
  };

  const handleSelectAll = () => {
    const allIds = activePool.map(p => p.id);
    setSelectedIds(allIds);
    setOrderedPlayerIds(allIds);
  };

  const handleDeselectAll = () => {
    setSelectedIds([]);
    setOrderedPlayerIds([]);
  };

  // Move up in batting order
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    setOrderedPlayerIds(prev => {
      const copy = [...prev];
      const temp = copy[index - 1];
      copy[index - 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Move down in batting order
  const handleMoveDown = (index: number) => {
    if (index === orderedPlayerIds.length - 1) return;
    setOrderedPlayerIds(prev => {
      const copy = [...prev];
      const temp = copy[index + 1];
      copy[index + 1] = copy[index];
      copy[index] = temp;
      return copy;
    });
  };

  // Shuffle batting order
  const handleShuffle = () => {
    setOrderedPlayerIds(prev => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    showToast('Batting order shuffled!', 'info');
  };

  // Submit and start match
  const handleStartNewMatch = async () => {
    if (orderedPlayerIds.length < 2) {
      showToast('Please select at least 2 players for the match', 'warning');
      return;
    }

    const currentTitle = title.trim() || `Weekend Match (${matchDate})`;
    const currentDate = matchDate;
    const currentOrder = [...orderedPlayerIds];

    const executeStart = async () => {
      setIsSubmitting(true);
      try {
        const matchId = await createMatch(
          currentTitle,
          currentDate,
          currentOrder
        );

        if (matchId) {
          await startMatch(matchId);
          showToast('Match and Round 1 started!', 'success');
          onMatchStarted();
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    if (!isAdmin) {
      onOpenPinModal(executeStart);
      return;
    }

    await executeStart();
  };

  return (
    <div className="max-w-md mx-auto px-3 xs:px-4 pt-2.5 xs:pt-3 space-y-4 pb-content-nav select-none">
      {/* Title */}
      <div>
        <h2 className="text-base font-black text-white flex items-center gap-2">
          <Trophy className="w-5 h-5 text-cricket-400" />
          <span>New Match Setup</span>
        </h2>
        <p className="text-xs text-slate-400">Configure squad and batting order for today</p>
      </div>

      {/* Match Info Inputs */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Match Title (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g., Weekend Bash #12, Sunday Derby..."
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
          />
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Match Date
          </label>
          <input
            type="date"
            value={matchDate}
            onChange={e => setMatchDate(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
          />
        </div>
      </div>

      {/* Step 1: Select Today's Players */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
            1. Select Squad ({selectedIds.length} / {activePool.length})
          </label>
          <div className="flex gap-2">
            <button
              onClick={handleSelectAll}
              className="text-[11px] text-cricket-400 hover:underline font-bold"
            >
              Select All
            </button>
            <span className="text-slate-600">•</span>
            <button
              onClick={handleDeselectAll}
              className="text-[11px] text-slate-400 hover:underline font-bold"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Search Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search players..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
          />
        </div>

        {/* Selection Checkbox Grid */}
        <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
          {filteredPool.map(player => {
            const isSelected = selectedIds.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                onClick={() => handleTogglePlayer(player.id)}
                className={`w-full p-2 rounded-xl text-left flex items-center justify-between text-xs transition-all ${
                  isSelected
                    ? 'bg-cricket-950/60 border border-cricket-500/40 text-white font-bold'
                    : 'bg-slate-950/40 border border-slate-800/40 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="truncate">{player.name}</span>
                {isSelected ? (
                  <CheckSquare className="w-4 h-4 text-cricket-400 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Set Batting Order & Shuffle */}
      {orderedPlayerIds.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                2. Batting Order ({orderedPlayerIds.length})
              </label>
              <p className="text-[10px] text-slate-400">Order repeats in every round</p>
            </div>

            <button
              onClick={handleShuffle}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cricket-600/20 hover:bg-cricket-600/30 text-cricket-400 border border-cricket-500/30 text-xs font-bold active:scale-95 transition-all shadow-sm"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle Order</span>
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {orderedPlayerIds.map((playerId, idx) => {
              const player = players.find(p => p.id === playerId);
              return (
                <div
                  key={playerId}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-950/60 border border-slate-800/60 text-xs"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-5 font-mono text-[11px] text-cricket-400 font-bold">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-slate-200 truncate">
                      {player?.name || 'Unknown'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-20 active:scale-90"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === orderedPlayerIds.length - 1}
                      className="p-1 text-slate-400 hover:text-white disabled:opacity-20 active:scale-90"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* START MATCH BUTTON */}
      <button
        onClick={handleStartNewMatch}
        disabled={orderedPlayerIds.length < 2 || isSubmitting}
        className="w-full min-h-[56px] rounded-2xl bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-black text-sm tracking-wider uppercase transition-all active:scale-98 shadow-xl shadow-cricket-900/40 flex items-center justify-center gap-2"
      >
        <Play className="w-5 h-5 fill-white" />
        <span>Start Match & Round 1</span>
      </button>
    </div>
  );
};
