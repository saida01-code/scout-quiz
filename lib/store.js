// مخزن مشترك: Upstash Redis على Vercel، وذاكرة محلية للتجربة على الكمبيوتر
import { Redis } from "@upstash/redis";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const TTL = 60 * 60 * 6; // اللعبة بتنمحى بعد 6 ساعات

function memoryStore() {
  const g = globalThis;
  if (!g.__quizMem) g.__quizMem = new Map();
  const m = g.__quizMem;
  const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  return {
    kind: "memory",
    async get(k) {
      return clone(m.get(k));
    },
    async set(k, v) {
      m.set(k, clone(v));
    },
    async setnx(k, v) {
      if (m.has(k)) return 0;
      m.set(k, clone(v));
      return 1;
    },
    async hset(k, obj) {
      const h = m.get(k) || {};
      for (const [f, v] of Object.entries(obj)) h[f] = clone(v);
      m.set(k, h);
    },
    async hsetnx(k, f, v) {
      const h = m.get(k) || {};
      if (f in h) return 0;
      h[f] = clone(v);
      m.set(k, h);
      return 1;
    },
    async hget(k, f) {
      const h = m.get(k);
      return h && f in h ? clone(h[f]) : null;
    },
    async hgetall(k) {
      return clone(m.get(k)) || {};
    },
    async hlen(k) {
      return Object.keys(m.get(k) || {}).length;
    },
  };
}

function redisStore() {
  const r = new Redis({ url, token });
  return {
    kind: "redis",
    get: (k) => r.get(k),
    set: (k, v) => r.set(k, v, { ex: TTL }),
    setnx: async (k, v) => ((await r.set(k, v, { nx: true, ex: TTL })) ? 1 : 0),
    async hset(k, obj) {
      await r.hset(k, obj);
      await r.expire(k, TTL);
    },
    async hsetnx(k, f, v) {
      const n = await r.hsetnx(k, f, v);
      if (n) await r.expire(k, TTL);
      return n;
    },
    hget: (k, f) => r.hget(k, f),
    hgetall: async (k) => (await r.hgetall(k)) || {},
    hlen: (k) => r.hlen(k),
  };
}

export const store = url && token ? redisStore() : memoryStore();
