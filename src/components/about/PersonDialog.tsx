"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Download, FileUp, ImageUp, Loader2, Maximize2, Presentation, X } from "lucide-react";
import { deleteContributor, saveContributor } from "@/app/actions/contributors";
import { signUpload } from "@/app/actions/admin";
import PdfFrame from "@/components/PdfFrame";
import { useT } from "@/lib/i18n/client";
import type { Person } from "./AboutPeople";
import Photo from "./Photo";
import s from "./about.module.css";

const FAILED = "Сақтау мүмкін болмады. Қайта көріңіз.";

/** Телефон суреті 5–10 МБ болады, ал хостинг бір сұраныста 4,5 МБ-тан артық қабылдамайды: браузерде кішірейтеміз. */
async function shrink(file: File, side: number) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, side / Math.min(bmp.width, bmp.height), 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; // мөлдір PNG қара болып кетпеуі үшін
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86));
  if (!blob) throw new Error("toBlob");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

/** PDF хостинг шегінен (4,5 МБ) үлкен болуы мүмкін: бұлт қосулы болса, тікелей Supabase-ке жүктейміз. */
async function uploadDeck(file: File): Promise<string | File> {
  const signed = await signUpload(file.name, file.size);
  if (!signed) return file;
  if ("error" in signed) throw new Error(signed.error);
  const res = await fetch(signed.url, { method: "PUT", body: file, headers: { "Content-Type": "application/pdf", "x-upsert": "false" } });
  if (!res.ok) throw new Error("Презентацияны жүктеу мүмкін болмады. Интернетті тексеріп, қайталап көріңіз.");
  return `__uploaded:${JSON.stringify({ path: signed.path, name: file.name })}`;
}

