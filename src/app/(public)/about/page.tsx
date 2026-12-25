import AboutPeople, { type Person } from "@/components/about/AboutPeople";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return { title: (await getT())("Жоба туралы") };
}

export default async function About() {
  const [t, user, rows, topics] = await Promise.all([
    getT(),
    getCurrentUser(),
    db.contributor.findMany({ orderBy: [{ order: "asc" }, { createdAt: "asc" }] }),
    db.topic.findMany({
      where: { materials: { some: { published: true } } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
      select: { title: true, section: true, quarter: { select: { gradeId: true, number: true } } },
    }),
  ]);

  const people: Person[] = rows.map((c) => {
    const own = c.role === "MEMBER" && c.grade && c.quarter ? topics.filter((x) => x.quarter.gradeId === c.grade && x.quarter.number === c.quarter) : [];
    const list = own.slice(0, 2).map((x) => x.title).join(", ") + (own.length > 2 ? ` ${t("және т.б.")}` : "");
    const s = own.find((x) => x.section)?.section;
    const autoText = c.role !== "MEMBER" || !c.grade || !c.quarter ? ""
      : !own.length ? t("Материалдары сайтқа әлі қосылмаған.")
      : s ? t("«{s}» бөлімі. {n} тақырыптың материалдары: {list}", { s, n: own.length, list })
      : t("{n} тақырыптың материалдары: {list}", { n: own.length, list });
    return {
      id: c.id, role: c.role, name: c.name, contribution: c.contribution, description: c.description, grade: c.grade, quarter: c.quarter,
      photo: c.photoPath ? `/api/files/contributor/${c.id}?v=${c.updatedAt.getTime()}` : null,
      deck: c.deckPath ? `/api/files/deck/${c.id}?v=${c.updatedAt.getTime()}` : null,
      autoLabel: c.grade && c.quarter ? t("{g}-сынып, {q}-тоқсан", { g: c.grade, q: c.quarter }) : t("Жобаға үлес қосқан қатысушы"),
      autoText,
      topics: own.map((x) => x.title),
    };
  });

  return <AboutPeople people={people} isAdmin={user?.role === "ADMIN"} />;
}
