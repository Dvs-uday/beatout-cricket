import React, { useState } from 'react';
import { Lock, X, Delete, Check, Loader2 } from 'lucide-react';
import { useAdminStore } from '../../store/useAdminStore';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const { login, isLoading, error, clearError } = useAdminStore();

  if (!isOpen) return null;

  const handleKeyPress = (num: string) => {
    if (pin.length < 6) {
      setPin(prev => prev + num);
      if (error) clearError();
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    if (error) clearError();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pin.length < 4) return;

    const success = await login(pin);
    if (success) {
      setPin('');
      onClose();
      if (onSuccess) onSuccess();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl text-center select-none"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 text-cricket-400">
            <Lock className="w-5 h-5" />
            <h3 className="text-base font-bold text-white">Scorer Unlock</h3>
          </div>
          <button
            onClick={() => {
              setPin('');
              clearError();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg active:scale-90"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mt-3 mb-4">
          Enter your 4-6 digit Admin PIN to manage scoring, squad, and match operations.
        </p>

        {/* PIN Dots Display */}
        <div className="flex justify-center items-center gap-3 my-4">
          {[0, 1, 2, 3, 4, 5].map(idx => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                idx < pin.length
                  ? 'bg-cricket-500 border-cricket-400 scale-110 shadow-[0_0_10px_#22c55e]'
                  : 'bg-slate-800 border-slate-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <div className="mb-4 text-xs font-medium text-red-400 bg-red-950/50 border border-red-800/60 rounded-xl py-2 px-3 animate-in shake">
            {error}
          </div>
        )}

        {/* Numeric keypad (Thumb friendly for phone) */}
        <div className="grid grid-cols-3 gap-2.5 my-2">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
            <button
              key={num}
              type="button"
              disabled={isLoading}
              onClick={() => handleKeyPress(num)}
              className="h-14 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 active:bg-cricket-600 active:text-white text-xl font-bold text-white transition-all active:scale-95 border border-slate-700/40"
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            disabled={isLoading || pin.length === 0}
            onClick={handleDelete}
            className="h-14 rounded-2xl bg-slate-800/50 hover:bg-slate-700/60 active:bg-slate-600 text-slate-300 flex items-center justify-center transition-all active:scale-95 border border-slate-700/30"
          >
            <Delete className="w-6 h-6" />
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => handleKeyPress('0')}
            className="h-14 rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 active:bg-cricket-600 active:text-white text-xl font-bold text-white transition-all active:scale-95 border border-slate-700/40"
          >
            0
          </button>
          <button
            type="button"
            disabled={isLoading || pin.length < 4}
            onClick={() => handleSubmit()}
            className="h-14 rounded-2xl bg-cricket-600 hover:bg-cricket-500 disabled:bg-slate-800 disabled:text-slate-600 text-white flex items-center justify-center transition-all active:scale-95 shadow-lg shadow-cricket-900/30 font-bold"
          >
            {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Check className="w-6 h-6" />}
          </button>
        </div>

        <p className="text-[11px] text-slate-500 mt-3">
          Default seed PIN is <span className="font-mono text-slate-400">1234</span> (change in Admin Settings)
        </p>
      </div>
    </div>
  );
};