export default function PersonDialog({ person, defaultGrade, edit, onClose }: { person: Person | null; defaultGrade: number | null; edit: boolean; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState(person?.photo ?? null);
  const [error, setError] = useState("");
  const [deck, setDeck] = useState<File | null>(null);
  const [dropDeck, setDropDeck] = useState(false);
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const main = !!person && person.role !== "MEMBER";
  const name = person?.name || t("Аты-жөні");

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const run = (act: () => Promise<{ error: string } | { ok: true }>) => start(async () => {
    const r = await act().catch((e) => ({ error: e instanceof Error && e.message.length > 20 ? e.message : FAILED }));
    if ("error" in r) setError(r.error);
    else ref.current?.close();
  });

  async function pick(file?: File) {
    if (!file) return;
    try {
      const f = await shrink(file, main ? 1000 : 640);
      setPhoto(f);
      setPreview(URL.createObjectURL(f));
      setError("");
    } catch {
      setError("Бұл сурет ашылмады. JPG, PNG немесе WEBP таңдаңыз.");
    }
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (photo) fd.set("photo", photo);
    else if (person?.photo && !preview) fd.set("removePhoto", "1");
    fd.delete("deck");
    if (dropDeck) fd.set("removeDeck", "1");
    run(async () => {
      if (deck) fd.set("deck", await uploadDeck(deck));
      return saveContributor(person?.id ?? null, fd);
    });
  }

  return (
    <dialog ref={ref} className={`${s.dlg} ${!edit && person?.deck ? s.wide : ""}`} aria-label={name} onClose={onClose} onClick={(e) => { if (!edit && e.target === ref.current) ref.current?.close(); }}>
      <button type="button" className={s.x} aria-label={t("Жабу")} onClick={() => ref.current?.close()}><X /></button>
      {edit ? (
        <form className={s.dg} onSubmit={submit}>
          <Photo src={preview} name={name}>
            <span className={s.up}>
              <input id="person-photo" className={s.vh} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
              <label htmlFor="person-photo" className="btn-ghost cursor-pointer"><ImageUp className="h-4 w-4" /> {t("Сурет жүктеу")}</label>
              {preview && <button type="button" className="btn-ghost" onClick={() => { setPhoto(null); setPreview(null); }}>{t("Суретті алып тастау")}</button>}
            </span>
          </Photo>
          <div className={s.r}>
            <h2>{t(person ? "Өңдеу" : "Қатысушы қосу")}</h2>
            <label className={s.field}>{t("Аты-жөні")}<input type="text" name="name" maxLength={80} defaultValue={person?.name} autoComplete="off" /></label>
            {!main && (
              <>
                <div className={s.two}>
                  <label className={s.field}>{t("Сынып")}
                    <select name="grade" defaultValue={person ? person.grade ?? "" : defaultGrade ?? ""}><option value="">{t("Көрсетілмеген")}</option>{[5, 6, 7, 8, 9, 10, 11].map((n) => <option key={n}>{n}</option>)}</select>
                  </label>
                  <label className={s.field}>{t("Тоқсан")}
                    <select name="quarter" defaultValue={person?.quarter ?? ""}><option value="">{t("Көрсетілмеген")}</option>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select>
                  </label>
                </div>
                <label className={s.field}>{t("Жобаға қосқан үлесі")}<input type="text" name="contribution" maxLength={80} defaultValue={person?.contribution} placeholder={person?.autoLabel} autoComplete="off" /></label>
              </>
            )}
            <label className={s.field}>{t("Атқарған жұмысы")}<textarea name="description" maxLength={600} defaultValue={person?.description} placeholder={person?.autoText ? `${t("Бос қалдырсаңыз, осы мәтін автоматты көрсетіледі")}: ${person.autoText}` : undefined} /></label>
            {!main && (
              <div className={s.field}>{t("Қорғау презентациясы (PDF)")}
                <div className={s.row}>
                  <input id="person-deck" className={s.vh} type="file" name="deck" accept="application/pdf,.pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setDeck(f); setDropDeck(false); setError(""); } e.target.value = ""; }} />
                  <label htmlFor="person-deck" className="btn-ghost cursor-pointer"><FileUp className="h-4 w-4" /> {t(deck || (person?.deck && !dropDeck) ? "Ауыстыру" : "PDF жүктеу")}</label>
                  {(deck || (person?.deck && !dropDeck)) && <button type="button" className="btn-ghost" onClick={() => { setDeck(null); setDropDeck(!!person?.deck); }}>{t("Алып тастау")}</button>}
                </div>
                <span className={s.hint}>{deck ? deck.name : person?.deck && !dropDeck ? t("Презентация жүктелген") : t("PowerPoint файлын алдымен PDF етіп сақтаңыз (50 МБ-қа дейін)")}</span>
              </div>
            )}
            {error && <p role="alert" className={s.err}>{t(error)}</p>}
            <div className={s.row}>
              <button className="btn-primary" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {t(pending ? "Күте тұрыңыз…" : "Сақтау")}</button>
              {person && !main && (
                <button type="button" className="btn-danger" disabled={pending} onClick={() => (sure ? run(() => deleteContributor(person.id)) : setSure(true))}>{t(sure ? "Иә, жою" : "Жою")}</button>
              )}
            </div>
          </div>
        </form>
      ) : person && (
        <>
        <div className={s.dg}>
          <Photo src={person.photo} name={name} />
          <div className={s.r}>
            <h2>{name}</h2>
            <div className={s.q}>{person.contribution || person.autoLabel}</div>
            <p className={s.ds}>{person.description || person.autoText}</p>
            {person.topics.length > 0 && (
              <>
                <strong>{t("Осы тоқсандағы тақырыптар")}</strong>
                <ul>{person.topics.map((x) => <li key={x}>{x}</li>)}</ul>
              </>
            )}
          </div>
        </div>
        {person.deck && (
          <section className={s.deck} aria-label={t("Қорғау презентациясы")}>
            <div className={s.deckhd}>
              <h3><Presentation /> {t("Қорғау презентациясы")}</h3>
              <div className={s.row}>
                <a className="btn-ghost" href={person.deck} target="_blank" rel="noopener noreferrer"><Maximize2 className="h-4 w-4" /> {t("Толық экранда ашу")}</a>
                <a className="btn-primary" href={`${person.deck}&dl=1`}><Download className="h-4 w-4" /> {t("Жүктеп алу")}</a>
              </div>
            </div>
            <PdfFrame src={`${person.deck}#view=FitH&navpanes=0`} title={`${t("Қорғау презентациясы")}: ${name}`} />
          </section>
        )}
        </>
      )}
    </dialog>
  );
}
