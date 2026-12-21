"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ImageUp, Loader2, X } from "lucide-react";
import { deleteContributor, saveContributor } from "@/app/actions/contributors";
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

export default function PersonDialog({ person, defaultGrade, edit, onClose }: { person: Person | null; defaultGrade: number | null; edit: boolean; onClose: () => void }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState(person?.photo ?? null);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const [pending, start] = useTransition();
  const main = !!person && person.role !== "MEMBER";
  const name = person?.name || t("Аты-жөні");

  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);

  const run = (act: () => Promise<{ error: string } | { ok: true }>) => start(async () => {
    const r = await act().catch(() => ({ error: FAILED }));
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
    run(() => saveContributor(person?.id ?? null, fd));
  }

  return (
    <dialog ref={ref} className={s.dlg} aria-label={name} onClose={onClose} onClick={(e) => { if (!edit && e.target === ref.current) ref.current?.close(); }}>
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
      )}
    </dialog>
  );
}
