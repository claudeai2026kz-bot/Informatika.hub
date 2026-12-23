"use client";
import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import Link from "next/link";
import UniLogo from "./UniLogo";

const URL = "https://zhanibekov.edu.kz";

/* Логотипті басқанда бірден өтпейді: алдымен «Zhanibekov University» деген шағын терезе шығады,
   ішіндегі «Сайтқа өту» батырмасы университет сайтын жаңа қойындыда ашады. */
export default function UniLogoLink({ onDark = false, home = "/" }: { onDark?: boolean; home?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  return (
    <div ref={box} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="dialog"
        aria-label="Zhanibekov University" title="Zhanibekov University" className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400">
        <UniLogo onDark={onDark} />
      </button>
      {open && (
        <div role="dialog" aria-label="Zhanibekov University" className="uni-pop absolute left-0 top-full mt-3 z-50 w-64 rounded-2xl p-4 text-left">
          <div className="text-base font-bold">Zhanibekov University</div>
          <div className="uni-pop-mute text-xs mt-0.5">Университеттің ресми сайты · zhanibekov.edu.kz</div>
          <a href={URL} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-2 text-sm font-semibold text-white shadow hover:brightness-110 transition">
            Сайтқа өту <ExternalLink className="h-4 w-4" />
          </a>
          <Link href={home} onClick={() => setOpen(false)} className="uni-pop-mute mt-2 block text-center text-xs hover:underline">Informatika Hub басты беті</Link>
        </div>
      )}
    </div>
  );
}
