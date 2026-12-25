import { NextRequest, NextResponse } from "next/server";
import { createClientNote, deleteClientNote, getAllNotes, getClientNotes, ownsClient } from "@/lib/server/platform-db";
import { getSessionTherapistId } from "@/lib/server/session";
import type { NoteMode, SoapNoteContent } from "@/lib/platform-data";

const UNAUTHORIZED = { error: "Bu işlem için oturum açmanız gerekiyor." };
const NOT_FOUND = { error: "Danışan bulunamadı." };

export async function GET(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get("clientId");
  /* clientId verilmezse tüm danışanların son notları döner — Seans Notları
     ekranı akışı buradan kuruyor. */
  const notes = clientId ? await getClientNotes(therapistId, clientId) : await getAllNotes(therapistId);
  return NextResponse.json({ notes });
}

export async function POST(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Geçersiz JSON" }, { status: 400 }); }
  const { clientId, date, content, noteMode, soapContent } = body as {
    clientId?: string; date?: string; content?: string;
    noteMode?: NoteMode; soapContent?: SoapNoteContent;
  };
  if (!clientId || !date || !content?.trim()) {
    return NextResponse.json({ error: "clientId, date ve content zorunludur" }, { status: 400 });
  }
  if (!(await ownsClient(therapistId, clientId))) return NextResponse.json(NOT_FOUND, { status: 404 });
  const note = await createClientNote({ clientId, therapistId, date, content: content.trim(), noteMode, soapContent });
  if (!note) return NextResponse.json({ error: "Not kaydedilemedi" }, { status: 503 });
  return NextResponse.json({ note }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const therapistId = await getSessionTherapistId();
  if (!therapistId) return NextResponse.json(UNAUTHORIZED, { status: 401 });
  const { searchParams } = new URL(req.url);
  const noteId = searchParams.get("noteId");
  if (!noteId) return NextResponse.json({ error: "noteId gerekli" }, { status: 400 });
  await deleteClientNote(therapistId, noteId);
  return NextResponse.json({ ok: true });
}
