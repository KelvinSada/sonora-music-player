"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Track = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  audio: string;
  cover: string;
  tags: string;
  pageUrl: string;
};

type IconName =
  | "home"
  | "heart"
  | "clock"
  | "search"
  | "play"
  | "pause"
  | "skip"
  | "volume"
  | "shuffle"
  | "repeat"
  | "more"
  | "plus"
  | "wave";

const iconPaths: Record<IconName, string> = {
  home: "M3 10.5 12 3l9 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5v-9ZM9 21v-6h6v6",
  heart: "M20.8 8.8c0 5.3-8.8 10.2-8.8 10.2S3.2 14.1 3.2 8.8A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3.5 2",
  search: "m20 20-4.6-4.6m2.1-5.1a7.2 7.2 0 1 1-14.4 0 7.2 7.2 0 0 1 14.4 0Z",
  play: "m8 5 11 7-11 7V5Z",
  pause: "M8 5v14M16 5v14",
  skip: "m5 5 8 7-8 7V5Zm9 0v14",
  volume: "M4 10v4h3l4 4V6l-4 4H4Zm10.5-2a5 5 0 0 1 0 8m2.2-10.2a8 8 0 0 1 0 12.4",
  shuffle: "m4 6 4 0 8 12 4 0m-16 0h4l2.2-3.3M16 6h4l-2.2 3.3",
  repeat: "M17 2l3 3-3 3M4 5h16v5M7 22l-3-3 3-3M20 19H4v-5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  plus: "M12 5v14M5 12h14",
  wave: "M3 12h2l2-6 3 12 3-8 2 5h6",
};

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={iconPaths[name]} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function TrackArt({ track, large = false }: { track: Track; large?: boolean }) {
  const colors = ["art-coral", "art-purple", "art-sun", "art-blue"];
  return (
    <div className={`track-art ${large ? "track-art-large" : ""} ${colors[track.id.charCodeAt(0) % colors.length]}`}>
      <span>{track.title.slice(0, 1).toUpperCase()}</span>
      <i />
      <i />
      <i />
    </div>
  );
}

