"use client";
import { useEffect, useRef, useState } from "react";
import { api, useGameState, useCountdown, COLORS, Shape, TimerRing, Leaderboard, RevealBars, Podium, fireConfetti } from "./components";
import { sfx, unlockAudio } from "./sound";

export default function PlayerPage() {
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [session, setSession] = useState(null); // { pin, pid, name }
  const [joinError, setJoinError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("pin");
    if (p) setPin(p.replace(/\D/g, "").slice(0, 6));
    try {
      const saved = JSON.parse(localStorage.getItem("quiz-player") || "null");
      if (saved && (!p || saved.pin === p)) setSession(saved);
    } catch {}
  }, []);

  const join = async (e) => {
    e.preventDefault();
    unlockAudio();
    setBusy(true);
    setJoinError("");
    try {
      const r = await api({ action: "join", pin, name });
      const s = { pin, pid: r.pid, name: r.name };
      localStorage.setItem("quiz-player", JSON.stringify(s));
      setSession(s);
    } catch (err) {
      setJoinError(err.message);
    }
    setBusy(false);
  };

  const leave = () => {
    localStorage.removeItem("quiz-player");
    setSession(null);
  };

  if (!session) {
    return (
      <main className="screen joinscreen">
        <div className="logo">
          <span className="logo-mark" aria-hidden="true">⚜</span>
          <h1>تحدّي الهيكلية</h1>
          <p>جمعية الكشاف اللبناني</p>
        </div>
        <form className="card join" onSubmit={join}>
          <label htmlFor="pin">رقم اللعبة</label>
          <input id="pin" inputMode="numeric" autoComplete="off" placeholder="123456" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
          <label htmlFor="name">اسمك</label>
          <input id="name" autoComplete="off" maxLength={16} placeholder="مثلاً: ريم" value={name} onChange={(e) => setName(e.target.value)} />
          {joinError && <p className="err">{joinError}</p>}
          <button className="btn big" disabled={busy || pin.length !== 6 || !name.trim()}>
            {busy ? "لحظة…" : "ادخل"}
          </button>
        </form>
      </main>
    );
  }
  return <Player session={session} onLeave={leave} />;
}

