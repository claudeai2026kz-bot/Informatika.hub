/**
 * Артық файлдарды табу және тазалау (әкімші бетінде және scripts/storage-cleanup.ts скриптінде қолданылады).
 *  1) Қоймадағы ешбір материалға, БЖБ/ТЖБ-ға, аватарға байланбаған «жетім» файлдар (1 тәуліктен ескі).
 *  2) Бір тақырыптағы бірдей түрдегі, мазмұны дәл бірдей материалдардың артық көшірмелері
 *     (ең көп қаралғаны, тең болса ең ертесі қалады; таңдаулылар, пікірлер, бағалар соған көшеді).
 *  3) Әр сабақта қайталанған бірдей файлдар және 4) бір сабақта аты бірдей материалдар — тек мәлімет.
 */
import type { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";
import { readdir, readFile, stat, unlink } from "fs/promises";
import path from "path";

const DAY = 24 * 3600 * 1000;
const clean = (v?: string) => v?.replace(/^[\s"']+|[\s"']+$/g, "").replace(/[\r\n]/g, "") || undefined;
const SB_URL = clean(process.env.SUPABASE_URL)?.replace(/\/+$/, "");
const SB_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim().split(".").map((x) => x.replace(/[^A-Za-z0-9_-]/g, "")).join(".") || undefined;
const BUCKET = clean(process.env.SUPABASE_BUCKET) ?? "files";
const cloud = !!(SB_URL && SB_KEY);
const ROOT = path.resolve(process.env.STORAGE_DIR ?? "./storage");

type Obj = { path: string; size: number; hash: string; created: number };

async function sb(p: string, init: RequestInit = {}) {
  const r = await fetch(`${SB_URL}/storage/v1/${p}`, { ...init, cache: "no-store", headers: { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY!, "Content-Type": "application/json", ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r;
}

async function listCloud(prefix = ""): Promise<Obj[]> {
  const out: Obj[] = [];
  for (let offset = 0; ; offset += 1000) {
    const rows = (await (await sb(`object/list/${BUCKET}`, { method: "POST", body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }) })).json()) as
      { name: string; id: string | null; created_at?: string; metadata?: { size?: number; eTag?: string } }[];
    for (const r of rows) {
      const full = prefix ? `${prefix}/${r.name}` : r.name;
      if (r.id === null) out.push(...(await listCloud(full)));
      else out.push({ path: full, size: r.metadata?.size ?? 0, hash: (r.metadata?.eTag ?? "").replace(/"/g, ""), created: Date.parse(r.created_at ?? "") || 0 });
    }
    if (rows.length < 1000) break;
  }
  return out;
}

async function listLocal(dir = ROOT): Promise<Obj[]> {
  const out: Obj[] = [];
  let ents: import("fs").Dirent[] = [];
  try { ents = await readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await listLocal(full)));
    else {
      const st = await stat(full);
      out.push({ path: path.relative(ROOT, full).split(path.sep).join("/"), size: st.size, hash: createHash("md5").update(await readFile(full)).digest("hex"), created: st.mtimeMs });
    }
  }
  return out;
}

async function removeObjects(paths: string[]) {
  if (!paths.length) return;
  if (cloud) {
    for (let i = 0; i < paths.length; i += 100) await sb(`object/${BUCKET}`, { method: "DELETE", body: JSON.stringify({ prefixes: paths.slice(i, i + 100) }) });
  } else {
    for (const p of paths) await unlink(path.join(ROOT, p)).catch(() => null);
  }
}

export const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} МБ`;

export type CleanupItem = { id: string; label: string; size: number; keep?: string };
export type CleanupReport = {
  where: string;
  totalFiles: number;
  totalBytes: number;
  orphans: CleanupItem[];          // id = қоймадағы жол
  duplicates: CleanupItem[];       // id = өшірілетін материал id
  crossTopic: string[];
  sameName: string[];
  freeBytes: number;
};

async function collect(db: PrismaClient) {
  const objects = cloud ? await listCloud() : await listLocal();
  const byPath = new Map(objects.map((o) => [o.path, o]));
  const [materials, assessments, users, contributors] = await Promise.all([
    db.material.findMany({ select: { id: true, title: true, typeId: true, topicId: true, filePath: true, previewPath: true, views: true, createdAt: true, gradeId: true, topic: { select: { title: true } } } }),
    db.assessment.findMany({ select: { filePath: true, previewPath: true, answersPath: true } }),
    db.user.findMany({ select: { avatarPath: true } }),
    db.contributor.findMany({ select: { photoPath: true } }),
  ]);
  const used = new Set<string>();
  for (const m of materials) for (const p of [m.filePath, m.previewPath]) if (p) used.add(p);
  for (const a of assessments) for (const p of [a.filePath, a.previewPath, a.answersPath]) if (p) used.add(p);
  for (const u of users) if (u.avatarPath) used.add(u.avatarPath);
  for (const c of contributors) if (c.photoPath) used.add(c.photoPath);
  return { objects, byPath, materials, used };
}

export async function analyzeStorage(db: PrismaClient): Promise<CleanupReport> {
  const { objects, byPath, materials, used } = await collect(db);
  type M = (typeof materials)[number];
  const where = (m: M) => `${m.gradeId}-сынып «${m.topic?.title ?? "—"}»`;

  const orphans = objects.filter((o) => !used.has(o.path) && Date.now() - o.created > DAY)
    .map((o) => ({ id: o.path, label: o.path, size: o.size }));

  const groups = new Map<string, M[]>();
  for (const m of materials) {
    const o = m.filePath ? byPath.get(m.filePath) : undefined;
    if (!m.topicId || !o?.hash) continue;
    const k = `${m.topicId}|${m.typeId}|${o.size}|${o.hash}`;
    groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  const duplicates: CleanupItem[] = [];
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const [keep, ...rest] = [...g].sort((a, b) => b.views - a.views || +a.createdAt - +b.createdAt);
    for (const d of rest) {
      const size = (byPath.get(d.filePath!)?.size ?? 0) + (d.previewPath && d.previewPath !== keep.previewPath ? byPath.get(d.previewPath)?.size ?? 0 : 0);
      duplicates.push({ id: d.id, label: `${where(d)}: ${d.title}`, size, keep: keep.title });
    }
  }

  const cross = new Map<string, M[]>();
  for (const m of materials) {
    const o = m.filePath ? byPath.get(m.filePath) : undefined;
    if (o?.hash) cross.set(`${o.size}|${o.hash}`, [...(cross.get(`${o.size}|${o.hash}`) ?? []), m]);
  }
  const crossTopic = [...cross.values()].filter((g) => new Set(g.map((m) => m.topicId)).size > 1)
    .map((g) => g.map((m) => `${where(m)}: ${m.title}`).join("  |  "));

  const dropped = new Set(duplicates.map((d) => d.id));
  const names = new Map<string, M[]>();
  for (const m of materials) if (m.topicId && !dropped.has(m.id)) { const k = `${m.topicId}|${m.typeId}|${m.title.trim().toLowerCase()}`; names.set(k, [...(names.get(k) ?? []), m]); }
  const sameName = [...names.values()].filter((g) => g.length > 1).map((g) => `${where(g[0])}: ${g[0].title} × ${g.length}`);

  return {
    where: cloud ? `Supabase (${BUCKET})` : ROOT,
    totalFiles: objects.length,
    totalBytes: objects.reduce((s, o) => s + o.size, 0),
    orphans, duplicates, crossTopic, sameName,
    freeBytes: [...orphans, ...duplicates].reduce((s, i) => s + i.size, 0),
  };
}

/** Есепті қайта есептеп (ескірген болмасын), артықтарды өшіреді. */
export async function applyCleanup(db: PrismaClient) {
  const r = await analyzeStorage(db);
  const { materials } = await collect(db);
  const byId = new Map(materials.map((m) => [m.id, m]));
  let rows = 0;
  for (const d of r.duplicates) {
    const drop = byId.get(d.id);
    const keep = materials.find((m) => m.title === d.keep && m.topicId === drop?.topicId && m.id !== d.id);
    if (!drop || !keep) continue;
    for (const f of await db.favorite.findMany({ where: { materialId: drop.id } }))
      await db.favorite.update({ where: { id: f.id }, data: { materialId: keep.id } }).catch(() => db.favorite.delete({ where: { id: f.id } }));
    await db.comment.updateMany({ where: { materialId: drop.id }, data: { materialId: keep.id } });
    for (const rv of await db.review.findMany({ where: { materialId: drop.id } }))
      await db.review.update({ where: { id: rv.id }, data: { materialId: keep.id } }).catch(() => db.review.delete({ where: { id: rv.id } }));
    await db.material.delete({ where: { id: drop.id } });
    rows++;
    for (const p of [drop.filePath, drop.previewPath]) {
      if (!p || p === keep.filePath || p === keep.previewPath) continue;
      const still = await db.material.count({ where: { OR: [{ filePath: p }, { previewPath: p }] } });
      if (!still) await removeObjects([p]);
    }
  }
  await removeObjects(r.orphans.map((o) => o.id));
  return { files: r.orphans.length, rows, freed: r.freeBytes };
}
