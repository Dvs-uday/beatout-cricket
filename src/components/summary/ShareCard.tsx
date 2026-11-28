import React, { useState } from 'react';
import { Share2, Check, Copy } from 'lucide-react';
import { generateWhatsAppSummary, formatDate } from '../../lib/formatters';
import { useToast } from '../layout/ToastContainer';

interface ShareCardProps {
  matchTitle?: string;
  matchDate: string;
  bestBatsman?: { name: string; time: string };
  bestBowler?: { name: string; wickets: number; bowled: number; caught: number };
  batsmenRankings: { rank: number; name: string; time: string; outBy?: string }[];
  bowlersRankings: { rank: number; name: string; wickets: number; bowled: number; caught: number }[];
}

export const ShareCard: React.FC<ShareCardProps> = ({
  matchTitle,
  matchDate,
  bestBatsman,
  bestBowler,
  batsmenRankings,
  bowlersRankings,
}) => {
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  const handleCopyWhatsApp = () => {
    const text = generateWhatsAppSummary({
      matchTitle,
      matchDate,
      bestBatsman,
      bestBowler,
      batsmenRankings,
      bowlersRankings,
    });

    navigator.clipboard.writeText(text);
    setCopied(true);
    showToast('WhatsApp summary copied to clipboard! Paste directly into your group.', 'success');
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-cricket-500/40 rounded-3xl p-5 shadow-2xl relative overflow-hidden">
      {/* Decorative Brand Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="text-xl">🏏</span>
          <div>
            <h4 className="text-sm font-black text-white tracking-wide">BEATOUT CRICKET</h4>
            <p className="text-[10px] text-slate-400">{formatDate(matchDate)}</p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cricket-600/20 text-cricket-400 border border-cricket-500/30">
          Match Summary
        </span>
      </div>

      {/* Highlights Grid */}
      <div className="grid grid-cols-2 gap-2.5 my-3.5">
        <div className="p-3 rounded-2xl bg-slate-950/70 border border-cricket-500/30 text-center">
          <span className="text-[10px] font-bold text-cricket-400 uppercase tracking-wider block">
            👑 Top Batsman
          </span>
          <p className="text-xs font-black text-white mt-1 truncate">
            {bestBatsman?.name || '—'}
          </p>
          <p className="font-mono text-sm font-black text-cricket-400 mt-0.5">
            {bestBatsman?.time || '—'}
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-slate-950/70 border border-red-500/30 text-center">
          <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider block">
            🎯 Top Bowler
          </span>
          <p className="text-xs font-black text-white mt-1 truncate">
            {bestBowler?.name || '—'}
          </p>
          <p className="font-mono text-sm font-black text-red-400 mt-0.5">
            {bestBowler ? `${bestBowler.wickets} wkts` : '—'}
          </p>
        </div>
      </div>

      {/* Top 5 Batsmen Preview */}
      <div className="space-y-1.5 my-3">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
          Survival Leaderboard
        </span>
        {batsmenRankings.slice(0, 5).map(b => (
          <div key={b.name} className="flex items-center justify-between text-xs py-1 px-2 rounded-lg bg-slate-800/40">
            <span className="font-semibold text-slate-200">
              #{b.rank} {b.name}
            </span>
            <span className="font-mono font-bold text-cricket-400">{b.time}</span>
          </div>
        ))}
      </div>

      {/* Share / Copy WhatsApp Button */}
      <button
        onClick={handleCopyWhatsApp}
        className="w-full min-h-[48px] mt-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-extrabold text-xs tracking-wider uppercase transition-all active:scale-98 shadow-xl shadow-green-950/50 flex items-center justify-center gap-2"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 text-white" />
            <span>Copied to Clipboard!</span>
          </>
        ) : (
          <>
            <Share2 className="w-4 h-4" />
            <span>Copy WhatsApp Summary</span>
          </>
        )}
      </button>
    </div>
  );
};
