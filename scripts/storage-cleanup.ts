/**
 * Артық файлдарды тазалау (терминалдан). Әкімші панеліндегі «Артық файлдар» бетімен бірдей.
 *   npx tsx scripts/storage-cleanup.ts            → тек есеп
 *   npx tsx scripts/storage-cleanup.ts --apply    → өшіреді
 */
import { PrismaClient } from "@prisma/client";
import { analyzeStorage, applyCleanup, mb } from "../src/lib/cleanup";

async function main() {
  const db = new PrismaClient();
  const r = await analyzeStorage(db);
  console.log(`Қойма: ${r.where} — ${r.totalFiles} файл, ${mb(r.totalBytes)}`);
  console.log(`1) Ешқайда қолданылмайтын файлдар: ${r.orphans.length}`); for (const o of r.orphans) console.log(`   - ${o.label} (${mb(o.size)})`);
  console.log(`2) Бір сабақта қайталанған материалдар: ${r.duplicates.length}`); for (const d of r.duplicates) console.log(`   - ${d.label} (қалады: ${d.keep})`);
  console.log(`3) Әр сабақта бірдей файлдар (өшпейді): ${r.crossTopic.length}`); for (const c of r.crossTopic) console.log(`   - ${c}`);
  console.log(`4) Бір сабақта аты бірдей (өшпейді): ${r.sameName.length}`); for (const c of r.sameName) console.log(`   - ${c}`);
  console.log(`Босайтын орын: ${mb(r.freeBytes)}`);
  if (process.argv.includes("--apply")) console.log("ДАЙЫН:", await applyCleanup(db));
  await db.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
