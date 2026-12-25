"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { AuthError, assertAdmin } from "@/lib/auth";
import { IMAGE_EXTS, UploadError, adoptDirectUpload, removeStored, saveUpload } from "@/lib/storage";

// «Жоба туралы» бетіндегі адамдар. Әр әрекет алдымен assertAdmin() арқылы тексеріледі:
// батырмаларды жасыру жеткіліксіз, сұранысты кез келген адам тікелей жібере алады.
type Result = { error: string } | { ok: true };
const PHOTO_MB = 5;
const DECK_MB = 50;
const log = (actorId: string, action: string, target?: string) => db.activityLog.create({ data: { actorId, action, target } });

const num = (min: number, max: number) => z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number().int().min(min).max(max).nullable());
const schema = z.object({
  name: z.string().trim().max(80),
  contribution: z.string().trim().max(80),
  description: z.string().trim().max(600),
  grade: num(5, 11),
  quarter: num(1, 4),
});

async function guarded(run: (adminId: string) => Promise<Result>): Promise<Result> {
  try {
    const admin = await assertAdmin();
    const r = await run(admin.id);
    revalidatePath("/about");
    return r;
  } catch (e) {
    if (e instanceof AuthError || e instanceof UploadError) return { error: e.message };
    console.error("contributor action failed", e);
    return { error: "Сақтау мүмкін болмады. Қайта көріңіз." };
  }
}

/** Бар адамды өзгертеді; id бос болса, жаңа қатысушы қосады. */
export async function saveContributor(id: string | null, fd: FormData): Promise<Result> {
  return guarded(async (adminId) => {
    const p = schema.safeParse({
      name: fd.get("name") ?? "", contribution: fd.get("contribution") ?? "", description: fd.get("description") ?? "",
      grade: fd.get("grade"), quarter: fd.get("quarter"),
    });
    if (!p.success) return { error: "Сақтау мүмкін болмады. Қайта көріңіз." };
    const old = id ? await db.contributor.findUnique({ where: { id: String(id) } }) : null;
    if (id && !old) return { error: "Сақтау мүмкін болмады. Қайта көріңіз." };

    const file = fd.get("photo");
    let photoPath: string | null | undefined;
    if (file instanceof File && file.size > 0) photoPath = (await saveUpload(file, "contributors", IMAGE_EXTS, PHOTO_MB)).path;
    else if (fd.get("removePhoto") === "1") photoPath = null;
    const deck = fd.get("deck");
    let deckPath: string | null | undefined;
    if (typeof deck === "string" && deck.startsWith("__uploaded:")) deckPath = (await adoptDirectUpload(deck.slice(11), ["pdf"], DECK_MB)).path;
    else if (deck instanceof File && deck.size > 0) deckPath = (await saveUpload(deck, "contributors", ["pdf"], DECK_MB)).path;
    else if (fd.get("removeDeck") === "1") deckPath = null;
    const data = { ...p.data, ...(photoPath !== undefined && { photoPath }), ...(deckPath !== undefined && { deckPath }) };

    try {
      if (old) await db.contributor.update({ where: { id: old.id }, data });
      else {
        const max = await db.contributor.aggregate({ _max: { order: true } });
        await db.contributor.create({ data: { ...data, order: (max._max.order ?? 0) + 1 } });
      }
    } catch (e) {
      if (photoPath) await removeStored(photoPath);
      if (deckPath) await removeStored(deckPath);
      throw e;
    }
    if (photoPath !== undefined && old?.photoPath) await removeStored(old.photoPath);
    if (deckPath !== undefined && old?.deckPath) await removeStored(old.deckPath);
    await log(adminId, old ? "«Жоба туралы»: адам өзгертілді" : "«Жоба туралы»: адам қосылды", p.data.name || undefined);
    return { ok: true };
  });
}

/** Тек қатысушыны жоюға болады: идея авторы мен әзірлеушінің орны әрқашан қалады. */
export async function deleteContributor(id: string): Promise<Result> {
  return guarded(async (adminId) => {
    const c = await db.contributor.findUnique({ where: { id: String(id) } });
    if (!c || c.role !== "MEMBER") return { error: "Бұл әрекетке рұқсат жоқ" };
    await db.contributor.delete({ where: { id: c.id } });
    await removeStored(c.photoPath);
    await removeStored(c.deckPath);
    await log(adminId, "«Жоба туралы»: адам жойылды", c.name || undefined);
    return { ok: true };
  });
}

/** Екі қатысушының орнын ауыстырады. */
export async function swapContributors(a: string, b: string): Promise<Result> {
  return guarded(async () => {
    const [x, y] = await Promise.all([a, b].map((id) => db.contributor.findUnique({ where: { id: String(id) } })));
    if (!x || !y || x.role !== "MEMBER" || y.role !== "MEMBER") return { error: "Бұл әрекетке рұқсат жоқ" };
    await db.$transaction([
      db.contributor.update({ where: { id: x.id }, data: { order: y.order } }),
      db.contributor.update({ where: { id: y.id }, data: { order: x.order } }),
    ]);
    return { ok: true };
  });
}
