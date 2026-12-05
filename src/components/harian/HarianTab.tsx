"use client";
import { ReactNode, useEffect, useState } from "react";
import { FORMS, FormDef, FormId, FormVals, nowHM, photoId, shiftAt } from "@/lib/harian";
import type { LapSlot } from "@/lib/laporanStore";
import { todayStr } from "@/lib/text";
import Briefing from "./Briefing";
import PhotoReport from "./PhotoReport";

export type HarianSub = "dsb" | "gram" | FormId;
export const SUBS: [HarianSub, string][] = [["dsb", "Briefing"], ["hadir", "Hadir"], ["dok", "Dokumen"], ["hyg", "Hygiene"], ["pack", "Packmeal"], ["gram", "Gramasi"]];
const SKEY = "tfm2_harian_sub";

const initVals = (): Record<FormId, FormVals> => {
  const base = { date: todayStr(), site: "BCP", shift: shiftAt(new Date().getHours()), time: nowHM() };
  return { hadir: { ...base }, dok: { ...base }, hyg: { ...base }, pack: { ...base } };
};

// Slot Laporan yang diisi form ini (hanya Site BCP). Dokumentasi dan Daftar Hadir mengikuti pilihan Shift pada form.
function lapSlotOf(id: FormId, shift: string, lap: boolean): LapSlot | undefined {
  if (!lap) return undefined;
  const malam = shift === "Malam";
  return id === "dok" ? (malam ? "dok-malam" : "dok") : id === "hadir" ? (malam ? "hadir-malam" : "hadir") : id === "hyg" ? "hyg" : undefined;
}

function PhotoForm({ def, v, set, toast, lap }: { def: FormDef; v: FormVals; set: (p: Partial<FormVals>) => void; toast: (m: string) => void; lap: boolean }) {
  const slot = lapSlotOf(def.id, v.shift, lap);
  return (
    <section aria-labelledby={"hv-" + def.id}>
      <h2 id={"hv-" + def.id}>{def.title}</h2>
      <div className="g2">
        {def.fields.includes("date") && <div><label htmlFor={def.id + "-date"}>Tanggal</label><input id={def.id + "-date"} type="date" value={v.date} onChange={(e) => set({ date: e.target.value })} /></div>}
        {def.fields.includes("site") && <div><label htmlFor={def.id + "-site"}>Site</label><input id={def.id + "-site"} value={v.site} onChange={(e) => set({ site: e.target.value })} /></div>}
        {def.fields.includes("shift") && (
          <div><label htmlFor={def.id + "-shift"}>Shift</label>
            <select id={def.id + "-shift"} value={v.shift} onChange={(e) => set({ shift: e.target.value })}><option>Pagi</option><option>Malam</option></select>
          </div>
        )}
        {def.fields.includes("time") && <div><label htmlFor={def.id + "-time"}>Pukul</label><input id={def.id + "-time"} type="time" value={v.time} onChange={(e) => set({ time: e.target.value })} /></div>}
      </div>
      <PhotoReport id={photoId(def.id, v.shift)} defLay={def.lay} caption={def.cap(v)} toast={toast} lapSlot={slot} />
      {slot && <p className="hint">Gambar ini otomatis masuk ke tab Laporan{slot.endsWith("-malam") ? " (slide Shift Malam)" : ""}.</p>}
    </section>
  );
}

// gram = form Gramasi Packmeal (butuh isian Test Food, jadi dirakit di App).
export default function HarianTab({ toast, sub, lap = false, gram }: { toast: (m: string) => void; sub: HarianSub; lap?: boolean; gram?: ReactNode }) {
  const [vals, setVals] = useState<Record<FormId, FormVals>>(initVals);
  // Shift dan jam Packmeal mengikuti jam perangkat sampai diubah sendiri.
  const [manual, setManual] = useState<{ shift: boolean; time: boolean }>({ shift: false, time: false });

  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      const sh = shiftAt(new Date().getHours()), t = nowHM();
      setVals((x) => {
        let n = x;
        if (!manual.shift) (["hadir", "dok"] as FormId[]).forEach((id) => { if (n[id].shift !== sh) n = { ...n, [id]: { ...n[id], shift: sh } }; });
        if (!manual.time && n.pack.time !== t) n = { ...n, pack: { ...n.pack, time: t } };
        return n;
      });
    };
    tick();
    const id = setInterval(tick, 20000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [manual]);

  const set = (id: FormId) => (p: Partial<FormVals>) => {
    if ("shift" in p) setManual((m) => ({ ...m, shift: true }));
    if ("time" in p) setManual((m) => ({ ...m, time: true }));
    setVals((x) => ({ ...x, [id]: { ...x[id], ...p } }));
  };
  const def = FORMS.find((f) => f.id === sub);
  return (
    <>
      {sub === "dsb" && <Briefing toast={toast} />}
      {sub === "gram" && gram}
      {def && <PhotoForm key={def.id} def={def} v={vals[def.id]} set={set(def.id)} toast={toast} lap={lap} />}
      {sub === "pack" && manual.time && (
        <button type="button" className="lnkb" onClick={() => { setManual((m) => ({ ...m, time: false })); setVals((x) => ({ ...x, pack: { ...x.pack, time: nowHM() } })); }}>↻ Kembali ke jam realtime</button>
      )}
      {(sub === "hadir" || sub === "dok") && manual.shift && (
        <button type="button" className="lnkb" onClick={() => setManual((m) => ({ ...m, shift: false }))}>↻ Shift ikut jam perangkat</button>
      )}
    </>
  );
}
export const saveSub = (id: HarianSub) => { try { localStorage.setItem(SKEY, id); } catch { /* abaikan */ } };
export const loadSub = (): HarianSub => {
  try { const v = localStorage.getItem(SKEY); return SUBS.some(([id]) => id === v) ? (v as HarianSub) : "dsb"; } catch { return "dsb"; }
};
