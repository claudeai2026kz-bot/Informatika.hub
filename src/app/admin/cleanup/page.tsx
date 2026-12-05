import { HardDrive, Trash2, Copy, Info } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyzeStorage, mb, type CleanupReport } from "@/lib/cleanup";
import ConfirmButton from "@/components/admin/ConfirmButton";
import { runStorageCleanup } from "@/app/actions/admin";

export const metadata = { title: "Артық файлдар" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function CleanupAdmin() {
  await requireAdmin();
  let r: CleanupReport | null = null;
  let err = "";
  try { r = await analyzeStorage(db); } catch (e) { err = (e as Error).message; }

  return (
    <div className="max-w-4xl">
      <h1 className="text-3xl font-extrabold">Артық файлдар</h1>
      <p className="mt-2 muted">Қоймада орын алып тұрған, бірақ сайтта керек емес файлдар. Сабақтарда ашылып тұрған материалдарға тиіспейді.</p>
      {err && <div className="card p-5 mt-5 text-rose-600">Есепті жасау мүмкін болмады: {err}</div>}
      {r && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="card p-5"><HardDrive className="h-5 w-5 text-sky-500" /><div className="mt-2 text-2xl font-extrabold">{mb(r.totalBytes)}</div><div className="text-sm muted">{r.totalFiles} файл қоймада</div></div>
            <div className="card p-5"><Trash2 className="h-5 w-5 text-rose-500" /><div className="mt-2 text-2xl font-extrabold">{mb(r.freeBytes)}</div><div className="text-sm muted">босайды</div></div>
            <div className="card p-5 flex flex-col justify-center">
              {r.orphans.length + r.duplicates.length > 0 ? (
                <ConfirmButton action={runStorageCleanup} className="btn-danger" confirm={`${r.orphans.length} артық файл және ${r.duplicates.length} қайталанған материал біржола өшіріледі. Жалғастырамыз ба?`}>
                  <Trash2 className="h-4 w-4" /> Артықтарын өшіру
                </ConfirmButton>
              ) : <div className="text-emerald-600 font-semibold">Артық файл жоқ ✓</div>}
            </div>
          </div>

          <Section icon={<Trash2 className="h-5 w-5" />} title={`Ешқайда қолданылмайтын файлдар (${r.orphans.length})`} note="Бұрын өшірілген немесе ауыстырылған материалдардан қалып қойған файлдар. Сайтта ешбір бетте көрінбейді.">
            {r.orphans.map((o) => <li key={o.id} className="flex justify-between gap-3"><span className="truncate">{o.label}</span><span className="muted shrink-0">{mb(o.size)}</span></li>)}
          </Section>
          <Section icon={<Copy className="h-5 w-5" />} title={`Бір сабақта екі рет тұрған бірдей материалдар (${r.duplicates.length})`} note="Мазмұны дәл бірдей. Біреуі қалады, артық көшірмесі өшеді.">
            {r.duplicates.map((d) => <li key={d.id} className="flex justify-between gap-3"><span>{d.label} <span className="muted">— қалады: «{d.keep}»</span></span><span className="muted shrink-0">{mb(d.size)}</span></li>)}
          </Section>
          <Section icon={<Info className="h-5 w-5" />} title={`Әр сабақта қайталанған бірдей файлдар (${r.crossTopic.length})`} note="Бұлар ӨШІРІЛМЕЙДІ: екі сабаққа да керек болуы мүмкін. Керек болмаса, материалдар бетінен қолмен өшіруге болады.">
            {r.crossTopic.map((c) => <li key={c}>{c}</li>)}
          </Section>
          <Section icon={<Info className="h-5 w-5" />} title={`Бір сабақта аты бірдей, бірақ файлы басқа (${r.sameName.length})`} note="Бұлар да ӨШІРІЛМЕЙДІ: файлдары әртүрлі, қайсысы керегін өзіңіз шешесіз.">
            {r.sameName.map((c) => <li key={c}>{c}</li>)}
          </Section>
        </>
      )}
    </div>
  );
}

function Section({ icon, title, note, children }: { icon: React.ReactNode; title: string; note: string; children: React.ReactNode[] }) {
  return (
    <section className="card p-5 mt-5">
      <h2 className="flex items-center gap-2 font-bold text-lg">{icon}{title}</h2>
      <p className="text-sm muted mt-1">{note}</p>
      {children.length > 0 ? <ul className="mt-3 space-y-1.5 text-sm max-h-80 overflow-auto">{children}</ul> : <p className="mt-3 text-sm text-emerald-600">Жоқ ✓</p>}
    </section>
  );
}
