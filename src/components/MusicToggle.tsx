import { useEffect, useRef, useState } from 'react';

const SRC = '/ambient.mp3';
const BAR = 240 / 85;
const LOOP_START = BAR * 5.5;
const LOOP_END = BAR * 37.5;
const VOLUME = 0.32;
const BARS = [0.45, 1, 0.65, 0.85];

type Engine = { ctx: AudioContext; gain: GainNode };

let silentUrl = '';
const getSilentUrl = () => {
  if (silentUrl) return silentUrl;
  const rate = 8000;
  const samples = rate / 2;
  const buf = new ArrayBuffer(44 + samples);
  const v = new DataView(buf);
  const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + samples, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, samples, true);
  for (let i = 0; i < samples; i++) v.setUint8(44 + i, 128);
  silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return silentUrl;
};

const setPlaybackSession = () => {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) {
    try { session.type = 'playback'; } catch { return; }
  }
};

export default function MusicToggle({ dark }: { dark: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const engineRef = useRef<Engine | null>(null);
  const wantRef = useRef(false);
  const suspendTimer = useRef(0);
  const keepAliveRef = useRef<HTMLAudioElement | null>(null);

  const keepAlive = (on: boolean) => {
    let el = keepAliveRef.current;
    if (!on) { el?.pause(); return; }
    if (!el) {
      el = new Audio(getSilentUrl());
      el.loop = true;
      el.setAttribute('playsinline', '');
      el.setAttribute('x-webkit-airplay', 'deny');
      keepAliveRef.current = el;
    }
    el.play().catch(() => {});
  };

  const fadeTo = (engine: Engine, value: number, seconds: number) => {
    const now = engine.ctx.currentTime;
    engine.gain.gain.cancelScheduledValues(now);
    engine.gain.gain.setValueAtTime(engine.gain.gain.value, now);
    engine.gain.gain.linearRampToValueAtTime(value, now + seconds);
  };

  const start = async () => {
    clearTimeout(suspendTimer.current);
    let engine = engineRef.current;
    if (!engine) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      engine = { ctx, gain };
      engineRef.current = engine;
      setLoading(true);
      try {
        await ctx.resume();
        const data = await (await fetch(SRC)).arrayBuffer();
        const buffer = await ctx.decodeAudioData(data);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = LOOP_START;
        source.loopEnd = Math.min(LOOP_END, buffer.duration);
        source.connect(gain);
        source.start();
      } catch {
        engineRef.current = null;
        wantRef.current = false;
        setPlaying(false);
        setLoading(false);
        ctx.close();
        return;
      }
      setLoading(false);
      if (!wantRef.current) {
        ctx.suspend();
        return;
      }
    } else {
      await engine.ctx.resume();
    }
    fadeTo(engine, VOLUME, 2.5);
  };

  const stop = () => {
    const engine = engineRef.current;
    if (!engine) return;
    fadeTo(engine, 0, 0.6);
    clearTimeout(suspendTimer.current);
    suspendTimer.current = window.setTimeout(() => {
      if (!wantRef.current || document.hidden) engine.ctx.suspend();
    }, 700);
  };

  const toggle = () => {
    const next = !wantRef.current;
    wantRef.current = next;
    setPlaying(next);
    if (next) {
      setPlaybackSession();
      keepAlive(true);
      start();
    } else {
      keepAlive(false);
      stop();
    }
  };

  useEffect(() => {
    const onVisibility = () => {
      if (!wantRef.current || !engineRef.current) return;
      if (document.hidden) {
        keepAlive(false);
        stop();
      } else {
        keepAlive(true);
        start();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const media = navigator.mediaSession;
    if (media) {
      try {
        media.metadata = new MediaMetadata({ title: 'Ambient', artist: 'anishganapa.com' });
        media.setActionHandler('play', () => { if (!wantRef.current) toggle(); });
        media.setActionHandler('pause', () => { if (wantRef.current) toggle(); });
      } catch { media.metadata = null; }
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(suspendTimer.current);
      engineRef.current?.ctx.close();
      keepAliveRef.current?.pause();
      if (media) {
        try {
          media.setActionHandler('play', null);
          media.setActionHandler('pause', null);
        } catch { media.metadata = null; }
      }
    };
  }, []);

  const bar = dark ? 'bg-black' : 'bg-white pointer-coarse:bg-black lite:bg-black';

  return (
    <>
      <style>{`
        @keyframes mt-bounce { 0%, 100% { transform: scaleY(0.3); } 50% { transform: scaleY(1); } }
        .mt-bar { transform-origin: bottom; transition: transform 0.3s ease, opacity 0.3s ease; }
        .mt-on .mt-bar { animation: mt-bounce 0.9s ease-in-out infinite; }
        .mt-load .mt-bar { animation: mt-bounce 0.5s ease-in-out infinite; opacity: 0.5; }
      `}</style>
      <button
        type="button"
        aria-label={playing ? 'Pause music' : 'Play music'}
        aria-pressed={playing}
        title={playing ? 'Pause music' : 'Play music'}
        onClick={toggle}
        className={`flex h-10 w-10 items-center justify-center gap-[3px] rounded-full border-[1.5px] transition-opacity hover:opacity-60 pointer-coarse:h-11 pointer-coarse:w-11 pointer-coarse:border-0 ${dark ? 'border-black' : 'border-white pointer-coarse:bg-white/85 pointer-coarse:shadow-[0_1px_6px_rgba(0,0,0,0.12)] lite:border-0 lite:bg-white/85 lite:shadow-[0_1px_6px_rgba(0,0,0,0.12)]'} ${playing ? (loading ? 'mt-load' : 'mt-on') : ''}`}
      >
        {BARS.map((h, i) => (
          <span
            key={i}
            className={`mt-bar block w-[2px] ${bar}`}
            style={{
              height: 14,
              transform: playing ? undefined : `scaleY(${h * 0.75})`,
              opacity: playing ? 1 : 0.85,
              animationDelay: `${-i * 0.23}s`,
              animationDuration: playing && !loading ? `${0.8 + h * 0.4}s` : undefined,
            }}
          />
        ))}
      </button>
    </>
  );
}
