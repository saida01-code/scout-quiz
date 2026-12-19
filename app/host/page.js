"use client";
import { useEffect, useRef, useState } from "react";
import { api, useGameState, useCountdown, TimerRing, Leaderboard, RevealBars, Podium, fireConfetti, COLORS, Shape } from "../components";
import { sfx, unlockAudio, startLobbyMusic, stopLobbyMusic } from "../sound";

export default function HostPage() {
  const [game, setGame] = useState(null); // { pin, hostToken }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("quiz-host") || "null");
      if (saved) setGame(saved);
    } catch {}
  }, []);

  const create = async () => {
    unlockAudio();
    setBusy(true);
    setErr("");
    try {
      const g = await api({ action: "create" });
      localStorage.setItem("quiz-host", JSON.stringify(g));
      setGame(g);
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  };

  if (!game) {
    return (
      <main className="screen center">
        <div className="logo">
          <span className="logo-mark" aria-hidden="true">⚜</span>
          <h1>تحدّي الهيكلية</h1>
          <p>شاشة القائد</p>
        </div>
        <div className="card">
          <p>11 سؤال · 20 ثانية لكل سؤال</p>
          {err && <p className="err">{err}</p>}
          <button className="btn big" onClick={create} disabled={busy}>{busy ? "لحظة…" : "لعبة جديدة"}</button>
        </div>
      </main>
    );
  }
  return (
    <Host
      game={game}
      onNew={() => {
        stopLobbyMusic();
        localStorage.removeItem("quiz-host");
        setGame(null);
      }}
    />
  );
}