function Player({ session, onLeave }) {
  const { state, error, offset } = useGameState({ pin: session.pin, pid: session.pid });
  const left = useCountdown(state, offset);
  const [picked, setPicked] = useState(null);
  const [order, setOrder] = useState([]);
  const [sendErr, setSendErr] = useState("");
  const lastQ = useRef(-2);
  const soundedReveal = useRef(-2);
  const soundedPodium = useRef(false);

  useEffect(() => {
    if (!state) return;
    if (state.phase === "question" && state.q !== lastQ.current) {
      lastQ.current = state.q;
      setPicked(null);
      setOrder([]);
      setSendErr("");
      sfx.start();
    }
    if (state.phase === "reveal" && soundedReveal.current !== state.q && state.reveal?.me) {
      soundedReveal.current = state.q;
      state.reveal.me.ok ? sfx.correct() : sfx.wrong();
    }
    if (state.phase === "podium" && !soundedPodium.current) {
      soundedPodium.current = true;
      sfx.fanfare();
      fireConfetti();
    }
  }, [state]);

  useEffect(() => {
    if (state?.phase === "question" && left <= 5 && left > 0 && !state.answered && picked === null) sfx.tick();
  }, [left]);

  if (error && !state) {
    return (
      <main className="screen center">
        <div className="card">
          <p className="err">{error}</p>
          <button className="btn" onClick={onLeave}>ارجع</button>
        </div>
      </main>
    );
  }
  if (!state) return <main className="screen center"><div className="spinner" aria-label="عم يحمّل" /></main>;
  if (state.unknownPlayer) {
    return (
      <main className="screen center">
        <div className="card">
          <p>ما لقينا اسمك بهاللعبة.</p>
          <button className="btn" onClick={onLeave}>ادخل من جديد</button>
        </div>
      </main>
    );
  }

  const me = state.me || {};
  const header = (
    <header className="topbar">
      <span className="chip">{me.name}</span>
      {state.q >= 0 && state.phase !== "lobby" && <span className="chip light">سؤال {state.q + 1} / {state.total}</span>}
      <span className="chip score">{me.score ?? 0}</span>
    </header>
  );

  const send = async (answer) => {
    setSendErr("");
    try {
      await api({ action: "answer", pin: session.pin, pid: session.pid, q: state.q, answer });
    } catch (e) {
      setSendErr(e.message);
    }
  };

  if (state.phase === "lobby") {
    return (
      <main className="screen center">
        {header}
        <div className="card">
          <h2>أنت جوّا! 🎉</h2>
          <p>استنى القائد يبلّش اللعبة…</p>
          <p className="muted">عدد اللاعبين: {state.playerCount}</p>
          <div className="dots"><i /><i /><i /></div>
        </div>
      </main>
    );
  }

  if (state.phase === "question" && state.question) {
    const q = state.question;
    const done = state.answered || picked !== null;
    const timeUp = left <= 0;
    return (
      <main className="screen">
        {header}
        <div className="qhead">
          <TimerRing left={left} />
          <h2 className="qtext">{q.text}</h2>
        </div>
        {done || timeUp ? (
          <div className="card center-text">
            <h2>{done ? "وصل جوابك ✓" : "خلص الوقت ⏰"}</h2>
            <p className="muted">استنى النتيجة…</p>
            {sendErr && <p className="err">{sendErr}</p>}
          </div>
        ) : q.type === "mc" ? (
          <div className={`answers n${q.options.length}`}>
            {q.options.map((o, i) => (
              <button
                key={i}
                className="ans"
                style={{ background: COLORS[i] }}
                onClick={() => {
                  setPicked(i);
                  send(i);
                }}
              >
                <Shape i={i} />
                <span>{o}</span>
              </button>
            ))}
          </div>
        ) : (
          <OrderPicker
            items={q.items}
            order={order}
            setOrder={setOrder}
            onSubmit={() => {
              setPicked(order);
              send(order);
            }}
          />
        )}
      </main>
    );
  }

  if (state.phase === "reveal") {
    const r = state.reveal?.me;
    return (
      <main className={`screen ${r?.ok ? "win" : "lose"}`}>
        {header}
        <div className="verdict">
          {r?.ok ? (
            <>
              <div className="big-icon" aria-hidden="true">✓</div>
              <h2>صح!</h2>
              <p className="pts">+{r.points}</p>
              {me.streak > 1 && <p className="streak">🔥 {me.streak} صح ورا بعض</p>}
            </>
          ) : (
            <>
              <div className="big-icon" aria-hidden="true">✗</div>
              <h2>{r?.answered ? "غلط" : "ما جاوبت"}</h2>
              <p className="muted-l">ولا يهمّك، بالسؤال الجاي!</p>
            </>
          )}
        </div>
        <RevealBars question={state.question} reveal={state.reveal} />
      </main>
    );
  }

  if (state.phase === "leaderboard") {
    return (
      <main className="screen">
        {header}
        <Leaderboard top5={state.top5} me={me} title="أفضل 5" />
        {me.rank && me.rank <= 5 && <p className="center-text cheer">أنت من أوّل 5! 🔥</p>}
      </main>
    );
  }

  if (state.phase === "podium") {
    return (
      <main className="screen">
        {header}
        <h2 className="center-text title-l">الفائزين 🏆</h2>
        <Podium podium={state.podium} />
        <p className="center-text myfinal">
          ترتيبك النهائي: <b>{me.rank}</b> من {state.playerCount} · <b>{me.score}</b> نقطة
        </p>
        <button className="btn ghost" onClick={onLeave}>خروج</button>
      </main>
    );
  }
  return <main className="screen center"><div className="spinner" /></main>;
}

function OrderPicker({ items, order, setOrder, onSubmit }) {
  const toggle = (x) => setOrder(order.includes(x) ? order.filter((y) => y !== x) : [...order, x]);
  return (
    <div className="order">
      <p className="hint">اكبس عالعناصر بالترتيب الصحيح (1 بعدين 2…)</p>
      <div className="order-items">
        {items.map((x, i) => {
          const n = order.indexOf(x);
          return (
            <button key={x} className={`oitem ${n >= 0 ? "on" : ""}`} style={{ borderColor: COLORS[i % 4] }} onClick={() => toggle(x)}>
              <span className="onum" style={{ background: n >= 0 ? COLORS[i % 4] : "transparent" }}>{n >= 0 ? n + 1 : ""}</span>
              <span>{x}</span>
            </button>
          );
        })}
      </div>
      <div className="order-actions">
        <button className="btn ghost" onClick={() => setOrder([])} disabled={!order.length}>امسح</button>
        <button className="btn" onClick={onSubmit} disabled={order.length !== items.length}>تأكيد</button>
      </div>
    </div>
  );
}
