import { useT } from "@/lib/i18n/client";
import s from "./about.module.css";

/** Адамның суреті; сурет болмаса, бейтарап силуэт. */
export default function Photo({ src, name, big = false, hint = false, children }: { src: string | null; name: string; big?: boolean; hint?: boolean; children?: React.ReactNode }) {
  const t = useT();
  const c = big ? ["#2a56cf", "#3f70ea", "#b9d8ff", "#94bff8", "#dcecff"] : ["var(--ph1)", "var(--ph2)", "var(--ph3)", "var(--ph3)", "var(--ph3)"];
  return (
    <span className={`${s.ph} block`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} loading={big ? "eager" : "lazy"} />
      ) : (
        <>
          <svg className={s.sil} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <rect width="200" height="200" fill={c[0]} />
            <circle cx="100" cy="96" r="80" fill={c[1]} />
            <path d="M28 206c3-42 32-60 72-60s69 18 72 60Z" fill={c[2]} />
            <path d="M85 128h30v23c0 9-30 9-30 0Z" fill={c[3]} />
            <ellipse cx="100" cy="99" rx="31" ry="37" fill={c[4]} />
          </svg>
          {hint && <span className={s.need}>{t("Сурет қойылады")}</span>}
        </>
      )}
      {children}
    </span>
  );
}
