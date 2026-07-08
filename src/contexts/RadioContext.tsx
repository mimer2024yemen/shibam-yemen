import { createContext, useContext, useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import type { RadioStation } from '@/data/radioStations';
import { getFavorites, toggleFavorite } from '@/lib/radioFavorites';
import { trackRadioHeartbeat } from '@/lib/analytics';

interface RadioState {
  currentStation: RadioStation | null;
  isPlaying: boolean;
  isBuffering: boolean;
  error: string | null;
  volume: number;
  isMuted: boolean;
  panelOpen: boolean;
  favorites: number[];
  flashingId: number | null;
}

interface RadioContextType extends RadioState {
  stations: RadioStation[];
  countries: string[];
  catalogReady: boolean;
  catalogLoading: boolean;
  ensureCatalogLoaded: () => Promise<RadioStation[]>;
  play: (station: RadioStation) => void;
  pause: () => void;
  togglePlay: () => void;
  playNext: () => void;
  playPrevious: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  retry: () => void;
  openPanel: () => void;
  closePanel: () => void;
  minimizePanel: () => void;
  dismissPlayer: () => void;
  toggleFavoriteStation: (id: number) => void;
  isFavorite: (id: number) => boolean;
  flashStation: (id: number) => void;
}

const RadioContext = createContext<RadioContextType | null>(null);

export function useRadio() {
  const ctx = useContext(RadioContext);
  if (!ctx) throw new Error('useRadio must be used within RadioProvider');
  return ctx;
}

const LS_STATION = 'radio_last_station';
const LS_VOLUME = 'radio_volume';
const LS_MUTED = 'radio_muted';

type RadioCatalogModule = typeof import('@/data/radioStations');

function updateMediaSession(station: RadioStation | null, playing: boolean) {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !station) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: station.name,
    artist: `${station.country} • ${station.city}`,
    album: 'شبام اليمن - راديو مباشر',
  });
  navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
}

function clearMediaSession() {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = 'none';
}

function readStoredStation(): RadioStation | null {
  try {
    const raw = localStorage.getItem(LS_STATION);
    if (!raw) return null;
    return JSON.parse(raw) as RadioStation;
  } catch {
    return null;
  }
}

