import { store } from "./store";
import { QUESTIONS, DURATION_MS, publicQuestion, isCorrect, correctAnswer, pointsFor } from "./questions";

const GRACE_MS = 1500; // وقت إضافي صغير لبطء الإنترنت
const kMeta = (pin) => `g:${pin}`;
const kPlayers = (pin) => `g:${pin}:p`;
const kAnswers = (pin, q) => `g:${pin}:a:${q}`;

const rid = (n = 16) => {
  const c = "abcdefghijklmnopqrstuvwxyz0123456789";
  let s = "";
  for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
};

export class GameError extends Error {}

export async function createGame() {
  for (let tries = 0; tries < 20; tries++) {
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    const meta = { pin, hostToken: rid(24), phase: "lobby", q: -1, startedAt: 0, reveal: null, createdAt: Date.now() };
    if (await store.setnx(kMeta(pin), meta)) return { pin, hostToken: meta.hostToken };
  }
  throw new GameError("ما قدرنا نعمل لعبة، جرّب مرة تانية");
}

async function getMeta(pin) {
  const meta = await store.get(kMeta(String(pin || "")));
  if (!meta) throw new GameError("ما في لعبة بهالرقم");
  return meta;
}

export async function joinGame(pin, rawName) {
  const meta = await getMeta(pin);
  if (meta.phase === "podium") throw new GameError("اللعبة خلصت");
  let name = String(rawName || "").replace(/\s+/g, " ").trim().slice(0, 16);
  if (!name) throw new GameError("اكتب اسمك");
  const players = await store.hgetall(kPlayers(pin));
  const taken = new Set(Object.values(players).map((p) => p.name));
  if (taken.has(name)) {
    let n = 2;
    while (taken.has(`${name} ${n}`)) n++;
    name = `${name} ${n}`;
  }
  const pid = rid(12);
  await store.hset(kPlayers(pin), { [pid]: { name, score: 0, streak: 0, joinedAt: Date.now() } });
  return { pid, name };
}

export async function submitAnswer(pin, pid, q, answer) {
  const meta = await getMeta(pin);
  if (meta.phase !== "question" || meta.q !== q) throw new GameError("الوقت خلص");
  const elapsed = Date.now() - meta.startedAt;
  if (elapsed > DURATION_MS + GRACE_MS) throw new GameError("الوقت خلص");
  const player = await store.hget(kPlayers(pin), pid);
  if (!player) throw new GameError("مش مسجّل باللعبة");
  const ok = await store.hsetnx(kAnswers(pin, q), pid, { answer, ms: elapsed });
  return { accepted: !!ok };
}

function ranked(players) {
  return Object.entries(players)
    .map(([pid, p]) => ({ pid, name: p.name, score: p.score || 0, streak: p.streak || 0, joinedAt: p.joinedAt || 0 }))
    .sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
}

async function doReveal(pin, meta) {
  const q = meta.q;
  if (!(await store.setnx(`g:${pin}:lock:r:${q}`, 1))) return; // ما منحسب مرتين
  const answers = await store.hgetall(kAnswers(pin, q));
  const players = await store.hgetall(kPlayers(pin));
  const qq = QUESTIONS[q];
  const counts = qq.type === "order" ? [0, 0] : new Array(qq.options.length).fill(0);
  const results = {};
  const updates = {};
  for (const [pid, p] of Object.entries(players)) {
    const a = answers[pid];
    let ok = false;
    let points = 0;
    if (a) {
      ok = isCorrect(q, a.answer);
      if (qq.type === "order") counts[ok ? 0 : 1]++;
      else if (Number.isInteger(a.answer) && a.answer >= 0 && a.answer < counts.length) counts[a.answer]++;
      if (ok) points = pointsFor(a.ms);
    }
    const streak = ok ? (p.streak || 0) + 1 : 0;
    results[pid] = { ok, points, answered: !!a };
    updates[pid] = { ...p, score: (p.score || 0) + points, streak };
  }
  if (Object.keys(updates).length) await store.hset(kPlayers(pin), updates);
  const fresh = await getMeta(pin);
  fresh.phase = "reveal";
  fresh.reveal = { q, counts, correct: correctAnswer(q), results };
  await store.set(kMeta(pin), fresh);
}

export async function hostAction(pin, hostToken, action) {
  const meta = await getMeta(pin);
  if (meta.hostToken !== hostToken) throw new GameError("مش إنت القائد لهاللعبة");
  const last = QUESTIONS.length - 1;
  const startQ = async (q) => {
    meta.phase = "question";
    meta.q = q;
    meta.startedAt = Date.now();
    meta.reveal = null;
    await store.set(kMeta(pin), meta);
  };
  if (action === "start" && meta.phase === "lobby") return startQ(0);
  if (action === "reveal" && meta.phase === "question") return doReveal(pin, meta);
  if (action === "leaderboard" && meta.phase === "reveal") {
    meta.phase = meta.q >= last ? "podium" : "leaderboard";
    return store.set(kMeta(pin), meta);
  }
  if (action === "next" && meta.phase === "leaderboard") {
    if (meta.q >= last) {
      meta.phase = "podium";
      return store.set(kMeta(pin), meta);
    }
    return startQ(meta.q + 1);
  }
  if (action === "end") {
    meta.phase = "podium";
    return store.set(kMeta(pin), meta);
  }
}

export async function getState(pin, { pid, hostToken } = {}) {
  const meta = await getMeta(pin);
  const isHost = !!hostToken && hostToken === meta.hostToken;
  const out = {
    pin: meta.pin,
    phase: meta.phase,
    q: meta.q,
    total: QUESTIONS.length,
    serverNow: Date.now(),
    startedAt: meta.startedAt,
    duration: DURATION_MS,
    isHost,
  };
  const needPlayers = isHost || meta.phase !== "question";
  const players = needPlayers ? await store.hgetall(kPlayers(pin)) : null;
  if (players) {
    const list = ranked(players);
    out.playerCount = list.length;
    out.top5 = list.slice(0, 5).map(({ name, score }) => ({ name, score }));
    if (isHost && meta.phase === "lobby") out.names = list.map((p) => p.name).reverse();
    if (pid) {
      const idx = list.findIndex((p) => p.pid === pid);
      if (idx >= 0) out.me = { name: list[idx].name, score: list[idx].score, rank: idx + 1, streak: list[idx].streak };
    }
  } else if (pid) {
    const p = await store.hget(kPlayers(pin), pid);
    if (p) out.me = { name: p.name, score: p.score || 0, streak: p.streak || 0 };
  }
  if (pid && !out.me) out.unknownPlayer = true;
  if (meta.phase === "question" || meta.phase === "reveal") {
    out.question = publicQuestion(meta.q);
  }
  if (meta.phase === "question") {
    if (isHost) {
      out.answeredCount = await store.hlen(kAnswers(pin, meta.q));
      out.playerCount = out.playerCount ?? (await store.hlen(kPlayers(pin)));
    }
    if (pid) out.answered = !!(await store.hget(kAnswers(pin, meta.q), pid));
  }
  if (meta.phase === "reveal" && meta.reveal) {
    out.reveal = { counts: meta.reveal.counts, correct: meta.reveal.correct };
    if (pid) out.reveal.me = meta.reveal.results[pid] || { ok: false, points: 0, answered: false };
  }
  if (meta.phase === "podium" && players) {
    out.podium = ranked(players).slice(0, 3).map(({ name, score }) => ({ name, score }));
  }
  return out;
}
