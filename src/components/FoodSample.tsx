"use client";
import { useEffect, useState } from "react";
import { fsrData, fsrName, fsrPeriode, fsrXlsx } from "@/lib/foodSample";
import { fsrPage, fsrPdf } from "@/lib/foodSamplePdf";
import { useSyncedImg } from "@/lib/logo";
import { siteName, type State } from "@/lib/report";
import { saveFile, shareFile } from "@/lib/share";
import { printSheet, Signer, toPng, trimSig, type Sig } from "./Organoleptik";

// Form Food Sample Record (Excel/PDF): 4 hari sampai tanggal Info umum, menu 2-5 Test Food tiap waktu makan.
// Tanda tangan pelaksana (baru) tampil di tiap baris; HSE dan PIC/PJO-PM memakai tanda tangan Form Organoleptic.
type Props = { s: State; up: (p: Partial<State>) => void; site: string; sync: boolean; toast: (m: string) => void };

export default function FoodSample({ s, up, site, sync, toast }: Props) {
  const sig: Sig[] = [useSyncedImg("/api/ttd", "ttd:org:", `${site}~3`, sync), useSyncedImg("/api/ttd", "ttd:org:", `${site}~1`, sync), useSyncedImg("/api/ttd", "ttd:org:", `${site}~2`, sync)];
  const [busy, setBusy] = useState(""), [file, setFile] = useState<File | null>(null);
  const [pvOn, setPvOn] = useState(false), [pv, setPv] = useState("");
  const nama = s.fn ?? "", lokasi = siteName(s);
  const trimmed = () => sig.map((t) => (t.img ? trimSig(t.img, t.img.naturalWidth, t.img.naturalHeight) : null));
  const deps = [s.md, s.days, s.dt, nama, lokasi, sig[0].data, sig[1].data, sig[2].data];
  useEffect(() => setFile(null), deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pvOn) return;
    let dead = false;
    const id = setTimeout(async () => { const c = await fsrPage(s, lokasi, nama, trimmed(), 1.6); if (!dead) setPv(c.toDataURL("image/jpeg", 0.85)); }, 400);
    return () => { dead = true; clearTimeout(id); };
  }, [pvOn, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const terisi = fsrData(s).map((d) => `${d.in}: ${d.rows.filter((r) => r.ada).length}/4`).join(" · ");
  const make = async (kind: "xlsx" | "pdf") => {
    setBusy(kind);
    try {
      const ims = trimmed();
      let f: File;
      if (kind === "xlsx") {
        const tpl = await (await fetch("/templates/food-sample.xlsx")).arrayBuffer();
        const sigs = await Promise.all(ims.map((im) => (im ? toPng(im) : null)));
        f = new File([new Uint8Array(await fsrXlsx(tpl, s, lokasi, nama, sigs))], `${fsrName(s.dt)}.xlsx`, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      } else {
        f = new File([new Uint8Array(await fsrPdf(s, lokasi, nama, ims))], `${fsrName(s.dt)}.pdf`, { type: "application/pdf" });
      }
      setFile(f); saveFile(f);
      toast(`${kind === "xlsx" ? "Excel" : "PDF"} diunduh. Kalau tidak terbuka, ketuk "Buka / bagikan".`);
    } catch (e) { toast("Gagal membuat file: " + (e instanceof Error ? e.message : "coba lagi")); } finally { setBusy(""); }
  };
  const print = async () => {
    setBusy("print");
    try { const c = await fsrPage(s, lokasi, nama, trimmed()); await printSheet(c.toDataURL("image/jpeg", 0.92), "Food Sample Record", "A4 portrait"); }
    catch { toast("Tidak bisa membuka cetak. Pakai Unduh PDF lalu cetak dari sana."); } finally { setBusy(""); }
  };
  return (
    <section aria-labelledby="fsr-h">
      <h2 id="fsr-h">Form Food Sample Record (Excel / PDF)</h2>
      <p className="hint" style={{ marginTop: 4 }}>
        Form HSE-FSA-SFM-001, periode {fsrPeriode(s.dt)} (4 hari sampai tanggal Info umum). Menu sama dengan Form Organoleptic (menu 2–5 Test Food),
        OUT = IN + 2 hari, keterangan &quot;OK&quot; dan paraf pelaksana di tiap baris yang berisi menu. Terisi per tanggal: {terisi}.
      </p>
      <label htmlFor="fsr-nama">Nama pelaksana</label>
      <input id="fsr-nama" maxLength={40} value={nama} placeholder="mis. Yuspa" onChange={(e) => up({ fn: e.target.value })} />
      <details className="hv-cd">
        <summary>Tanda tangan</summary>
        <p className="hint" style={{ marginTop: 4 }}>
          Dept. HSEQ dan PM memakai tanda tangan HSE / Nutr. dan PIC / PJO-PM dari Form Organoleptic.
          {sync ? " Tersimpan di semua perangkat pada site yang sama." : " Sinkron mati: hanya tersimpan di perangkat ini."}
        </p>
        <div className="ck-sign">
          <Signer i={3} t={sig[0]} toast={toast} label="Pelaksana" />
          <Signer i={1} t={sig[1]} toast={toast} label="Dept. HSEQ (HSE / Nutr.)" />
          <Signer i={2} t={sig[2]} toast={toast} label="PM (PIC / PJO-PM)" />
        </div>
      </details>
      <div className="acts">
        <button type="button" className="p" disabled={!!busy} onClick={() => make("xlsx")}>{busy === "xlsx" ? "Membuat Excel…" : "Unduh Excel"}</button>
        <button type="button" className="p" disabled={!!busy} onClick={() => make("pdf")}>{busy === "pdf" ? "Membuat PDF…" : "Unduh PDF"}</button>
        <button type="button" aria-expanded={pvOn} onClick={() => setPvOn((v) => !v)}>{pvOn ? "Tutup pratinjau" : "👁️ Pratinjau cetak"}</button>
        {pvOn && <button type="button" className="p" disabled={!!busy || !pv} onClick={print}>{busy === "print" ? "Menyiapkan…" : "🖨️ Cetak"}</button>}
        {file && <button type="button" onClick={() => shareFile(file, toast)}>Buka / bagikan {file.name.endsWith(".pdf") ? "PDF" : "Excel"}</button>}
      </div>
      {pvOn && (
        <div className="org-pv">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {pv ? <img data-zoom src={pv} alt={`Pratinjau ${fsrName(s.dt)}, A4 tegak`} /> : <p className="hint">Menyiapkan pratinjau…</p>}
        </div>
      )}
    </section>
  );
}
