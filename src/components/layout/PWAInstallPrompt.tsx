import React, { useState, useEffect } from 'react';
import { Download, X, Share, PlusSquare } from 'lucide-react';

export const PWAInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    // Check if already dismissed recently
    const dismissedTime = localStorage.getItem('beatout_pwa_dismissed');
    if (dismissedTime && Date.now() - parseInt(dismissedTime) < 1000 * 60 * 60 * 24 * 7) {
      return;
    }

    // Check if running in standalone mode (already installed)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isStandalone) {
      return;
    }

    // Android / Chromium beforeinstallprompt
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Detect iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    const isSafari = /safari/.test(userAgent) && !/chrome|crios|firefox|fxios/.test(userAgent);

    if (isIOSDevice && isSafari && !isStandalone) {
      setIsIOS(true);
      setShowPrompt(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPrompt(false);
      }
      setDeferredPrompt(null);
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem('beatout_pwa_dismissed', Date.now().toString());
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed top-14 left-4 right-4 z-40 max-w-md mx-auto bg-gradient-to-r from-slate-900 to-slate-800 border border-cricket-500/40 shadow-2xl rounded-2xl p-3.5 backdrop-blur-xl animate-in fade-in slide-in-from-top-4 duration-300">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cricket-600/20 border border-cricket-500/30 flex items-center justify-center text-xl shrink-0">
            🏏
          </div>
          <div>
            <h4 className="text-sm font-bold text-white leading-tight">Install BeatOut App</h4>
            <p className="text-xs text-slate-300">Fast offline scoring on the ground</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallClick}
            className="px-3 py-1.5 rounded-xl bg-cricket-600 hover:bg-cricket-500 active:scale-95 text-white text-xs font-bold transition-all shadow-md shadow-cricket-900/30 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
          <button
            onClick={handleDismiss}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg active:scale-90 transition-all"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSGuide && (
        <div className="mt-3 pt-3 border-t border-slate-700/60 text-xs text-slate-300 space-y-1.5">
          <p className="font-semibold text-white">To install on iPhone / iPad:</p>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold">1</span>
            <span>Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-blue-400" /> <b>Share</b> icon in Safari bottom bar</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-5 h-5 rounded-full bg-slate-700 flex items-center justify-center text-[10px] font-bold">2</span>
            <span>Scroll down and tap <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-cricket-400" /> <b>Add to Home Screen</b></span>
          </div>
        </div>
      )}
    </div>
  );
};
