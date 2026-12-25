/**
 * Üretim derlemesinde örnek veriyi bir kez, yalnız ekleyerek yazar
 * (`seed-demo.mjs --ekle`). Önizleme derlemelerinde çalışmaz; hata verirse
 * yayını durdurmaz, uygulama veriden bağımsız açılır.
 */
import { spawnSync } from "node:child_process";

if (process.env.VERCEL_ENV === "production") {
  for (const account of [[], ["--hesap=demo"]]) {
    const run = spawnSync(process.execPath, ["scripts/seed-demo.mjs", "--ekle", ...account], { stdio: "inherit" });
    if (run.status !== 0) console.warn("⚠  Örnek veri eklenemedi, yayın sürüyor.");
  }
}
