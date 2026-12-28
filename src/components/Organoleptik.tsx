"use client";
import { useEffect, useRef, useState } from "react";
import { useSyncedImg } from "@/lib/logo";
import { ORG_MEALS, ORG_ROLES, orgName, orgRows, orgXlsx, sigInk, type SigPng } from "@/lib/organoleptik";
import { orgPage, orgPdf } from "@/lib/organoleptikPdf";
import type { State } from "@/lib/report";
import { saveFile, shareFile } from "@/lib/share";

// Form Daily Organoleptic Test (Excel dan PDF) dari isian Test Food hari ini: menu 2-5 tiap waktu makan, centang
// Rasa/Tampilan/Higiene. Tanda tangan Chef, HSE/Nutr., PIC/PJO-PM diunggah atau digores di layar; tersimpan di perangkat
// dan (kalau sinkron menyala) di tab "ttd" Google Sheet untuk semua perangkat pada site yang sama, sampai dihapus di sini.
type Props = { s: State; site: string; sync: boolean; toast: (m: string) => void };

// Kotak tanda tangan di layar (jari atau mouse). Hasilnya PNG berlatar transparan.
function SignPad({ onDone, onCancel }: { onDone: (f: File) => void; onCancel: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), drawn = useRef(false), last = useRef<[number, number] | null>(null);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * e.currentTarget.width) / r.width, ((e.clientY - r.top) * e.currentTarget.height) / r.height];
  };
  const line = (a: [number, number], b: [number, number]) => {
    const x = cv.current!.getContext("2d")!;
    x.strokeStyle = "#0b1f4d"; x.lineWidth = 5; x.lineCap = "round"; x.lineJoin = "round";
    x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke();
    drawn.current = true;
  };
  const clear = () => { const c = cv.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); drawn.current = false; };
  const save = () => {
    if (!drawn.current) { onCancel(); return; }
    cv.current!.toBlob((b) => b && onDone(new File([b], "ttd.png", { type: "image/png" })), "image/png");
  };
  return (
    <div>
      <canvas ref={cv} width={600} height={220} className="org-pad" aria-label="Kotak tanda tangan, goreskan jari atau mouse"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = pos(e); line(last.current, last.current); }}
        onPointerMove={(e) => { if (!last.current) return; const p = pos(e); line(last.current, p); last.current = p; }}
        onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
      <div className="acts" style={{ marginTop: 4 }}>
        <button type="button" className="p" onClick={save}>Simpan</button>
        <button type="button" onClick={clear}>Ulangi</button>
        <button type="button" onClick={onCancel}>Batal</button>
      </div>
    </div>
  );
}

// Latar kertas dibuat transparan dan gambar dipotong pas coretan, supaya tanda tangan mengisi kotaknya di form.
// Dipakai saat menyimpan dan lagi saat membuat file, jadi tanda tangan yang tersimpan sebelum perbaikan ini ikut rapi.
export function trimSig(src: CanvasImageSource, w: number, h: number): HTMLCanvasElement | null {
  const k = Math.min(1, 1200 / Math.max(w, h));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const X = c.getContext("2d", { willReadFrequently: true })!;
  X.drawImage(src, 0, 0, c.width, c.height);
  const d = X.getImageData(0, 0, c.width, c.height), box = sigInk(d.data, c.width, c.height);
  if (!box) return null;
  X.putImageData(d, 0, 0);
  const o = document.createElement("canvas"); [o.width, o.height] = [box[2], box[3]];
  o.getContext("2d")!.drawImage(c, box[0], box[1], box[2], box[3], 0, 0, box[2], box[3]);
  return o;
}
async function cleanSig(f: File): Promise<File | null> {
  const bmp = await createImageBitmap(f), o = trimSig(bmp, bmp.width, bmp.height); bmp.close();
  const b = o && await new Promise<Blob | null>((r) => o.toBlob(r, "image/png"));
  return b ? new File([b], "ttd.png", { type: "image/png" }) : null;
}

export type Sig = ReturnType<typeof useSyncedImg>;
export function Signer({ i, t, toast, label = ORG_ROLES[i] }: { i: number; t: Sig; toast: (m: string) => void; label?: string }) {
  const [pad, setPad] = useState(false), [del, setDel] = useState(false);
  const put = async (f?: File) => {
    if (!f) return;
    const g = await cleanSig(f).catch(() => null);
    if (!g) { toast("Coretan tanda tangan tidak terlihat. Pakai foto tinta gelap di kertas terang."); return; }
    const err = await t.set(g); toast(err || `Tanda tangan ${label} disimpan`); setPad(false); };
  return (
    <div className="ck-signer">
      <b>{label}</b>
      {pad ? <SignPad onDone={put} onCancel={() => setPad(false)} /> : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {t.data ? <img data-zoom src={t.data} alt={`Tanda tangan ${label}`} /> : <div className="ck-nosig">Belum ada tanda tangan</div>}
          <div className="acts" style={{ marginTop: 4 }}>
            <button type="button" disabled={t.busy} onClick={() => setPad(true)}>✍️ Tanda tangan di layar</button>
            <label className="hv-btn ghost">Unggah gambar<input className="hv-vh" type="file" accept="image/*" onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {t.data && (del
              ? <><button type="button" className="d" onClick={async () => { await t.clear(); setDel(false); toast("Tanda tangan dihapus"); }}>Ya, hapus</button><button type="button" onClick={() => setDel(false)}>Batal</button></>
              : <button type="button" onClick={() => setDel(true)}>Hapus</button>)}
          </div>
        </>
      )}
    </div>
  );
}

