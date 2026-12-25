#!/usr/bin/env node
//
// Neon PostgreSQL şemasını oluşturur.
// Seed kullanıcıları uygulama arayüzündeki "Kayıt Ol" formuyla eklenir;
// bu script yalnızca tablo ve indeksleri hazırlar.
//
// Kullanım:
//   DATABASE_URL="postgres://..." node scripts/db-bootstrap.mjs
//   veya .env.local / .env dosyasından otomatik yüklenir.

import { existsSync, readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

/* ── Env yükleme ── */

if (!process.env.DATABASE_URL) {
  try {
    for (const f of [".env.local", ".env"]) {
      if (existsSync(f)) {
        const content = readFileSync(f, "utf-8");
        for (const line of content.split("\n")) {
          const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
          if (match && !process.env[match[1]]) {
            let val = match[2] ?? "";
            if (
              (val.startsWith('"') && val.endsWith('"')) ||
              (val.startsWith("'") && val.endsWith("'"))
            ) {
              val = val.slice(1, -1);
            }
            process.env[match[1]] = val;
          }
        }
      }
    }
  } catch {
    // ignore env loading errors
  }
}

if (!process.env.DATABASE_URL) {
  console.log(
    "⏭️  DATABASE_URL tanımlı değil — veritabanı bootstrap'ı atlanıyor.\n" +
      "    Bu normal bir durumdur, build devam edecek."
  );
  process.exit(0);
}

const sql = neon(process.env.DATABASE_URL);

/* ── Şema ── */

const SCHEMA_QUERIES = [
  "CREATE EXTENSION IF NOT EXISTS pgcrypto",

  `CREATE TABLE IF NOT EXISTS therapist_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name TEXT NOT NULL UNIQUE,
    clinic_name TEXT,
    specialty TEXT,
    username TEXT,
    password_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "ALTER TABLE therapist_profiles ADD COLUMN IF NOT EXISTS specialty TEXT",
  "ALTER TABLE therapist_profiles ADD COLUMN IF NOT EXISTS username TEXT",
  "ALTER TABLE therapist_profiles ADD COLUMN IF NOT EXISTS password_hash TEXT",
  `CREATE UNIQUE INDEX IF NOT EXISTS therapist_profiles_username_idx
     ON therapist_profiles (username)
     WHERE username IS NOT NULL AND username != ''`,

  `CREATE TABLE IF NOT EXISTS client_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name TEXT NOT NULL UNIQUE,
    age_group TEXT,
    primary_goal TEXT,
    support_level TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,

  `CREATE TABLE IF NOT EXISTS session_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    therapist_id UUID,
    therapist_name TEXT NOT NULL DEFAULT 'Mimio Demo',
    client_id UUID,
    client_name TEXT NOT NULL DEFAULT 'Demo Danışan',
    game_key TEXT NOT NULL,
    game_label TEXT NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0),
    source TEXT NOT NULL DEFAULT 'web-app',
    played_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    duration_seconds INTEGER,
    session_note TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb
  )`,
  "ALTER TABLE session_runs ADD COLUMN IF NOT EXISTS therapist_id UUID",
  "ALTER TABLE session_runs ADD COLUMN IF NOT EXISTS client_id UUID",
  "ALTER TABLE session_runs ADD COLUMN IF NOT EXISTS client_name TEXT NOT NULL DEFAULT 'Demo Danışan'",
  "ALTER TABLE session_runs ADD COLUMN IF NOT EXISTS duration_seconds INTEGER",
  "ALTER TABLE session_runs ADD COLUMN IF NOT EXISTS session_note TEXT",
  "CREATE INDEX IF NOT EXISTS session_runs_game_key_idx ON session_runs (game_key, played_at DESC)",
  "CREATE INDEX IF NOT EXISTS session_runs_played_at_idx ON session_runs (played_at DESC)",
  "CREATE INDEX IF NOT EXISTS session_runs_therapist_name_idx ON session_runs (therapist_name, played_at DESC)",
  "CREATE INDEX IF NOT EXISTS session_runs_client_name_idx ON session_runs (client_name, played_at DESC)",

  /*
   * Danışan profilinin sonradan eklenen alanları. Uygulama bunları okuyor;
   * eski bir veritabanında sütun yoksa sorgu düşüyordu.
   */
  "ALTER TABLE client_profiles ADD COLUMN IF NOT EXISTS difficulty_level TEXT",
  "ALTER TABLE client_profiles ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ",
  "ALTER TABLE client_profiles ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}'",
  "ALTER TABLE client_profiles ADD COLUMN IF NOT EXISTS birth_date DATE",

  /* Danışanın sahibi. Ad artık bütün hesaplarda değil, terapist içinde tekil. */
  "ALTER TABLE client_profiles ADD COLUMN IF NOT EXISTS therapist_id UUID",
  "ALTER TABLE client_profiles DROP CONSTRAINT IF EXISTS client_profiles_display_name_key",
  "CREATE UNIQUE INDEX IF NOT EXISTS client_profiles_owner_name_idx ON client_profiles (therapist_id, display_name)",

  /*
   * Aşağıdaki üç tablo şemada eksikti.
   *
   * `platform-db.ts` bunlara hem yazıyor hem okuyor ama bootstrap yalnızca
   * therapist_profiles / client_profiles / session_runs oluşturuyordu. Temiz
   * bir Neon veritabanında notlar, hedefler ve haftalık planlar sessizce
   * kayboluyordu: sorgular try/catch içinde olduğu için hata bile görünmüyor,
   * özellik yalnızca "çalışmıyor" gibi duruyordu.
   */
  `CREATE TABLE IF NOT EXISTS client_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL,
    therapist_id UUID,
    date DATE NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    note_mode TEXT,
    soap_content JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS client_notes_client_idx ON client_notes (client_id, created_at DESC)",

  `CREATE TABLE IF NOT EXISTS weekly_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL,
    therapist_id UUID,
    week_start_date DATE NOT NULL,
    days JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  /* saveWeeklyPlan ON CONFLICT (client_id, week_start_date) kullanıyor —
     bu benzersiz indeks olmadan upsert hata veriyor. */
  "CREATE UNIQUE INDEX IF NOT EXISTS weekly_plans_client_week_idx ON weekly_plans (client_id, week_start_date)",

  `CREATE TABLE IF NOT EXISTS client_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL,
    therapist_id UUID,
    title TEXT NOT NULL,
    description TEXT,
    target_value INTEGER NOT NULL DEFAULT 0,
    current_value INTEGER NOT NULL DEFAULT 0,
    deadline DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS client_goals_client_idx ON client_goals (client_id, created_at ASC)",
];

/* ── Çalıştır ── */

console.log("⏳  Şema oluşturuluyor…");

for (const query of SCHEMA_QUERIES) {
  await sql.query(query);
}

/* ── Sahipsiz danışanlar ──
   Sahip, danışanın kayıtlarını en çok tutan terapisttir. Herkese açık demo
   hesabı ancak başka kimsenin kaydı yoksa sahip sayılır. Hiç kaydı olmayan
   danışan uygulamanın sahibinin hesabına geçer. Yalnız boş alan doldurulur. */
const assigned = await sql.query(`
  UPDATE client_profiles c SET therapist_id = o.therapist_id
  FROM (
    SELECT DISTINCT ON (r.client_id) r.client_id, r.therapist_id
    FROM (
      SELECT client_id, therapist_id, COUNT(*) AS n FROM (
        SELECT client_id, therapist_id FROM session_runs
        UNION ALL SELECT client_id, therapist_id FROM client_notes
        UNION ALL SELECT client_id, therapist_id FROM weekly_plans
        UNION ALL SELECT client_id, therapist_id FROM client_goals
      ) a GROUP BY client_id, therapist_id
    ) r JOIN therapist_profiles t ON t.id = r.therapist_id
    ORDER BY r.client_id, (t.username IS NOT DISTINCT FROM 'demo'), r.n DESC, r.therapist_id
  ) o
  WHERE c.id = o.client_id AND c.therapist_id IS NULL
  RETURNING c.id`);
const rest = await sql.query(`
  UPDATE client_profiles c SET therapist_id = t.id FROM therapist_profiles t
  WHERE c.therapist_id IS NULL AND t.username = 'ahmetakyapi' RETURNING c.id`);
if (assigned.length + rest.length) {
  console.log(`   • ${assigned.length} danışan kayıtlarına göre, ${rest.length} danışan varsayılan olarak sahibine bağlandı`);
}

console.log("✅  Tablolar ve indeksler hazır.");
console.log("\n🎉  Mimio veritabanı hazır — Vercel deploy'a hazırsınız!");
console.log("    İlk terapist hesabını uygulamadaki Kayıt Ol formundan oluşturabilirsiniz.");