export default function Home() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [query, setQuery] = useState("lofi");
  const [activeTab, setActiveTab] = useState<"discover" | "favorites" | "history">("discover");
  const [current, setCurrent] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<Track[]>([]);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const restore = window.setTimeout(() => {
      try {
        setFavorites(JSON.parse(localStorage.getItem("touch-favorites") || "[]"));
        setHistory(JSON.parse(localStorage.getItem("touch-history") || "[]"));
      } catch {
        setFavorites([]);
        setHistory([]);
      }
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`/api/music?q=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load music.");
        setTracks(data.tracks);
      } catch (loadError) {
        setTracks([]);
        setError(loadError instanceof Error ? loadError.message : "Unable to load music.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [query]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const visibleTracks = useMemo(() => {
    if (activeTab === "favorites") return tracks.filter((track) => favorites.includes(track.id));
    if (activeTab === "history") return history;
    return tracks;
  }, [activeTab, favorites, history, tracks]);

  const toggleFavorite = (track: Track) => {
    const next = favorites.includes(track.id) ? favorites.filter((id) => id !== track.id) : [...favorites, track.id];
    setFavorites(next);
    localStorage.setItem("touch-favorites", JSON.stringify(next));
  };

  const playTrack = (track: Track) => {
    if (!track.audio) return;
    setCurrent(track);
    setIsPlaying(true);
    setProgress(0);
    setHistory((previous) => {
      const next = [track, ...previous.filter((item) => item.id !== track.id)].slice(0, 8);
      localStorage.setItem("touch-history", JSON.stringify(next));
      return next;
    });
    window.setTimeout(() => {
      const audio = audioRef.current;
      if (!audio) return;
      void audio.play().catch(() => {
        setIsPlaying(false);
        setError("This track could not be streamed. Try another result.");
      });
    }, 0);
  };

  const togglePlay = () => {
    if (!current) {
      if (tracks[0]) playTrack(tracks[0]);
      return;
    }
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      void audioRef.current?.play().catch(() => {
        setIsPlaying(false);
        setError("This track could not be streamed. Try another result.");
      });
      setIsPlaying(true);
    }
  };

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActiveTab("discover");
    setQuery(query.trim() || "lofi");
  };

  const playNext = () => {
    if (!current || !tracks.length) return;
    const index = tracks.findIndex((track) => track.id === current.id);
    playTrack(tracks[(index + 1) % tracks.length]);
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><Icon name="wave" size={22} /></span><span>sonora</span></div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={activeTab === "discover" ? "nav-item active" : "nav-item"} onClick={() => setActiveTab("discover")}><Icon name="home" /> Discover</button>
          <button className={activeTab === "favorites" ? "nav-item active" : "nav-item"} onClick={() => setActiveTab("favorites")}><Icon name="heart" /> Favorites <b>{favorites.length}</b></button>
          <button className={activeTab === "history" ? "nav-item active" : "nav-item"} onClick={() => setActiveTab("history")}><Icon name="clock" /> Recently played</button>
        </nav>
        <div className="sidebar-note">
          <span className="eyebrow">Your sound, your way</span>
          <p>Search a world of free music and make it yours.</p>
        </div>
        <div className="pixabay-credit">Music powered by <strong>Internet Archive</strong></div>
      </aside>

      <section className="content">
        <header className="topbar">
          <div className="mobile-brand brand"><span className="brand-mark"><Icon name="wave" size={20} /></span> sonora</div>
          <form className="search" onSubmit={submitSearch}>
            <Icon name="search" size={19} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs, moods, genres..." aria-label="Search songs" />
            <kbd>⌘ K</kbd>
          </form>
          <div className="avatar">M</div>
        </header>

        <div className="content-inner">
          <section className="hero">
            <div><span className="eyebrow accent">CURATED FOR YOU</span><h1>Find your <em>next</em><br />favorite sound.</h1><p>Discover music that moves you. Search, save, and press play.</p></div>
            <div className="hero-orb"><span /><span /><span /></div>
          </section>

          <div className="section-heading">
            <div><span className="eyebrow">{activeTab === "discover" ? "EXPLORE" : activeTab === "favorites" ? "YOUR COLLECTION" : "LISTENED RECENTLY"}</span><h2>{activeTab === "discover" ? "Made for your mood" : activeTab === "favorites" ? "Your favorites" : "Pick up where you left off"}</h2></div>
            {activeTab === "discover" && <button className="outline-button" onClick={() => setQuery("chill")}>Refresh picks <Icon name="repeat" size={16} /></button>}
          </div>

          {error && <div className="notice"><strong>Music search is temporarily unavailable.</strong><span>{error}</span><code>Free streaming via Internet Archive</code></div>}
          {loading ? <div className="empty-state">Finding something good...</div> : visibleTracks.length === 0 && !error ? <div className="empty-state">No tracks here yet. Search for a new sound.</div> : (
            <div className="track-grid">
              {visibleTracks.map((track, index) => (
                <article className={`track-card ${current?.id === track.id ? "playing-card" : ""}`} key={`${track.id}-${index}`}>
                  <button className="art-button" onClick={() => playTrack(track)} aria-label={`Play ${track.title}`}><TrackArt track={track} /><span className="card-play">{current?.id === track.id && isPlaying ? <Icon name="pause" size={21} /> : <Icon name="play" size={21} />}</span></button>
                  <div className="track-meta"><h3 title={track.title}>{track.title}</h3><p>{track.artist || "Internet Archive artist"}</p></div>
                  <div className="card-bottom"><span>{formatTime(track.duration)}</span><button className={favorites.includes(track.id) ? "heart-button liked" : "heart-button"} onClick={() => toggleFavorite(track)} aria-label="Toggle favorite"><Icon name="heart" size={18} /></button></div>
                </article>
              ))}
            </div>
          )}

          {activeTab === "discover" && !error && <section className="mood-row"><div><span className="eyebrow">BROWSE BY MOOD</span><h2>What are you feeling?</h2></div><div className="moods">{["Focus", "Chill", "Energize", "Sleep"].map((mood) => <button key={mood} onClick={() => setQuery(mood.toLowerCase())}>{mood}<Icon name="plus" size={15} /></button>)}</div></section>}
        </div>
      </section>

      <footer className="player">
        <div className="now-playing">{current ? <><TrackArt track={current} /><div><span className="eyebrow">NOW PLAYING</span><h3>{current.title}</h3><p>{current.artist || "Internet Archive artist"}</p></div></> : <div className="player-placeholder"><span className="mini-wave"><Icon name="wave" size={18} /></span><div><span className="eyebrow">READY WHEN YOU ARE</span><p>Choose a track to start listening</p></div></div>}</div>
        <div className="player-controls">
          <div className="control-buttons"><button aria-label="Shuffle" className="subtle-control"><Icon name="shuffle" size={18} /></button><button aria-label="Previous" className="subtle-control"><Icon name="skip" size={19} /></button><button aria-label={isPlaying ? "Pause" : "Play"} className="main-play" onClick={togglePlay}>{isPlaying ? <Icon name="pause" size={22} /> : <Icon name="play" size={22} />}</button><button aria-label="Next" className="subtle-control" onClick={playNext}><Icon name="skip" size={19} /></button><button aria-label="Repeat" className="subtle-control"><Icon name="repeat" size={18} /></button></div>
          <div className="progress-row"><span>{current ? formatTime(progress) : "0:00"}</span><input type="range" min="0" max={current?.duration || 100} value={progress} onChange={(event) => { const value = Number(event.target.value); setProgress(value); if (audioRef.current) audioRef.current.currentTime = value; }} aria-label="Track progress" /><span>{current ? formatTime(current.duration) : "0:00"}</span></div>
        </div>
        <div className="volume-control"><Icon name="volume" size={18} /><input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} aria-label="Volume" /></div>
        <audio ref={audioRef} src={current?.audio} onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)} onEnded={playNext} onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} onError={() => { setIsPlaying(false); setError("This track could not be streamed. Try another result."); }} />
      </footer>
    </main>
  );
}
