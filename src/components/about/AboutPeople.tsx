"use client";
import { useState, useTransition } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Code2, Database, GraduationCap, LayoutPanelLeft, Lightbulb, Network, Pencil, Plus, Rocket, Star, Users } from "lucide-react";
import Reveal from "@/components/Reveal";
import { swapContributors } from "@/app/actions/contributors";
import { useT } from "@/lib/i18n/client";
import PersonDialog from "./PersonDialog";
import Photo from "./Photo";
import s from "./about.module.css";

export type Person = {
  id: string;
  role: "AUTHOR" | "DEVELOPER" | "MEMBER";
  name: string;
  contribution: string;
  description: string;
  grade: number | null;
  quarter: number | null;
  photo: string | null;
  /** Әкімші бос қалдырған өрістердің орнына көрсетілетін мәтін. */
  autoLabel: string;
  autoText: string;
  topics: string[];
};

export default function AboutPeople({ people, isAdmin }: { people: Person[]; isAdmin: boolean }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [grade, setGrade] = useState(0);
  const [open, setOpen] = useState<Person | "new" | null>(null);
  const [error, setError] = useState("");
  const [moving, startMove] = useTransition();
  const edit = isAdmin && editing;

  const author = people.find((p) => p.role === "AUTHOR");
  const dev = people.find((p) => p.role === "DEVELOPER");
  const members = people.filter((p) => p.role === "MEMBER");
  const grades = [...new Set(members.flatMap((m) => (m.grade ? [m.grade] : [])))].sort((a, b) => a - b);
  const active = grades.includes(grade) ? grade : 0;
  const shown = active ? members.filter((m) => m.grade === active) : members;
  const nameOf = (p: Person) => p.name || t("Аты-жөні");
  const editBtn = (p: Person) => edit && (
    <div className={s.row}><button type="button" className="btn-ghost" onClick={() => setOpen(p)}><Pencil className="h-4 w-4" /> {t("Өңдеу")}</button></div>
  );
  const move = (a: Person, b: Person) => startMove(async () => {
    const r = await swapContributors(a.id, b.id).catch(() => ({ error: "Сақтау мүмкін болмады. Қайта көріңіз." }));
    setError("error" in r ? r.error : "");
  });

  return (
    <div className={`${s.root} ${edit ? s.edit : ""}`}>
      <section className={s.uni} aria-labelledby="about-title">
        <span className={`${s.aur} ${s.a1}`} aria-hidden /><span className={`${s.aur} ${s.a2}`} aria-hidden /><span className={`${s.aur} ${s.a3}`} aria-hidden />
        <span className={s.unigrid} aria-hidden />
        <div className={`${s.medal} ${s.in}`}>
          <span className={s.orbit} aria-hidden><i /></span>
          <span className={`${s.orbit} ${s.orbit2}`} aria-hidden><i /></span>
          <span className={s.glass} aria-hidden />
          <div className={s.ulogo}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/zhanibekov-logo-dark.png" alt="Zhanibekov University" />
            <span className={s.ushine} aria-hidden />
          </div>
        </div>
        <div className={s.unitx}>
          <span className={`${s.eyebrow} ${s.in}`} style={{ animationDelay: ".1s" }}><b />{t("Жоба туралы")}</span>
          <h1 id="about-title" className={s.in} style={{ animationDelay: ".2s" }}>{t("Жобаны")} <em>{t("Жәнібеков университетінің")}</em> {t("студенттері жасады")}</h1>
          <p className={s.in} style={{ animationDelay: ".35s" }}>{t("Informatika Hub: 5–11 сыныптарда сабақ беретін информатика мұғалімдеріне арналған цифрлық көмекші платформа.")}</p>
          <div className={s.stats}>
            <div className={`${s.st} ${s.in}`} style={{ animationDelay: ".5s" }}><span className={s.ic}><GraduationCap /></span><div><b>{t("4-курс")}</b><span>{t("студенттері")}</span></div></div>
            <div className={`${s.st} ${s.in}`} style={{ animationDelay: ".6s" }}><span className={s.ic}><Users /></span><div><b>1503-13</b><span>{t("тобы")}</span></div></div>
            <div className={`${s.st} ${s.gold} ${s.in}`} style={{ animationDelay: ".7s" }}><span className={s.ic}><Star /></span><div><b>Сулейменова Лаура</b><span>{t("ғылыми жетекші")}</span></div></div>
          </div>
        </div>
      </section>

      {isAdmin && (
        <div className={s.admin}>
          <span>{t("Мұны тек әкімші көреді. Карточканы басып, сурет пен мәтінді өзгертіңіз.")}</span>
          <button type="button" className={edit ? "btn-primary" : "btn-ghost"} aria-pressed={edit} onClick={() => setEditing(!editing)}>
            {edit ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />} {t(edit ? "Өңдеуді аяқтау" : "Өңдеу режимі")}
          </button>
          {error && <span role="alert" className={s.err}>{t(error)}</span>}
        </div>
      )}

      {author && (
        <article className={s.lead}>
          <div className={s.leadin}>
            <Photo src={author.photo} name={nameOf(author)} big hint={isAdmin} />
            <div className={s.txtb}>
              <div className={s.roles}><span className={s.role}><Lightbulb /> {t("Жоба идеясының авторы")}</span><span className={`${s.role} ${s.rolegold}`}><GraduationCap /> {t("Ғылыми жетекші")}</span></div>
              <h2>{nameOf(author)}</h2>
              <p className={s.say}>{t(author.description)}</p>
              <div className={s.gave}>
                <div><Lightbulb />{t("Бастапқы идея")}</div>
                <div><LayoutPanelLeft />{t("Сайт концепциясы")}</div>
                <div><Network />{t("Құрылымдық негіз")}</div>
              </div>
              {editBtn(author)}
            </div>
          </div>
        </article>
      )}

      {author && dev && <div className={s.link}><i /><span>{t("Идеядан дайын сайтқа")}</span></div>}

      {dev && (
        <article className={s.dev}>
          <div className={s.txtb}>
            <div className={s.roles}><span className={s.role}><Code2 /> {t("Жобаны әзірлеуші")}</span><span className={s.grp}>{t("1503-13 · 4 курс")}</span></div>
            <h2>{nameOf(dev)}</h2>
            <p className={s.say}>{t(dev.description)}</p>
            <div className={s.steps}>
              <span><LayoutPanelLeft />{t("Дизайн")}</span>
              <span><Code2 />{t("Бағдарламалау")}</span>
              <span><Database />{t("Дерекқор")}</span>
              <span><Rocket />{t("Іске қосу")}</span>
            </div>
            {editBtn(dev)}
          </div>
          <Photo src={dev.photo} name={nameOf(dev)} hint={isAdmin} />
        </article>
      )}

      <section className={s.team}>
        <div className={s.th}>
          <div>
            <h2>{t("Жобаға үлес қосқан қатысушылар")}</h2>
            <p>{t("Әр сыныптың әр тоқсанындағы материалдарды бір адам дайындады.")}</p>
          </div>
          <div className={s.chips} role="group" aria-label={t("Сынып бойынша сүзу")}>
            {[0, ...grades].map((g) => (
              <button key={g} type="button" aria-pressed={g === active} onClick={() => setGrade(g)}>{g ? t("{g}-сынып", { g }) : t("Барлығы")}</button>
            ))}
          </div>
        </div>
        <div className={s.grid}>
          {shown.map((m, i) => (
            <Reveal key={m.id} className={s.cell} delay={(i % 4) * 70}>
              <button type="button" className={s.m} onClick={() => setOpen(m)}>
                <Photo src={m.photo} name={nameOf(m)} hint={edit} />
                <span className={s.bd}>
                  <h3>{nameOf(m)}</h3>
                  <span className={s.grp}>{t("1503-13 · 4 курс")}</span>
                  <span className={s.q}>{m.contribution || m.autoLabel}</span>
                  <span className={s.ds}>{m.description || m.autoText}</span>
                  <span className={s.go}>{t(edit ? "Өңдеу" : "Толығырақ")} {edit ? <Pencil /> : <ArrowRight />}</span>
                </span>
              </button>
              {edit && (
                <div className={s.move}>
                  <button type="button" aria-label={t("Алға жылжыту")} title={t("Алға жылжыту")} disabled={moving || i === 0} onClick={() => move(m, shown[i - 1])}><ChevronLeft /></button>
                  <button type="button" aria-label={t("Артқа жылжыту")} title={t("Артқа жылжыту")} disabled={moving || i === shown.length - 1} onClick={() => move(m, shown[i + 1])}><ChevronRight /></button>
                </div>
              )}
            </Reveal>
          ))}
          {edit && <button type="button" className={s.add} onClick={() => setOpen("new")}><Plus /> {t("Қатысушы қосу")}</button>}
        </div>
      </section>

      <section className={s.goal}>
        <h2>{t("Мақсатымыз")}</h2>
        <div>
          <p>{t("Мұғалімнің сабаққа дайындалу уақытын қысқартып, сапалы материалдарды бір жерге жинау.")}</p>
          <p>{t("Мұнда презентациялар, бейнесабақтар, практикалық тапсырмалар, ҚМЖ, БЖБ мен ТЖБ және интерактивті ойындар сынып, тоқсан және тақырып бойынша жүйеленген.")}</p>
        </div>
      </section>

      <footer className={s.unifoot}><span>© 2026 · {t("Жәнібеков университеті")} · {t("1503-13 тобы")}</span><a href="https://zhanibekov.edu.kz" target="_blank" rel="noopener noreferrer">zhanibekov.edu.kz ↗</a></footer>
      {open && <PersonDialog key={open === "new" ? "new" : open.id} person={open === "new" ? null : open} defaultGrade={active || null} edit={edit} onClose={() => setOpen(null)} />}
    </div>
  );
}