export async function toPng(c: HTMLCanvasElement): Promise<SigPng> {
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!b) throw new Error("Tanda tangan tidak bisa dibaca");
  return { png: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height };
}

// Cetak langsung dari pratinjau: lembar digambar tajam (3 px/pt) di iframe tersembunyi, A4 mendatar tanpa margin.
export async function printSheet(src: string, title = "Organoleptic Test", size = "A4 landscape") {
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(f);
  const d = f.contentDocument!;
  d.open();
  d.write(`<!doctype html><title>${title}</title><style>@page{size:${size};margin:0}html,body{margin:0}img{display:block;width:100%;height:auto}</style><img src="${src}">`);
  d.close();
  const img = d.querySelector("img")!;
  await (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; }));
  f.contentWindow!.focus(); f.contentWindow!.print();
  setTimeout(() => f.remove(), 60000);   // dialog cetak di HP tidak selalu memblokir: jangan dihapus terlalu cepat
}

export default function Organoleptik({ s, site, sync, toast }: Props) {
  // Urutan tetap: Chef, HSE / Nutr., PIC / PJO-PM.
  const sig: Sig[] = [useSyncedImg("/api/ttd", "ttd:org:", `${site}~0`, sync), useSyncedImg("/api/ttd", "ttd:org:", `${site}~1`, sync), useSyncedImg("/api/ttd", "ttd:org:", `${site}~2`, sync)];
  const [busy, setBusy] = useState(""), [file, setFile] = useState<File | null>(null);
  const [pvOn, setPvOn] = useState(false), [pv, setPv] = useState("");
  const trimmed = () => sig.map((t) => (t.img ? trimSig(t.img, t.img.naturalWidth, t.img.naturalHeight) : null));
  useEffect(() => setFile(null), [s.md, s.dt, sig[0].data, sig[1].data, sig[2].data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Pratinjau cetak: lembar yang sama dengan PDF, digambar ulang (jeda 0,4 dtk) tiap isian atau tanda tangan berubah.
  useEffect(() => {
    if (!pvOn) return;
    let dead = false;
    const id = setTimeout(async () => { const c = await orgPage(s, trimmed(), 1.6); if (!dead) setPv(c.toDataURL("image/jpeg", 0.85)); }, 400);
    return () => { dead = true; clearTimeout(id); };
  }, [pvOn, s.md, s.dt, sig[0].data, sig[1].data, sig[2].data]); // eslint-disable-line react-hooks/exhaustive-deps
  const filled = ORG_MEALS.map(([m, label]) => [label, orgRows(s, m).filter((r) => r.skor).length] as const);
  const make = async (kind: "xlsx" | "pdf") => {
    setBusy(kind);
    try {
      const ims = trimmed();
      let f: File;
      if (kind === "xlsx") {
        const tpl = await (await fetch("/templates/organoleptik.xlsx")).arrayBuffer();
        const sigs = await Promise.all(ims.map((im) => (im ? toPng(im) : null)));
        f = new File([new Uint8Array(await orgXlsx(tpl, s, sigs))], `${orgName(s.dt)}.xlsx`, { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      } else {
        f = new File([new Uint8Array(await orgPdf(s, ims))], `${orgName(s.dt)}.pdf`, { type: "application/pdf" });
      }
      setFile(f); saveFile(f);
      toast(`${kind === "xlsx" ? "Excel" : "PDF"} diunduh. Kalau tidak terbuka, ketuk "Buka / bagikan".`);
    } catch (e) { toast("Gagal membuat file: " + (e instanceof Error ? e.message : "coba lagi")); } finally { setBusy(""); }
  };
  const print = async () => {
    setBusy("print");
    try { const c = await orgPage(s, trimmed()); await printSheet(c.toDataURL("image/jpeg", 0.92)); }
    catch { toast("Tidak bisa membuka cetak. Pakai Unduh PDF lalu cetak dari sana."); } finally { setBusy(""); }
  };
  return (
    <section aria-labelledby="org-h">
      <h2 id="org-h">Form Organoleptic Test (Excel / PDF)</h2>
      <p className="hint" style={{ marginTop: 4 }}>
        Form DCS-CAT-SFM-006 untuk tanggal Info umum. Tiap waktu makan berisi menu nomor 2–5 Test Food dengan centang Rasa, Tampilan, dan Higiene.
        Terisi: {filled.map(([l, n]) => `${l} ${n}/4`).join(" · ")}.
      </p>
      <details className="hv-cd">
        <summary>Tanda tangan</summary>
        <p className="hint" style={{ marginTop: 4 }}>
          {sync ? "Tersimpan dan muncul di semua perangkat pada site yang sama, sampai dihapus di sini." : "Sinkron mati: tanda tangan hanya tersimpan di perangkat ini."}
          {" "}Untuk unggah, foto tanda tangan di kertas putih: latar kertas dibuang dan gambar dipotong pas coretan secara otomatis.
        </p>
        <div className="ck-sign">{sig.map((t, i) => <Signer key={i} i={i} t={t} toast={toast} />)}</div>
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
          {pv ? <img data-zoom src={pv} alt={`Pratinjau ${orgName(s.dt)}, A4 mendatar`} /> : <p className="hint">Menyiapkan pratinjau…</p>}
          <p className="hint">Tampilan cetak A4 mendatar, sama dengan PDF. Ketuk gambar untuk memperbesar, atau tekan Cetak untuk langsung print.</p>
        </div>
      )}
    </section>
  );
}
