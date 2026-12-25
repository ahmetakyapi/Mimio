import { NextRequest, NextResponse } from "next/server";
import { createClientGoal, deleteClientGoal, getClientGoals, ownsClient, updateClientGoal } from "@/lib/server/platform-db";
import { getSessionTherapistId } from "@/lib/server/session";
import type { ClientGoalCreatePayload, ClientGoalUpdatePayload } from "@/lib/platform-data";

const UNAUTHORIZED = { error: "Bu işlem için oturum açmanız gerekiyor." };
const NOT_FOUND = { error: "Danışan bulunamadı." };

export async function GET(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId");
  if (!clientId) return NextResponse.json({ error: "clientId gerekli" }, { status: 400 });
  const goals = await getClientGoals(therapistId, clientId);
  return NextResponse.json({ goals });
}

export async function POST(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 }); }
  const payload = body as Partial<ClientGoalCreatePayload>;
  if (!payload.clientId || !payload.title?.trim()) {
    return NextResponse.json({ error: "clientId ve title zorunludur" }, { status: 400 });
  }
  if (!(await ownsClient(therapistId, payload.clientId))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const goal = await createClientGoal({ ...(payload as ClientGoalCreatePayload), therapistId });
  if (!goal) return NextResponse.json({ error: "Hedef kaydedilemedi" }, { status: 503 });
  return NextResponse.json({ goal }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 }); }
  const payload = body as Partial<ClientGoalUpdatePayload>;
  if (!payload.goalId) return NextResponse.json({ error: "goalId gerekli" }, { status: 400 });
  const goal = await updateClientGoal(therapistId, payload as ClientGoalUpdatePayload);
  if (!goal) return NextResponse.json({ error: "Hedef güncellenemedi" }, { status: 503 });
  return NextResponse.json({ goal });
}

export async function DELETE(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  const { searchParams } = new URL(req.url);
  const goalId = searchParams.get("goalId");
  if (!goalId) return NextResponse.json({ error: "goalId gerekli" }, { status: 400 });
  await deleteClientGoal(therapistId, goalId);
  return NextResponse.json({ ok: true });
}