function Host({ game, onNew }) {
  const { state, setState, error, offset } = useGameState({ pin: game.pin, host: game.hostToken });
  const left = useCountdown(state, offset);
  const [qr, setQr] = useState("");
  const [music, setMusic] = useState(false);
  const [sending, setSending] = useState(false);
  const revealSent = useRef(-1);
  const celebrated = useRef(false);
  // خلّي شاشة القائد ضاوية طول اللعبة
  useEffect(() => {
    let lock = null;
    const get = async () => {
      try {
        if ("wakeLock" in navigator && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen");
      } catch {}
    };
    get();
    document.addEventListener("visibilitychange", get);
    return () => {
      document.removeEventListener("visibilitychange", get);
      lock?.release?.();
    };
  }, []);
  const joinUrl = typeof window !== "undefined" ? `${window.location.origin}/?pin=${game.pin}` : "";

  useEffect(() => {
    import("qrcode").then((QR) => QR.toDataURL(joinUrl, { margin: 1, width: 360, color: { dark: "#2B0F5C", light: "#ffffff" } }).then(setQr));
  }, [joinUrl]);

  const act = async (what) => {
    unlockAudio();
    setSending(true);
    try {
      const s = await api({ action: "host", pin: game.pin, hostToken: game.hostToken, do: what });
      setState(s);
    } catch (e) {
      alert(e.message);
    }
    setSending(false);
  };

  // كشف الجواب تلقائياً لما يخلص الوقت أو يجاوب الكل
  useEffect(() => {
    if (!state || state.phase !== "question") return;
    const allIn = state.playerCount > 0 && state.answeredCount >= state.playerCount;
    if ((left <= 0 || allIn) && revealSent.current !== state.q) {
      revealSent.current = state.q;
      setTimeout(() => act("reveal"), allIn ? 600 : 1200);
    }
  }, [left, state?.answeredCount, state?.phase, state?.q]);

  useEffect(() => {
    if (state?.phase !== "lobby") {
      stopLobbyMusic();
      setMusic(false);
    }
    if (state?.phase === "podium" && !celebrated.current) {
      celebrated.current = true;
      sfx.fanfare();
      fireConfetti();
    }
  }, [state?.phase]);

  if (!state) return <main className="screen center">{error ? <div className="card"><p className="err">{error}</p><button className="btn" onClick={onNew}>لعبة جديدة</button></div> : <div className="spinner" />}</main>;

  const bar = (
    <header className="topbar">
      <span className="chip">القائد</span>
      <span className="chip light">PIN {state.pin}</span>
      {state.q >= 0 && <span className="chip light">{state.q + 1} / {state.total}</span>}
    </header>
  );
  const isLast = state.q >= state.total - 1;

  if (state.phase === "lobby") {
    return (
      <main className="screen">
        {bar}
        <div className="card center-text">
          <p className="muted">صوّروا الرمز أو افتحوا الموقع واكتبوا الرقم</p>
          <div className="pin">{state.pin}</div>
          {qr && <img className="qr" src={qr} alt={`رمز الدخول للعبة ${state.pin}`} />}
          <p className="url">{joinUrl.replace(/^https?:\/\//, "")}</p>
        </div>
        <div className="card names-card">
          <h3>اللاعبين ({state.playerCount || 0})</h3>
          <div className="names">
            {(state.names || []).map((n, i) => <span key={i} className="nm-chip">{n}</span>)}
            {!state.names?.length && <p className="muted">ناطرين حدا يفوت…</p>}
          </div>
        </div>
        <div className="host-actions">
          <button
            className="btn ghost"
            onClick={() => {
              unlockAudio();
              if (music) stopLobbyMusic();
              else startLobbyMusic();
              setMusic(!music);
            }}
          >
            {music ? "وقّف الموسيقى" : "شغّل موسيقى"}
          </button>
          <button className="btn big" disabled={!state.playerCount || sending} onClick={() => act("start")}>ابدأ</button>
        </div>
      </main>
    );
  }

  if (state.phase === "question") {
    const q = state.question;
    return (
      <main className="screen">
        {bar}
        <div className="qhead">
          <TimerRing left={left} />
          <h2 className="qtext">{q?.text}</h2>
        </div>
        {q?.type === "mc" ? (
          <div className="host-opts">
            {q.options.map((o, i) => (
              <div key={i} className="hopt" style={{ background: COLORS[i] }}>
                <Shape i={i} size={18} /> {o}
              </div>
            ))}
          </div>
        ) : (
          <div className="host-opts">{q?.items.map((x) => <div key={x} className="hopt plain">{x}</div>)}</div>
        )}
        <div className="card center-text">
          <div className="answered">{state.answeredCount ?? 0} / {state.playerCount ?? 0}</div>
          <p className="muted">جاوبوا</p>
        </div>
        <div className="host-actions">
          <button className="btn" disabled={sending} onClick={() => act("reveal")}>اكشف الجواب هلّق</button>
        </div>
      </main>
    );
  }

  if (state.phase === "reveal") {
    return (
      <main className="screen">
        {bar}
        <h2 className="qtext small">{state.question?.text}</h2>
        <RevealBars question={state.question} reveal={state.reveal} />
        <div className="host-actions">
          <button className="btn big" disabled={sending} onClick={() => act("leaderboard")}>{isLast ? "النتيجة النهائية 🏆" : "الترتيب"}</button>
        </div>
      </main>
    );
  }

  if (state.phase === "leaderboard") {
    return (
      <main className="screen">
        {bar}
        <Leaderboard top5={state.top5} title="أفضل 5" />
        <div className="host-actions">
          <button className="btn ghost" disabled={sending} onClick={() => confirm("بدك تنهي اللعبة هلّق؟") && act("end")}>إنهاء</button>
          <button className="btn big" disabled={sending} onClick={() => act("next")}>السؤال التالي</button>
        </div>
      </main>
    );
  }

  return (
    <main className="screen">
      {bar}
      <h2 className="center-text title-l">الفائزين 🏆</h2>
      <Podium podium={state.podium} />
      {state.top5?.length > 3 && (
        <ol className="rest">
          {state.top5.slice(3).map((p, i) => (
            <li key={i}><span className="rank">{i + 4}</span><span className="nm">{p.name}</span><b>{p.score}</b></li>
          ))}
        </ol>
      )}
      <div className="host-actions">
        <button className="btn" onClick={() => { sfx.fanfare(); fireConfetti(); }}>كمان مرة 🎉</button>
        <button className="btn ghost" onClick={onNew}>لعبة جديدة</button>
      </div>
    </main>
  );
}
