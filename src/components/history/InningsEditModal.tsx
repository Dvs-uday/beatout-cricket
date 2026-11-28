import React, { useState } from 'react';
import { X, Edit3, Trash2, Check, AlertTriangle } from 'lucide-react';
import { Innings, Player, DismissalType } from '../../types';
import { callRpc } from '../../lib/supabase';
import { useAdminStore } from '../../store/useAdminStore';
import { useToast } from '../layout/ToastContainer';
import { formatSurvivalTime } from '../../lib/formatters';

interface InningsEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  innings: Innings;
  availableBowlers: Player[];
  onSuccess: () => void;
}

export const InningsEditModal: React.FC<InningsEditModalProps> = ({
  isOpen,
  onClose,
  innings,
  availableBowlers,
  onSuccess,
}) => {
  const { pin } = useAdminStore();
  const { showToast } = useToast();

  const [bowlerId, setBowlerId] = useState<string>(innings.bowler_id || '');
  const [outType, setOutType] = useState<DismissalType>(innings.out_type || 'bowled');
  const [durationSeconds, setDurationSeconds] = useState<number>(innings.duration_seconds || 0);
  const [note, setNote] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) {
      showToast('Admin PIN required', 'error');
      return;
    }

    if (!note.trim()) {
      showToast('Please provide an audit note describing the reason for edit', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await callRpc('edit_innings', {
        p_pin: pin,
        p_innings_id: innings.id,
        p_bowler_id: bowlerId || null,
        p_out_type: outType,
        p_duration_seconds: durationSeconds,
        p_note: note.trim()
      });

      if (error) {
        showToast(error.message, 'error');
      } else {
        showToast('Innings updated and logged to audit trail!', 'success');
        onSuccess();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!pin) return;
    if (!note.trim()) {
      showToast('Please provide an audit note describing the reason for deletion', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await callRpc('delete_innings', {
        p_pin: pin,
        p_innings_id: innings.id,
        p_note: note.trim()
      });

      if (error) {
        showToast(error.message, 'error');
      } else {
        showToast('Innings deleted and logged to audit trail!', 'info');
        onSuccess();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-cricket-400">
            <Edit3 className="w-5 h-5" />
            <h3 className="text-base font-extrabold text-white">Edit Innings Record</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto flex-1 pr-1 space-y-3.5 py-3">
          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-xs text-slate-300">
            Batsman: <b className="text-white">{innings.batsman_name || 'Batsman'}</b>
          </div>

          {/* Dismissal Type */}
          <div>
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Dismissal Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOutType('bowled')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  outType === 'bowled'
                    ? 'bg-red-950 border-red-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                🎯 BOWLED
              </button>
              <button
                type="button"
                onClick={() => setOutType('caught')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                  outType === 'caught'
                    ? 'bg-amber-950 border-amber-500 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                🧤 CAUGHT
              </button>
            </div>
          </div>

          {/* Bowler Selection */}
          <div>
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Credited Bowler
            </label>
            <select
              value={bowlerId}
              onChange={e => setBowlerId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500"
            >
              <option value="">Select Bowler...</option>
              {availableBowlers
                .filter(b => b.id !== innings.batsman_id)
                .map(b => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
            </select>
          </div>

          {/* Duration Seconds */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Survival Duration (Seconds)
              </label>
              <span className="font-mono text-xs font-bold text-cricket-400">
                {formatSurvivalTime(durationSeconds)}
              </span>
            </div>
            <input
              type="number"
              min="0"
              value={durationSeconds}
              onChange={e => setDurationSeconds(parseInt(e.target.value) || 0)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cricket-500 font-mono"
            />
          </div>

          {/* Audit Note (Required) */}
          <div>
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
              Audit Note (Reason for change) *
            </label>
            <input
              type="text"
              placeholder="e.g. Scorer misclicked bowler name during play"
              value={note}
              onChange={e => setNote(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cricket-500"
              required
            />
          </div>

          {/* Action buttons */}
          <div className="pt-2 flex gap-2">
            <button
              type="submit"
              disabled={isSubmitting || !note.trim()}
              className="flex-1 py-3 rounded-xl bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 text-white font-bold text-xs active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Save Corrections</span>
            </button>

            <button
              type="button"
              onClick={handleDelete}
              disabled={isSubmitting || !note.trim()}
              className="px-4 py-3 rounded-xl bg-red-950 hover:bg-red-900 border border-red-800 text-red-300 font-bold text-xs active:scale-95 transition-all flex items-center justify-center gap-1.5"
              title="Delete this innings record"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
