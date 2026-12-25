import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { CURRICULUM, REMOVED, RENAMED, SECTIONS } from "./curriculum";
import { importContent, storeFile } from "./import-content";
import { existsSync } from "fs";
import { importGames } from "./games";
import { applyCleanup, mb } from "../src/lib/cleanup";
import { hashOf, loadSeedState } from "./seed-state";

const db = new PrismaClient();

const TYPES = [
  ["PRESENTATION", "Презентация"],
  ["VIDEO", "Бейнесабақ"],
  ["PRACTICE", "Практикалық тапсырма"],
  ["KMZH", "ҚМЖ"],
  ["RESOURCE", "Қосымша ресурс"],
  ["INTERACTIVE", "Интерактивті тапсырма"],
  ["GAME_LINK", "Ойын (гемификация)"],
];

async function main() {
  await db.role.upsert({ where: { key: "USER" }, update: {}, create: { key: "USER", name: "Пайдаланушы" } });
  const admin = await db.role.upsert({ where: { key: "ADMIN" }, update: {}, create: { key: "ADMIN", name: "Әкімші" } });

  for (const [key, name] of TYPES) await db.materialType.upsert({ where: { key }, update: { name }, create: { key, name } });

  for (let g = 5; g <= 11; g++) {
    await db.grade.upsert({ where: { id: g }, update: {}, create: { id: g, title: `${g}-сынып` } });
    for (let q = 1; q <= 4; q++)
      await db.quarter.upsert({ where: { gradeId_number: { gradeId: g, number: q } }, update: {}, create: { gradeId: g, number: q } });
  }

  // Тақырыптар тізімі әр тоқсан үшін тек кодтағы тізім өзгергенде ғана қолданылады.
  // Әйтпесе әкімші сайттан өзгерткен тақырыптар (атауы, реті, жойылғаны) сақталады.
  const state = await loadSeedState(db);

  // 2026-12: робот дауысы әдепкіде өшірулі. Бар аккаунттарда бір рет өшіреміз,
  // кейін әр мұғалім баптаулардан өзі қосады (бұл қадам қайта орындалмайды).
  if (!state.has("voice-default-off")) {
    await db.user.updateMany({ data: { voiceOn: false } });
    await state.mark("voice-default-off");
  }
  // 2026-12: сайт әдепкіде түнгі режимде. Бұрын «Қарапайым режим» сақталған аккаунттарды бір рет түнгіге ауыстырамыз.
  if (!state.has("theme-default-dark")) {
    await db.user.updateMany({ where: { theme: "light" }, data: { theme: null } });
    await state.mark("theme-default-dark");
  }
  const qKeys = new Set<string>([
    ...Object.entries(CURRICULUM).flatMap(([g, qs]) => Object.keys(qs).map((q) => `${g}-${q}`)),
    ...RENAMED.map((r) => `${r.grade}-${r.quarter}`),
    ...REMOVED.map((r) => `${r.grade}-${r.quarter}`),
  ]);
  const removedTopics: { title: string; quarterId: number }[] = [];
  for (const k of qKeys) {
    const [g, q] = k.split("-").map(Number);
    const titles = (CURRICULUM as Record<string, Record<string, string[]>>)[String(g)]?.[String(q)] ?? [];
    const section = SECTIONS[k] ?? null;
    const renames = RENAMED.filter((r) => r.grade === g && r.quarter === q);
    const removed = REMOVED.filter((r) => r.grade === g && r.quarter === q);
    const hash = hashOf({ titles, section, renames, removed });
    if (state.has(`q:${k}`, hash)) continue;
    const quarter = await db.quarter.findUniqueOrThrow({ where: { gradeId_number: { gradeId: g, number: q } } });

    // Атауы өзгерген тақырыптар: материалдары сақталып, жаңа атауға ауысады.
    for (const r of renames) {
      const from = await db.topic.findFirst({ where: { quarterId: quarter.id, title: r.from } });
      if (from && !(await db.topic.findFirst({ where: { quarterId: quarter.id, title: r.to } }))) {
        await db.topic.update({ where: { id: from.id }, data: { title: r.to } });
        // Материал атауларындағы ескі тақырып атауын да жаңартамыз.
        for (const m of await db.material.findMany({ where: { topicId: from.id, title: { startsWith: `${r.from}:` } } }))
          await db.material.update({ where: { id: m.id }, data: { title: r.to + m.title.slice(r.from.length) } });
      }
    }

    // Тақырыптар: бар болса өзгертілмейді, жоқтары қосылады.
    for (const [i, title] of titles.entries()) {
      const found = await db.topic.findFirst({ where: { quarterId: quarter.id, title } });
      if (!found) await db.topic.create({ data: { quarterId: quarter.id, title, order: i + 1, section } });
      else if (found.order !== i + 1 || found.section !== section) await db.topic.update({ where: { id: found.id }, data: { order: i + 1, section } });
    }

    // Алынған тақырыптар манифесттегі "remove" жазбалары орындалғаннан кейін өшіріледі
    // (сол тақырыптағы ескі материалдар алдымен өшуі керек).
    removedTopics.push(...removed.map((r) => ({ ...r, quarterId: quarter.id })));
    await state.mark(`q:${k}`, hash);
  }

  await importContent(db, state);

  // 2026-12: 9-3 «Сұрыптау» тақырыбы алынды — ондағы ойындар «Элементтердің орнын ауыстыру» сабағына көшеді.
  if (!state.has("9-3-sort-games-move")) {
    const where = (title: string) => ({ title, quarter: { gradeId: 9, number: 3 } });
    const from = await db.topic.findFirst({ where: where("Сұрыптау") });
    const to = await db.topic.findFirst({ where: where("Элементтердің орнын ауыстыру") });
    if (from && to) await db.game.updateMany({ where: { topicId: from.id }, data: { topicId: to.id } });
    await state.mark("9-3-sort-games-move");
  }

  // 2026-12: 5-2 «Растрлық және векторлық суреттерді салыстыру» алынды — ойыны «Векторлық кескінді құру» сабағына көшеді.
  if (!state.has("5-2-compare-games-move")) {
    const where = (title: string) => ({ title, quarter: { gradeId: 5, number: 2 } });
    const from = await db.topic.findFirst({ where: where("Растрлық және векторлық суреттерді салыстыру") });
    const to = await db.topic.findFirst({ where: where("Векторлық кескінді құру") });
    if (from && to) await db.game.updateMany({ where: { topicId: from.id }, data: { topicId: to.id } });
    await state.mark("5-2-compare-games-move");
  }

  // 2026-12-07: 8-1 «Заманауи кибер қауіп-қатер» алынды — ойындары «Желідегі қауіпсіздік» сабағына көшеді.
  if (!state.has("8-1-cyber-games-move")) {
    const where = (title: string) => ({ title, quarter: { gradeId: 8, number: 1 } });
    const from = await db.topic.findFirst({ where: where("Заманауи кибер қауіп-қатер") });
    const to = await db.topic.findFirst({ where: where("Желідегі қауіпсіздік") });
    if (from && to) await db.game.updateMany({ where: { topicId: from.id }, data: { topicId: to.id } });
    await state.mark("8-1-cyber-games-move");
  }

  // 2026-12-07: бір сабақта бір сілтеме екі рет тұрса (бірдей түр + бірдей URL), біреуі ғана қалады.
  if (!state.has("link-dedupe-1")) {
    const links = await db.material.findMany({ where: { externalUrl: { not: null }, topicId: { not: null } }, orderBy: [{ views: "desc" }, { createdAt: "asc" }], select: { id: true, topicId: true, typeId: true, externalUrl: true } });
    const seen = new Set<string>(); const extra: string[] = [];
    for (const l of links) { const k = `${l.topicId}|${l.typeId}|${l.externalUrl!.trim().replace(/\/+$/, "")}`; if (seen.has(k)) extra.push(l.id); else seen.add(k); }
    if (extra.length) { await db.material.deleteMany({ where: { id: { in: extra } } }); console.log(`Қайталанған сілтемелер өшірілді: ${extra.length}`); }
    await state.mark("link-dedupe-1");
  }

  // 2026-12: 10-1 тек 5 сабақ қалды — алынған тақырыптардағы ойындар тақырыпсыз «Ойындар» бөлімінде қалады.
  if (!state.has("10-1-removed-games-detach")) {
    const titles = REMOVED.filter((r) => r.grade === 10 && r.quarter === 1).map((r) => r.title);
    await db.game.updateMany({ where: { topic: { title: { in: titles }, quarter: { gradeId: 10, number: 1 } } }, data: { topicId: null } });
    await state.mark("10-1-removed-games-detach");
  }

  for (const r of removedTopics) {
    const t = await db.topic.findFirst({
      where: { title: r.title, quarterId: r.quarterId },
      include: { _count: { select: { materials: true, assessments: true, games: true } } },
    });
    if (!t) continue;
    if (t._count.materials + t._count.assessments === 0) {
      // Тек ойыны бар тақырып: ойындар «Ойындар» бөлімінде тақырыпсыз қалады.
      if (t._count.games) await db.game.updateMany({ where: { topicId: t.id }, data: { topicId: null } });
      await db.topic.delete({ where: { id: t.id } });
    } else console.log(`Өшірілмеді (материалы бар): ${r.title}`);
  }
  // 2026-12-23: бұрын ойыны болғандықтан қалып қойған «алынған» тақырыптарды бір рет тазалау.
  if (!state.has("removed-topics-sweep-1")) {
    for (const r of REMOVED) {
      const t = await db.topic.findFirst({
        where: { title: r.title, quarter: { gradeId: r.grade, number: r.quarter } },
        include: { _count: { select: { materials: true, assessments: true } } },
      });
      if (!t || t._count.materials + t._count.assessments > 0) continue;
      await db.game.updateMany({ where: { topicId: t.id }, data: { topicId: null } });
      await db.topic.delete({ where: { id: t.id } });
    }
    await state.mark("removed-topics-sweep-1");
  }
  await importGames(db, state);

  // 2026-12 (қайта 2026-12-07): артық файлдарды тазалау (әкімші «Артық файлдар» бетіндегі батырмамен бірдей):
  // ешқайда қолданылмайтын файлдар және бір сабақта қайталанған бірдей материалдар. Сабақтағы материалдарға тимейді.
  if (!state.has("storage-cleanup-2")) {
    try {
      const r = await applyCleanup(db);
      console.log(`Артық файлдар тазаланды: ${r.files} файл, ${r.rows} қайталанған материал, ${mb(r.freed)} босады`);
      await db.activityLog.create({ data: { action: "storage.cleanup", target: `${r.files} файл, ${r.rows} материал, ${mb(r.freed)}` } }).catch(() => null);
      await state.mark("storage-cleanup-2");
    } catch (e) {
      console.error("Артық файлдарды тазалау сәтсіз (келесі жаңартуда қайта көреді):", (e as Error).message);
    }
  }

  // «Жоба туралы» беті: 26 орын бір рет жасалады (есімдер бос). Кейін әкімшінің өзгерістері сақталады.
  if (!state.has("contributors-1")) {
    if ((await db.contributor.count()) === 0) {
      const members = [5, 6, 7, 8, 9, 10].flatMap((grade) => [1, 2, 3, 4].map((quarter) => ({ grade, quarter })));
      await db.contributor.createMany({
        data: [
          { role: "AUTHOR", order: 1, description: "Жобаның бастапқы идеясын, сайттың концепциясын және құрылымдық негізін ұсынды." },
          { role: "DEVELOPER", order: 2, description: "Жобаны техникалық тұрғыда жүзеге асырып, сайтты жасады және идеяны мұғалімдер қолданатын нақты өнімге айналдырды." },
          ...members.map((m, i) => ({ ...m, order: i + 3 })),
        ],
      });
    }
    await state.mark("contributors-1");
  }

  // 2026-12-25: студенттердің қорғау презентациялары (content/defense/<сынып>-<тоқсан>.pdf).
  // Сол сынып-тоқсанның қатысушысына бір рет қосылады; әкімші өзі қойған презентацияға тимейді.
  if (!state.has("defense-decks-1")) {
    let added = 0;
    for (const grade of [5, 6, 7, 8, 9, 10, 11]) for (const quarter of [1, 2, 3, 4]) {
      const rel = `defense/${grade}-${quarter}.pdf`;
      if (!existsSync(`content/${rel}`)) continue;
      const c = await db.contributor.findFirst({ where: { role: "MEMBER", grade, quarter, deckPath: null } });
      if (!c) continue;
      const f = await storeFile(rel);
      await db.contributor.update({ where: { id: c.id }, data: { deckPath: f.path } });
      added++;
    }
    console.log(`Қорғау презентациялары қосылды: ${added}`);
    await state.mark("defense-decks-1");
  }

  // Бірінші әкімші тек осы жерде, ортаның айнымалылары арқылы жасалады.
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    await db.user.upsert({
      where: { email },
      update: { roleId: admin.id },
      create: { email, name: process.env.ADMIN_NAME ?? "Әкімші", passwordHash: await bcrypt.hash(password, 12), roleId: admin.id },
    });
    console.log(`Әкімші дайын: ${email}`);
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD берілмеген, әкімші жасалмады.");
  }

}

main().finally(() => db.$disconnect());
