import { useState, useMemo, useEffect } from 'react';
import { X, Minus, Search, Play, Pause, Volume2, VolumeX, Loader2, AlertCircle, RefreshCw, Radio, Heart, Share2 } from 'lucide-react';
import { useRadio } from '@/contexts/RadioContext';
import AudioVisualizer from '@/components/radio/AudioVisualizer';
import ShareSheet from '@/components/radio/ShareSheet';
import { nativeShareStation } from '@/lib/radioShare';
import type { RadioStation } from '@/data/radioStations';

export default function RadioPanel() {
  const {
    panelOpen,
    minimizePanel,
    dismissPlayer,
    currentStation,
    isPlaying,
    isBuffering,
    error,
    volume,
    isMuted,
    play,
    pause,
    setVolume,
    toggleMute,
    retry,
    favorites,
    toggleFavoriteStation,
    isFavorite,
    flashingId,
    stations,
    countries,
    catalogLoading,
    ensureCatalogLoaded,
  } = useRadio();
  const [search, setSearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');
  const [shareTarget, setShareTarget] = useState<RadioStation | null>(null);

  useEffect(() => {
    if (!panelOpen || stations.length > 0) return;
    void ensureCatalogLoaded();
  }, [ensureCatalogLoaded, panelOpen, stations.length]);

  const handleShare = async (e: React.MouseEvent, station: RadioStation) => {
    e.stopPropagation();
    const used = await nativeShareStation(station);
    if (!used) setShareTarget(station);
  };

  const filtered = useMemo(() => {
    let list = stations;
    if (activeTab === 'favorites') {
      list = list.filter((s) => favorites.includes(s.id));
    } else if (selectedCountry) {
      list = list.filter((s) => s.country === selectedCountry);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((s) => s.name.toLowerCase().includes(q) || s.city.toLowerCase().includes(q) || s.country.toLowerCase().includes(q));
    }
    return list;
  }, [activeTab, favorites, search, selectedCountry, stations]);

  if (!panelOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] z-[998]" onClick={minimizePanel} />

      <div className="fixed bottom-0 left-0 right-0 z-[999] bg-card/98 backdrop-blur-xl border-t border-white/10 rounded-t-[28px] shadow-[0_-16px_60px_rgba(0,0,0,0.35)] animate-in slide-in-from-bottom duration-300 h-[72vh] sm:h-[68vh] max-h-[86vh] flex flex-col overflow-hidden" dir="rtl">
        <div className="px-4 pt-3 pb-2 border-b border-border/70 shrink-0 bg-gradient-to-b from-destructive/8 to-transparent">
          <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-muted-foreground/25" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-destructive/15 text-destructive flex items-center justify-center shadow-sm shrink-0">
                <Radio className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-arabic font-extrabold text-lg text-card-foreground">راديو مباشر</h2>
                <p className="text-xs text-muted-foreground">تجربة حديثة وسريعة مثل تطبيقات البث العالمية</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-full">{stations.length || '…'} محطة</span>
              <button
                onClick={minimizePanel}
                className="w-10 h-10 rounded-full bg-muted hover:bg-muted/80 transition-colors flex items-center justify-center"
                aria-label="تصغير المشغل"
                title="تصغير إلى Mini Player"
              >
                <Minus className="w-4.5 h-4.5" />
              </button>
              <button
                onClick={dismissPlayer}
                className="w-10 h-10 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors flex items-center justify-center"
                aria-label="إغلاق المشغل"
                title="إغلاق كامل"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
        </div>

        {currentStation && (
          <div className="px-4 py-3 border-b border-border/70 shrink-0 bg-[linear-gradient(135deg,rgba(220,38,38,0.14),rgba(239,68,68,0.04),transparent)]">
            <div className="rounded-2xl border border-white/10 bg-card/70 shadow-sm p-3.5">
              <div className="flex items-center gap-3">
                <button onClick={() => isPlaying ? pause() : play(currentStation)} className="w-11 h-11 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shrink-0 shadow-sm">
                  {isBuffering ? <Loader2 className="w-4 h-4 animate-spin" /> : isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 mr-[-2px]" />}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-arabic font-extrabold text-sm truncate text-card-foreground">{currentStation.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{currentStation.country} • {currentStation.city}</p>
                  <AudioVisualizer isPlaying={isPlaying} />
                </div>
                {error && (
                  <button onClick={retry} className="flex items-center gap-1 text-xs text-destructive hover:underline shrink-0">
                    <RefreshCw className="w-3 h-3" /> إعادة
                  </button>
                )}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={() => toggleFavoriteStation(currentStation.id)}
                  className="w-9 h-9 rounded-full hover:bg-muted transition-colors flex items-center justify-center shrink-0"
                  aria-label="إضافة للمفضلة"
                >
                  <Heart className={`w-4 h-4 transition-colors ${isFavorite(currentStation.id) ? 'fill-destructive text-destructive' : 'text-muted-foreground'}`} />
                </button>
                <button onClick={toggleMute} className="w-9 h-9 rounded-full hover:bg-muted transition-colors flex items-center justify-center shrink-0" aria-label="كتم الصوت">
                  {isMuted ? <VolumeX className="w-4 h-4 text-muted-foreground" /> : <Volume2 className="w-4 h-4 text-muted-foreground" />}
                </button>
                <input type="range" min="0" max="1" step="0.05" value={isMuted ? 0 : volume} onChange={e => setVolume(parseFloat(e.target.value))} className="flex-1 h-1 accent-destructive" dir="ltr" />
                <button
                  onClick={minimizePanel}
                  className="px-3 py-2 rounded-xl bg-muted hover:bg-muted/80 transition-colors text-xs font-arabic font-bold shrink-0"
                >
                  Mini Player
                </button>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 px-4 py-2 bg-destructive/5 text-destructive text-xs shrink-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2 px-4 pt-3 shrink-0">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-4 py-2 rounded-xl text-xs font-arabic font-extrabold transition-colors ${activeTab === 'all' ? 'bg-destructive text-destructive-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            جميع المحطات
          </button>
          <button
            onClick={() => setActiveTab('favorites')}
            className={`px-4 py-2 rounded-xl text-xs font-arabic font-extrabold transition-colors flex items-center gap-1.5 ${activeTab === 'favorites' ? 'bg-destructive text-destructive-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            <Heart className="w-3.5 h-3.5" />
            المفضلات
            {favorites.length > 0 && (
              <span className="text-[10px] bg-card/20 px-1.5 py-0.5 rounded-full">{favorites.length}</span>
            )}
          </button>
        </div>

        <div className="flex gap-2 px-4 py-3 border-b border-border/70 shrink-0">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="بحث بالاسم أو الدولة أو المدينة..."
              className="w-full bg-muted rounded-2xl pr-10 pl-3 py-3 text-sm outline-none text-card-foreground placeholder:text-muted-foreground font-arabic"
            />
          </div>
          {activeTab === 'all' && (
            <select
              value={selectedCountry}
              onChange={e => setSelectedCountry(e.target.value)}
              className="bg-muted rounded-2xl px-3 py-3 text-sm outline-none text-card-foreground font-arabic min-w-[120px]"
            >
              <option value="">كل الدول</option>
              {countries.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          {catalogLoading && stations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="w-6 h-6 mb-2 animate-spin" />
              <p className="font-arabic text-sm">جاري تحميل المحطات...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Radio className="w-8 h-8 mb-2 opacity-50" />
              <p className="font-arabic text-sm">{activeTab === 'favorites' ? 'لا توجد محطات مفضلة بعد' : 'لا توجد نتائج'}</p>
            </div>
          ) : (
            <div className="divide-y divide-border/70 px-2 pb-3">
              {filtered.map(station => {
                const isActive = currentStation?.id === station.id;
                const isThisPlaying = isActive && isPlaying;
                const isFlashing = flashingId === station.id;
                return (
                  <div key={station.id} className={`mx-2 mt-2 flex items-center gap-3 rounded-2xl px-3 py-3 transition-all hover:bg-muted/60 ${isActive ? 'bg-destructive/7 border border-destructive/20' : 'bg-transparent'} ${isFlashing ? 'radio-flash' : ''}`}>
                    <button
                      onClick={() => isThisPlaying ? pause() : play(station)}
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isActive ? 'bg-destructive text-destructive-foreground shadow-sm' : 'bg-muted text-muted-foreground'}`}
                    >
                      {isActive && isBuffering ? <Loader2 className="w-4 h-4 animate-spin" /> : isThisPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 mr-[-2px]" />}
                    </button>
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => isThisPlaying ? pause() : play(station)}>
                      <p className={`font-arabic text-sm font-extrabold truncate ${isActive ? 'text-destructive' : 'text-card-foreground'}`}>{station.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{station.country} • {station.city}</p>
                    </div>
                    <button
                      onClick={(e) => handleShare(e, station)}
                      className="p-2 rounded-full hover:bg-muted transition-colors shrink-0"
                      aria-label="مشاركة"
                    >
                      <Share2 className="w-4 h-4 text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => toggleFavoriteStation(station.id)}
                      className="p-2 rounded-full hover:bg-muted transition-colors shrink-0"
                      aria-label="مفضلة"
                    >
                      <Heart className={`w-4 h-4 transition-colors ${isFavorite(station.id) ? 'fill-destructive text-destructive' : 'text-muted-foreground'}`} />
                    </button>
                    {isThisPlaying && (
                      <div className="flex gap-0.5 items-end h-4 shrink-0">
                        <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '60%' }} />
                        <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '100%', animationDelay: '0.2s' }} />
                        <span className="w-1 bg-destructive rounded-full animate-pulse" style={{ height: '40%', animationDelay: '0.4s' }} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {shareTarget && <ShareSheet station={shareTarget} onClose={() => setShareTarget(null)} />}
    </>
  );
}
