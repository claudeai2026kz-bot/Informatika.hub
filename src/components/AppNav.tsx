"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Heart, Home, LayoutGrid, ClipboardCheck, Gamepad2, School, User, Settings, LogOut, Shield, ChevronDown } from "lucide-react";
import UniLogo from "./UniLogo";
import Robot from "./Robot";
import { logoutAction } from "@/app/actions/auth";
import PrefsSwitcher from "./PrefsSwitcher";
import { useT } from "@/lib/i18n/client";

type NavUser = { name: string; role: "USER" | "ADMIN"; avatar?: string | null } | null;

const LINKS = [
  { href: "/dashboard", label: "Басты бет", icon: Home },
  { href: "/materials", label: "Материалдар", icon: LayoutGrid },
  { href: "/assessments", label: "БЖБ / ТЖБ", icon: ClipboardCheck },
  { href: "/games", label: "Ойындар", icon: Gamepad2 },
  { href: "/classes", label: "Менің сыныптарым", icon: School },
  { href: "/favorites", label: "Таңдаулылар", icon: Heart },
];

function Avatar({ user, size = 36 }: { user: NonNullable<NavUser>; size?: number }) {
  const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return user.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.avatar} alt="" width={size} height={size} className="rounded-full object-cover ring-2 ring-cyan-300/60" style={{ width: size, height: size }} />
  ) : (
    <span className="grid place-items-center rounded-full bg-gradient-to-br from-sky-400 to-lilac-500 text-white text-sm font-bold ring-2 ring-cyan-300/60" style={{ width: size, height: size }}>{initials}</span>
  );
}

export default function AppNav({ user, unread }: { user: NavUser; unread: number }) {
  const t = useT();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!menuRef.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, []);
  const active = (href: string) => path === href || path.startsWith(href + "/") || (href === "/materials" && path.startsWith("/grades"));

  return (
    <>
      <header className="sticky top-0 z-40">
        <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-3">
          <div className="app-bar rounded-2xl h-16 px-3 sm:px-4 flex items-center gap-3 text-white">
            <Link href={user ? "/dashboard" : "/"} aria-label="Басты бет" className="shrink-0"><UniLogo onDark /></Link>
            <nav className="hidden lg:flex items-center gap-1 ml-6" aria-label={t("Негізгі мәзір")}>
              {LINKS.map(({ href, label }) => (
                <Link key={href} href={href} className={`whitespace-nowrap rounded-xl px-2.5 xl:px-3.5 py-2 text-sm font-medium transition ${active(href) ? "bg-white/12 text-white shadow-[inset_0_-2px_0_#22D3EE]" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>{t(label)}</Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-1.5">
              <PrefsSwitcher />
              {user ? (
                <>
                  <Link href="/notifications" className="relative grid h-10 w-10 place-items-center rounded-xl text-white/80 hover:bg-white/10" aria-label={t("Хабарламалар") + (unread ? `, ${t("{n} жаңа", { n: unread })}` : "")}>
                    <Bell className="h-5 w-5" />
                    {unread > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
                  </Link>
                  <div className="relative" ref={menuRef}>
                    <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-white/10" aria-haspopup="menu" aria-expanded={open}>
                      <Avatar user={user} />
                      <span className="hidden sm:block max-w-[120px] truncate text-sm font-semibold">{user.name.split(" ")[0]}</span>
                      <ChevronDown className="h-4 w-4 text-white/60 hidden sm:block" />
                    </button>
                    {open && (
                      <div role="menu" className="absolute right-0 mt-2 w-56 card p-1.5 animate-fadeUp text-ink">
                        <MenuLink href="/profile" icon={User}>{t("Профиль")}</MenuLink>
                        <span className="lg:hidden"><MenuLink href="/classes" icon={School}>{t("Менің сыныптарым")}</MenuLink></span>
                        <span className="lg:hidden"><MenuLink href="/favorites" icon={Heart}>{t("Таңдаулылар")}</MenuLink></span>
                        <MenuLink href="/settings" icon={Settings}>{t("Баптаулар")}</MenuLink>
                        {user.role === "ADMIN" && <MenuLink href="/admin" icon={Shield}>{t("Әкімші панелі")}</MenuLink>}
                        <form action={logoutAction}>
                          <button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-rose-600 hover:bg-rose-50" role="menuitem"><LogOut className="h-4 w-4" /> {t("Шығу")}</button>
                        </form>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn-ghost btn-sm">{t("Кіру")}</Link>
                  <Link href="/register" className="btn-primary btn-sm hidden sm:inline-flex">{t("Тіркелу")}</Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Мобильді төменгі мәзір */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 app-bar rounded-t-2xl pb-[env(safe-area-inset-bottom)]" aria-label={t("Мобильді мәзір")}>
        <div className="grid grid-cols-5 items-end">
          {[LINKS[0], LINKS[1], null, LINKS[2], LINKS[3]].map((l) => l ? (
            <Link key={l.href} href={l.href} className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active(l.href) ? "text-cyan-300" : "text-white/60"}`}>
              <l.icon className="h-5 w-5" />
              <span className="truncate max-w-full px-1">{t(({ "Басты бет": "Басты", "Материалдар": "Материал" } as Record<string, string>)[l.label] ?? l.label)}</span>
            </Link>
          ) : (
            <button key="robot" type="button" onClick={() => window.dispatchEvent(new Event("ihub-assistant"))} className="flex flex-col items-center pb-2 text-[11px] font-semibold text-cyan-200" aria-label={t("Робот-көмекшіні ашу")}>
              <span className="relative -mt-7 mb-0.5 grid h-[58px] w-[58px] place-items-center rounded-full border border-cyan-300/50 bg-[#121a46] shadow-[0_0_0_5px_rgba(34,211,238,.14),0_10px_24px_-8px_rgba(34,211,238,.6)]">
                <span className="absolute right-0 top-0 z-10 h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-[#121a46]" />
                <span className="mt-1"><Robot head size={62} /></span>
              </span>
              {t("Көмекші")}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}

function MenuLink({ href, icon: I, children }: { href: string; icon: typeof User; children: React.ReactNode }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm hover:bg-sky-50">
      <I className="h-4 w-4 text-ink-mute" /> {children}
    </Link>
  );
}
