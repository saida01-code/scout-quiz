"use client";
import { useEffect, useRef, useState } from "react";

export async function api(body) {
  const r = await fetch("/api/game", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "صار في خطأ");
  return j;
}

// قراءة حالة اللعبة كل ثانية
export function useGameState(params, enabled = true) {
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const offset = useRef(0);
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  useEffect(() => {
    if (!enabled || !params.pin) return;
    let alive = true;
    let timer;
    const tick = async () => {
      try {
        const t0 = Date.now();
        const r = await fetch(`/api/game?${qs}`, { cache: "no-store" });
        const j = await r.json();
        if (!alive) return;
        if (!r.ok) setError(j.error || "صار في خطأ");
        else {
          offset.current = j.serverNow - (t0 + Date.now()) / 2;
          setError("");
          setState((prev) => (prev && JSON.stringify(prev) === JSON.stringify({ ...j, serverNow: prev.serverNow }) ? prev : j));
        }
      } catch {
        if (alive) setError("الإنترنت ضعيف… عم نحاول");
      }
      if (alive) timer = setTimeout(tick, 1000);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [qs, enabled]);
  return { state, setState, error, offset };
}

// العدّاد بالثواني
export function useCountdown(state, offset) {
  const [left, setLeft] = useState(20);
  useEffect(() => {
    if (!state || state.phase !== "question") return;
    const f = () => {
      const now = Date.now() + offset.current;
      setLeft(Math.max(0, Math.ceil((state.startedAt + state.duration - now) / 1000)));
    };
    f();
    const id = setInterval(f, 200);
    return () => clearInterval(id);
  }, [state?.phase, state?.q, state?.startedAt]);
  return left;
}

// أشكال كاهوت
export const COLORS = ["#E21B3C", "#1368CE", "#D89E00", "#26890C"];
export function Shape({ i, size = 26 }) {
  const p = { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": true, fill: "#fff" };
  if (i === 0) return <svg {...p}><polygon points="16,3 30,28 2,28" /></svg>;
  if (i === 1) return <svg {...p}><polygon points="16,2 30,16 16,30 2,16" /></svg>;
  if (i === 2) return <svg {...p}><circle cx="16" cy="16" r="14" /></svg>;
  return <svg {...p}><rect x="3" y="3" width="26" height="26" rx="2" /></svg>;
}

export function TimerRing({ left, total = 20 }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, left / total));
  return (
    <div className={`timer ${left <= 5 ? "urgent" : ""}`} aria-label={`باقي ${left} ثانية`}>
      <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} stroke="rgba(255,255,255,.25)" strokeWidth="6" fill="none" />
        <circle cx="32" cy="32" r={r} stroke="#fff" strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} strokeLinecap="round" transform="rotate(-90 32 32)" style={{ transition: "stroke-dashoffset .2s linear" }} />
      </svg>
      <span>{left}</span>
    </div>
  );
}

export function Leaderboard({ top5, me, title = "الترتيب" }) {
  return (
    <div className="panel">
      <h2>{title}</h2>
      <ol className="board">
        {(top5 || []).map((p, i) => (
          <li key={i} className={me && me.rank === i + 1 ? "mine" : ""}>
            <span className="rank">{i + 1}</span>
            <span className="nm">{p.name}</span>
            <b>{p.score}</b>
          </li>
        ))}
      </ol>
      {me && me.rank > 5 && (
        <p className="myrank">
          ترتيبك: <b>{me.rank}</b> · نقاطك: <b>{me.score}</b>
        </p>
      )}
    </div>
  );
}

export function RevealBars({ question, reveal }) {
  if (!question || !reveal) return null;
  if (question.type === "order") {
    const [right, wrong] = reveal.counts;
    return (
      <div className="panel">
        <h3>الترتيب الصحيح</h3>
        <ol className="correct-order">
          {reveal.correct.map((x, i) => (
            <li key={i}>
              <span className="rank">{i + 1}</span>
              {x}
            </li>
          ))}
        </ol>
        <p className="muted">
          رتّبوها صح: <b>{right}</b> · غلط: <b>{wrong}</b>
        </p>
      </div>
    );
  }
  const max = Math.max(1, ...reveal.counts);
  return (
    <div className="bars">
      {question.options.map((o, i) => (
        <div key={i} className={`bar ${i === reveal.correct ? "right" : "dim"}`}>
          <div className="barfill" style={{ background: COLORS[i], height: `calc(3vh + ${(reveal.counts[i] / max) * 13}vh)` }}>
            <span>{reveal.counts[i]}</span>
          </div>
          <div className="barlabel" style={{ background: COLORS[i] }}>
            <Shape i={i} size={16} />
            {i === reveal.correct ? " ✓" : ""}
          </div>
          <div className="baropt">{o}</div>
        </div>
      ))}
    </div>
  );
}

export function Podium({ podium }) {
  const order = [1, 0, 2]; // التاني، الأول، التالت
  const h = ["17vh", "23vh", "12vh"];
  return (
    <div className="podium">
      {order.map((idx, k) =>
        podium && podium[idx] ? (
          <div key={idx} className={`step s${idx + 1}`}>
            <div className="pname">{podium[idx].name}</div>
            <div className="pscore">{podium[idx].score}</div>
            <div className="pblock" style={{ height: h[k] }}>
              <span>{idx + 1}</span>
            </div>
          </div>
        ) : (
          <div key={idx} className="step empty" />
        )
      )}
    </div>
  );
}

export async function fireConfetti() {
  const confetti = (await import("canvas-confetti")).default;
  const end = Date.now() + 3500;
  const colors = ["#E21B3C", "#1368CE", "#D89E00", "#26890C", "#ffffff"];
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
}
