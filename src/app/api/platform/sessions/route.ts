import { NextRequest, NextResponse } from "next/server";
import { isPlatformGameKey, type SessionCreatePayload } from "@/lib/platform-data";
import { insertSessionRun, ownsClient, updateSessionSatisfaction } from "@/lib/server/platform-db";
import { getSessionTherapistId } from "@/lib/server/session";

const UNAUTHORIZED = { ok: false, message: "Bu işlem için oturum açmanız gerekiyor." };

function parsePayload(body: unknown): SessionCreatePayload | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const candidate = body as Record<string, unknown>;
  if (typeof candidate.gameKey !== "string" || !isPlatformGameKey(candidate.gameKey)) {
    return null;
  }

  if (typeof candidate.score !== "number" || Number.isNaN(candidate.score) || candidate.score < 0) {
    return null;
  }

  return {
    therapistName: typeof candidate.therapistName === "string" ? candidate.therapistName : undefined,
    clientId: typeof candidate.clientId === "string" ? candidate.clientId : undefined,
    clientName: typeof candidate.clientName === "string" ? candidate.clientName : undefined,
    gameKey: candidate.gameKey,
    score: Math.round(candidate.score),
    source: typeof candidate.source === "string" ? candidate.source : undefined,
    playedAt: typeof candidate.playedAt === "string" ? candidate.playedAt : undefined,
    sessionNote: typeof candidate.sessionNote === "string" ? candidate.sessionNote : undefined,
    durationSeconds:
      typeof candidate.durationSeconds === "number" && Number.isFinite(candidate.durationSeconds)
        ? candidate.durationSeconds
        : undefined,
    metadata:
      candidate.metadata && typeof candidate.metadata === "object"
        ? (candidate.metadata as Record<string, unknown>)
        : undefined,
  };
}

export async function PATCH(request: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const candidate = body as Record<string, unknown>;
  const sessionId = typeof candidate.sessionId === "string" ? candidate.sessionId : null;
  const rating = typeof candidate.satisfactionRating === "number" ? candidate.satisfactionRating : null;
  if (!sessionId || rating === null || rating < 1 || rating > 5) {
    return NextResponse.json({ ok: false, message: "sessionId ve satisfactionRating (1-5) gerekli" }, { status: 400 });
  }
  const ok = await updateSessionSatisfaction(therapistId, sessionId, rating);
  return NextResponse.json({ ok });
}

export async function POST(request: Request) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  const body = await request.json().catch(() => null);
  const payload = parsePayload(body);

  if (!payload) {
    return NextResponse.json(
      {
        ok: false,
        message: "Geçerli bir oyun oturumu gövdesi bekleniyor.",
      },
      { status: 400 }
    );
  }

  if (payload.clientId && !(await ownsClient(therapistId, payload.clientId))) {
    return NextResponse.json({ ok: false, message: "Danışan bulunamadı." }, { status: 404 });
  }

  const result = await insertSessionRun(therapistId, payload);

  if (!result.persisted) {
    const status = result.reason === "schema_missing" ? 409 : 503;
    const message =
      result.reason === "schema_missing"
        ? "Veritabanı bağlantısı var ancak şema henüz kurulmamış."
        : "DATABASE_URL tanımlanmadığı için oturum buluta yazılamadı.";

    return NextResponse.json({ ok: false, message }, { status });
  }

  return NextResponse.json({
    ok: true,
    id: result.id,
    playedAt: result.playedAt,
  });
}