export function RadioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const catalogPromiseRef = useRef<Promise<RadioCatalogModule> | null>(null);
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [state, setState] = useState<RadioState>({
    currentStation: readStoredStation(),
    isPlaying: false,
    isBuffering: false,
    error: null,
    volume: parseFloat(localStorage.getItem(LS_VOLUME) || '0.7'),
    isMuted: localStorage.getItem(LS_MUTED) === 'true',
    panelOpen: false,
    favorites: getFavorites(),
    flashingId: null,
  });

  const ensureCatalogLoaded = useCallback(async () => {
    if (stations.length > 0) return stations;
    if (!catalogPromiseRef.current) {
      setCatalogLoading(true);
      catalogPromiseRef.current = import('@/data/radioStations');
    }

    const mod = await catalogPromiseRef.current;
    setStations((prev) => (prev.length > 0 ? prev : mod.radioStations));
    setCountries((prev) => (prev.length > 0 ? prev : mod.radioCountries));
    setCatalogLoading(false);
    return mod.radioStations;
  }, [stations]);

  const playStation = useCallback((station: RadioStation) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = station.stream_url;
    audio.volume = state.isMuted ? 0 : state.volume;
    audio.play().catch(() => {});
    setState((s) => ({ ...s, currentStation: station, isBuffering: true, error: null }));
    try {
      localStorage.setItem(LS_STATION, JSON.stringify(station));
    } catch {}
  }, [state.volume, state.isMuted]);

  const playFromOffset = useCallback((offset: number) => {
    if (!state.currentStation) return;
    const list = stations;
    if (list.length === 0) return;
    const idx = list.findIndex((s) => s.id === state.currentStation?.id);
    const fallbackIndex = idx >= 0 ? idx : 0;
    playStation(list[(fallbackIndex + offset + list.length) % list.length]);
  }, [playStation, state.currentStation, stations]);

  const playNext = useCallback(() => playFromOffset(1), [playFromOffset]);
  const playPrevious = useCallback(() => playFromOffset(-1), [playFromOffset]);
  const pause = useCallback(() => { audioRef.current?.pause(); }, []);

  const openPanel = useCallback(() => {
    setState((s) => ({ ...s, panelOpen: true }));
    void ensureCatalogLoaded();
  }, [ensureCatalogLoaded]);

  const closePanel = useCallback(() => setState((s) => ({ ...s, panelOpen: false })), []);
  const minimizePanel = closePanel;

  const dismissPlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }

    try {
      localStorage.removeItem(LS_STATION);
    } catch {}

    clearMediaSession();
    setState((s) => ({
      ...s,
      currentStation: null,
      isPlaying: false,
      isBuffering: false,
      error: null,
      panelOpen: false,
    }));
  }, []);

  const togglePlay = useCallback(() => {
    if (state.isPlaying) {
      pause();
      return;
    }
    if (state.currentStation) {
      playStation(state.currentStation);
      return;
    }
    void ensureCatalogLoaded().then((loadedStations) => {
      if (loadedStations[0]) playStation(loadedStations[0]);
    });
  }, [ensureCatalogLoaded, pause, playStation, state.currentStation, state.isPlaying]);

  const setVolume = useCallback((v: number) => {
    setState((s) => ({ ...s, volume: v, isMuted: false }));
  }, []);

  const toggleMute = useCallback(() => {
    setState((s) => ({ ...s, isMuted: !s.isMuted }));
  }, []);

  const retry = useCallback(() => {
    if (state.currentStation) playStation(state.currentStation);
  }, [state.currentStation, playStation]);

  const toggleFavoriteStation = useCallback((id: number) => {
    const updated = toggleFavorite(id);
    setState((s) => ({ ...s, favorites: updated }));
  }, []);

  const isFavorite = useCallback((id: number) => {
    return state.favorites.includes(id);
  }, [state.favorites]);

  const flashStation = useCallback((id: number) => {
    setState((s) => ({ ...s, flashingId: id }));
    setTimeout(() => setState((s) => (s.flashingId === id ? { ...s, flashingId: null } : s)), 2400);
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;

    audio.addEventListener('waiting', () => setState((s) => ({ ...s, isBuffering: true })));
    audio.addEventListener('playing', () => {
      setState((s) => {
        updateMediaSession(s.currentStation, true);
        return { ...s, isBuffering: false, isPlaying: true, error: null };
      });
    });
    audio.addEventListener('pause', () => {
      setState((s) => {
        updateMediaSession(s.currentStation, false);
        return { ...s, isPlaying: false };
      });
    });
    audio.addEventListener('error', () => {
      setState((s) => ({ ...s, isBuffering: false, isPlaying: false, error: 'فشل تحميل البث. تحقق من الاتصال.' }));
    });

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.setActionHandler('play', () => {
      if (state.currentStation) playStation(state.currentStation);
    });
    navigator.mediaSession.setActionHandler('pause', () => { audioRef.current?.pause(); });
    navigator.mediaSession.setActionHandler('nexttrack', playNext);
    navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
  }, [playNext, playPrevious, playStation, state.currentStation]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = state.isMuted ? 0 : state.volume;
    }
    localStorage.setItem(LS_VOLUME, String(state.volume));
    localStorage.setItem(LS_MUTED, String(state.isMuted));
  }, [state.volume, state.isMuted]);

  useEffect(() => {
    if (!state.isPlaying || !state.currentStation) return;
    trackRadioHeartbeat(state.currentStation.id);
    const t = window.setInterval(() => {
      trackRadioHeartbeat(state.currentStation?.id ?? null);
    }, 30_000);
    return () => window.clearInterval(t);
  }, [state.isPlaying, state.currentStation?.id]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sid = params.get('station');
    if (!sid) return;
    const id = Number(sid);
    void ensureCatalogLoaded().then((loadedStations) => {
      const station = loadedStations.find((s) => s.id === id);
      if (!station) return;
      setTimeout(() => {
        setState((s) => ({ ...s, panelOpen: true }));
        playStation(station);
        flashStation(id);
        const url = new URL(window.location.href);
        url.searchParams.delete('station');
        window.history.replaceState({}, '', url.toString());
      }, 400);
    });
  }, [ensureCatalogLoaded, flashStation, playStation]);

  return (
    <RadioContext.Provider value={{
      ...state,
      stations,
      countries,
      catalogReady: stations.length > 0,
      catalogLoading,
      ensureCatalogLoaded,
      play: playStation,
      pause,
      togglePlay,
      playNext,
      playPrevious,
      setVolume,
      toggleMute,
      retry,
      openPanel,
      closePanel,
      minimizePanel,
      dismissPlayer,
      toggleFavoriteStation,
      isFavorite,
      flashStation,
    }}>
      {children}
    </RadioContext.Provider>
  );
}
