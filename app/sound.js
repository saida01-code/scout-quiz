"use client";
// أصوات مصنوعة بالكود (ما في ملفات صوت)
let ctx = null;
export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch {}
}
function tone(freq, start, dur, type = "square", vol = 0.08) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}
export const sfx = {
  tick() {
    tone(880, 0, 0.08, "square", 0.05);
  },
  correct() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, "triangle", 0.12));
  },
  wrong() {
    tone(196, 0, 0.35, "sawtooth", 0.08);
    tone(147, 0.18, 0.45, "sawtooth", 0.08);
  },
  start() {
    [392, 523, 659].forEach((f, i) => tone(f, i * 0.12, 0.2, "triangle", 0.1));
  },
  fanfare() {
    const n = [
      [523, 0, 0.18], [523, 0.2, 0.18], [523, 0.4, 0.18], [659, 0.6, 0.5],
      [587, 1.15, 0.18], [659, 1.35, 0.18], [784, 1.55, 0.9],
      [1047, 2.5, 1.2],
    ];
    n.forEach(([f, s, d]) => {
      tone(f, s, d, "triangle", 0.12);
      tone(f / 2, s, d, "sine", 0.06);
    });
  },
};

// موسيقى الانتظار (على تلفون القائد)
let loopId = null;
export function startLobbyMusic() {
  if (!ctx || loopId) return;
  const bass = [196, 196, 262, 247, 220, 220, 294, 262];
  const mel = [784, 659, 784, 880, 784, 659, 587, 659];
  let i = 0;
  const step = () => {
    tone(bass[i % 8], 0, 0.28, "triangle", 0.07);
    tone(mel[i % 8], 0, 0.15, "square", 0.025);
    i++;
  };
  step();
  loopId = setInterval(step, 300);
}
export function stopLobbyMusic() {
  clearInterval(loopId);
  loopId = null;
}
