import { useRadio } from '@/contexts/RadioContext';
import { Volume2, VolumeX, Play, Pause, Radio, Loader2, ChevronUp, X } from 'lucide-react';

export default function MiniPlayer() {
  const {
    currentStation,
    isPlaying,
    isBuffering,
    togglePlay,
    openPanel,
    panelOpen,
    volume,
    setVolume,
    isMuted,
    toggleMute,
    dismissPlayer,
  } = useRadio();

  if (!currentStation || panelOpen) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[997] px-3 pb-[max(12px,env(safe-area-inset-bottom))]" dir="rtl">
      <div className="mx-auto max-w-4xl rounded-2xl border border-white/10 bg-card/92 backdrop-blur-xl shadow-[0_14px_38px_rgba(0,0,0,0.28)] animate-in slide-in-from-bottom duration-200 overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-destructive/70 via-destructive to-destructive/70" />
        <div className="flex items-center gap-3 px-3 py-2.5">
          <button
            onClick={togglePlay}
            className="w-11 h-11 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shrink-0 hover:bg-destructive/90 transition-colors shadow-sm"
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
          >
            {isBuffering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 mr-[-2px]" />
            )}
          </button>

          <div className="flex-1 min-w-0" onClick={openPanel} role="button" tabIndex={0}>
            <div className="flex items-center gap-2 mb-0.5">
              <Radio className="w-3.5 h-3.5 text-destructive shrink-0" />
              <p className="font-arabic font-extrabold text-sm truncate text-card-foreground">{currentStation.name}</p>
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {currentStation.country} • {currentStation.city}
            </p>
          </div>

          {isPlaying && (
            <div className="flex gap-0.5 items-end h-4 shrink-0">
              <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '60%' }} />
              <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '100%', animationDelay: '0.2s' }} />
              <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '40%', animationDelay: '0.4s' }} />
            </div>
          )}

          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <button onClick={toggleMute} className="p-1 text-muted-foreground hover:text-card-foreground">
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range" min="0" max="1" step="0.05"
              value={isMuted ? 0 : volume}
              onChange={e => setVolume(parseFloat(e.target.value))}
              className="w-16 h-1 accent-destructive" dir="ltr"
            />
          </div>

          <button onClick={openPanel} className="p-2 rounded-xl hover:bg-muted transition-colors shrink-0" aria-label="تكبير المشغل">
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          </button>
          <button onClick={dismissPlayer} className="p-2 rounded-xl hover:bg-muted transition-colors shrink-0" aria-label="إغلاق المشغل">
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
}
