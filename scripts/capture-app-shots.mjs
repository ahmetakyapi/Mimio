/**
 * Tanıtım sayfasındaki ürün önizlemesini gerçek uygulamadan yakalar.
 *
 * `capture-game-shots.mjs`ten ayrı bir betik, çünkü koşulları farklı:
 * oyun tahtaları saf istemci mantığıyla çalışır ve veritabanı istemez;
 * panel ise ancak gerçek veriyle bir şey söyler. Boş bir panelin ekran
 * görüntüsü tanıtım sayfasında işe yaramaz, uydurma veriyle doldurmak ise
 * tam da kaldırdığımız sahte ekran görüntüsüne geri dönmek olurdu.
 *
 * Bu yüzden burada taklit YOKTUR: demo hesabıyla gerçekten giriş yapılır,
 * ekranda görünen her sayı `scripts/seed-demo.mjs`in yazdığı gerçek
 * kayıtlardan gelir. Danışan adları kurgusaldır (seed verisi).
 *
 * Ön koşullar:
 *   .env.local içinde DATABASE_URL
 *   npm run db:seed        # demo hesabı + 8 danışan + seans geçmişi
 *   npm run dev            # ayrı bir terminalde
 *
 * Kullanım:
 *   node scripts/capture-app-shots.mjs
 */

import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";
const OUT_DIR = path.join(process.cwd(), "public", "app");

/** Önizleme en fazla ~1100px basılıyor; 2x için 2200 yeter. */
const OUTPUT_WIDTH = 2200;
const WEBP_QUALITY = 80;

/* Tanıtım sayfasının kullandığı ekranlar; telefon görüntüsü en sonda alınır. `nav` kenar çubuğundaki satırın adı. */
const SHOTS = [
  { key: "today", nav: null, height: 900, width: 1440 },
  { key: "games", nav: "Oyunlar", height: 820, width: 1280 },
  { key: "summary", nav: "İlerleme Raporu", height: 820, width: 1280 },
];

async function login(context, theme) {
  const page = await context.newPage();
  await page.addInitScript((t) => {
    localStorage.setItem("mimio-theme", t);
    localStorage.setItem("mimio-onboarding-completed-v1", new Date().toISOString());
  }, theme);
  await page.goto(APP_URL, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Giriş Yap" }).first().click();
  await page.getByRole("button", { name: "Demo Hesapla Keşfet" }).click();
  await page.getByRole("button", { name: "Haftalık Plan" }).first().waitFor({ timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.mouse.move(2, 2);
  // Geliştirme katmanları görüntüye girmesin.
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  return page;
}

async function save(page, name) {
  const file = path.join(OUT_DIR, `${name}.webp`);
  await sharp(await page.screenshot())
    .resize({ width: OUTPUT_WIDTH, withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toFile(file);
  console.log(`✓ ${name}`.padEnd(26) + `${(fs.statSync(file).size / 1024).toFixed(0)} kB`);
}

/** Hedef Tarama'yı sonuna kadar oynar: ortası `play`, sonucu `outcome`. */
async function playScan(page, theme) {
  await page.locator(".side-row", { hasText: "Oyunlar" }).click();
  await page.locator(".game-tile", { hasText: "Hedef Tarama" }).click();
  await page.getByRole("button", { name: "Oyunu Başlat" }).click();
  /* `play` çerçevesi neredeyse kare: dar ekranda tahta da yan panel de kırpılmadan sığar. */
  await page.setViewportSize({ width: 1040, height: 872 });
  for (let round = 0; round < 40 && !(await page.locator(".result").count()); round += 1) {
    await page.waitForTimeout(650);
    if (round === 5) await save(page, `play-${theme}`);
    const target = await page.locator(".target strong").textContent({ timeout: 1500 }).catch(() => null);
    if (!target) break;
    await page.locator(`.bgrid .blk[aria-label$=", ${target}"]`).first().click({ timeout: 1500 }).catch(() => {});
  }
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.waitForTimeout(2500);
  await save(page, `outcome-${theme}`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();

  try {
    for (const theme of ["light", "dark"]) {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
      const page = await login(context, theme);
      /* Çekim için oynanan oyun demo kayıtlarına yazılmasın. */
      await context.route("**/api/platform/sessions**", (route) =>
        route.request().method() === "POST" ? route.abort() : route.continue());

      for (const shot of SHOTS) {
        await page.setViewportSize({ width: shot.width, height: shot.height });
        if (shot.nav) await page.locator(".side-row", { hasText: shot.nav }).click();
        await page.waitForTimeout(2000);
        await save(page, `${shot.key}-${theme}`);
      }
      await playScan(page, theme);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(page.url());
      await page.locator(".tabbar").waitFor();
      await page.waitForTimeout(2000);
      await save(page, `phone-${theme}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

await main();
