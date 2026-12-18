import { NextResponse } from "next/server";
import { createGame, joinGame, submitAnswer, hostAction, getState, GameError } from "../../../lib/game";

export const dynamic = "force-dynamic";

const fail = (e) => {
  if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: 400 });
  console.error(e);
  return NextResponse.json({ error: "صار في خطأ، جرّب مرة تانية" }, { status: 500 });
};

// GET /api/game?pin=123456&pid=...&host=...
export async function GET(req) {
  try {
    const sp = req.nextUrl.searchParams;
    const state = await getState(sp.get("pin"), { pid: sp.get("pid") || undefined, hostToken: sp.get("host") || undefined });
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return fail(e);
  }
}

// POST /api/game  { action: create | join | answer | host, ... }
export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const pin = String(body.pin || "");
    switch (body.action) {
      case "create":
        return NextResponse.json(await createGame());
      case "join":
        return NextResponse.json(await joinGame(pin, body.name));
      case "answer":
        return NextResponse.json(await submitAnswer(pin, String(body.pid || ""), Number(body.q), body.answer));
      case "host":
        await hostAction(pin, String(body.hostToken || ""), String(body.do || ""));
        return NextResponse.json(await getState(pin, { hostToken: body.hostToken }));
      default:
        return NextResponse.json({ error: "طلب غلط" }, { status: 400 });
    }
  } catch (e) {
    return fail(e);
  }
}
