import React, { useState, useMemo } from 'react';
import { X, Search, Check, ShieldAlert, Target } from 'lucide-react';
import { MatchPlayer, DismissalType } from '../../types';

interface OutModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBatsmanId: string;
  currentBatsmanName: string;
  availableBowlers: (MatchPlayer & { player_name: string })[];
  onConfirmOut: (bowlerId: string, outType: DismissalType) => Promise<void>;
}

export const OutModal: React.FC<OutModalProps> = ({
  isOpen,
  onClose,
  currentBatsmanId,
  currentBatsmanName,
  availableBowlers,
  onConfirmOut,
}) => {
  const [selectedBowlerId, setSelectedBowlerId] = useState<string | null>(null);
  const [outType, setOutType] = useState<DismissalType>('bowled');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter bowlers: cannot be the batsman himself, must be present
  const filteredBowlers = useMemo(() => {
    return availableBowlers
      .filter(p => p.player_id !== currentBatsmanId && p.is_present)
      .filter(p => p.player_name.toLowerCase().includes(searchQuery.toLowerCase().trim()));
  }, [availableBowlers, currentBatsmanId, searchQuery]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!selectedBowlerId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirmOut(selectedBowlerId, outType);
      setSelectedBowlerId(null);
      setSearchQuery('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
              <h3 className="text-base font-extrabold text-white">Record Wicket (OUT)</h3>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Dismissed: <b className="text-cricket-400">{currentBatsmanName}</b>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Dismissal Type Selection (BOWLED or CAUGHT) */}
        <div className="mt-4 shrink-0">
          <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
            1. Select Dismissal Type
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setOutType('bowled')}
              className={`min-h-[56px] rounded-2xl p-3 flex items-center justify-center gap-2.5 font-black text-sm tracking-wide transition-all active:scale-95 border-2 ${
                outType === 'bowled'
                  ? 'bg-red-950/80 text-white border-red-500 shadow-lg shadow-red-950/50'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white'
              }`}
            >
              <span className="text-xl">🎯</span>
              <span>BOWLED</span>
            </button>

            <button
              type="button"
              onClick={() => setOutType('caught')}
              className={`min-h-[56px] rounded-2xl p-3 flex items-center justify-center gap-2.5 font-black text-sm tracking-wide transition-all active:scale-95 border-2 ${
                outType === 'caught'
                  ? 'bg-amber-950/80 text-white border-amber-500 shadow-lg shadow-amber-950/50'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700/60 hover:text-white'
              }`}
            >
              <span className="text-xl">🧤</span>
              <span>CAUGHT</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 italic">
            *Bowler receives wicket credit for both Bowled and Caught.
          </p>
        </div>

        {/* Step 2: Search and Select Bowler */}
        <div className="mt-4 flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-2">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              2. Select Credited Bowler ({filteredBowlers.length})
            </label>
            {selectedBowlerId && (
              <span className="text-xs text-cricket-400 font-bold">
                Selected: {availableBowlers.find(b => b.player_id === selectedBowlerId)?.player_name}
              </span>
            )}
          </div>

          {/* Quick Search */}
          <div className="relative mb-3 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search bowler name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-slate-800/90 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {/* Bowler Grid / List */}
          <div className="overflow-y-auto flex-1 pr-1 grid grid-cols-2 gap-2 max-h-56">
            {filteredBowlers.map(bowler => {
              const isSelected = selectedBowlerId === bowler.player_id;
              return (
                <button
                  key={bowler.player_id}
                  type="button"
                  onClick={() => setSelectedBowlerId(bowler.player_id)}
                  className={`min-h-[50px] p-2.5 rounded-xl text-left flex items-center justify-between gap-2 border transition-all active:scale-95 ${
                    isSelected
                      ? 'bg-cricket-600 text-white border-cricket-400 shadow-md font-bold'
                      : 'bg-slate-800/60 text-slate-200 border-slate-700/50 hover:bg-slate-700/60'
                  }`}
                >
                  <span className="text-xs truncate">{bowler.player_name}</span>
                  {isSelected && <Check className="w-4 h-4 shrink-0 text-white" />}
                </button>
              );
            })}
            {filteredBowlers.length === 0 && (
              <div className="col-span-2 text-center py-6 text-slate-400 text-xs">
                No bowlers found matching "{searchQuery}"
              </div>
            )}
          </div>
        </div>

        {/* Confirm Footer */}
        <div className="pt-4 mt-3 border-t border-slate-800 shrink-0">
          <button
            type="button"
            disabled={!selectedBowlerId || isSubmitting}
            onClick={handleConfirm}
            className="w-full min-h-[54px] rounded-2xl bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-black text-sm tracking-wider uppercase transition-all active:scale-98 shadow-xl shadow-red-950/50 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <span>Saving Out...</span>
            ) : (
              <>
                <Target className="w-5 h-5" />
                <span>Confirm Out ({outType.toUpperCase()})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
