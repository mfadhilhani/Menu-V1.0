"use client";
import { useEffect, useRef, useState } from "react";
import { CKL, CKL_JENIS, cklName, numbered, progress, sanitizeCkl, type Ans, type CklFill, type CklState, type Jenis } from "@/lib/checklist";
import { nowHM, type Suhu } from "@/lib/harian";
import { checklistPdf } from "@/lib/checklistPdf";
import { saveFile, shareFile } from "@/lib/share";
import { todayStr } from "@/lib/text";
import { docTouched, onDocChange, registerDoc } from "@/lib/docsync";
import { useSyncedImg } from "@/lib/logo";
import { ttdDel, ttdFromXlsx, ttdGet } from "@/lib/ttd";

// Checklist Inspeksi Penerimaan (form HSE-FSA-SFM-014) untuk jenis suhu yang dipilih di tab Terima, diunduh sebagai PDF.
// Isian dan tanda tangan tersimpan di perangkat ini dan ikut tersinkron ke perangkat lain pada site yang sama. Awalnya berisi isian file contoh; hari baru membawa isian terakhir (PO/DO dan jam tiba dikosongkan).
const KEY = "tfm2_ckl";
const load = (site: string) => { try { return sanitizeCkl(JSON.parse(localStorage.getItem(KEY) || "null"), todayStr(), site); } catch { return sanitizeCkl(null, todayStr(), site); } };
registerDoc("ckl", KEY, () => load("BCP"));

function Items({ items, ans, set, id }: { items: string[]; ans: Ans[]; set: (i: number, p: Partial<Ans>) => void; id: string }) {
  return (
    <ol className="ck-list">
      {numbered(items).map((it, i) => (
        <li key={i} className="ck-row">
          <p><b>{it.no || "·"}</b> {it.text}</p>
          <div className="ck-ans">
            <div className="ck-yn" role="radiogroup" aria-label={`Jawaban butir ${it.no || i + 1}`}>
              {(["Y", "N", "N/A"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={ans[i]?.v === v} className={ans[i]?.v === v ? "on " + v.replace("/", "") : ""} onClick={() => set(i, { v: ans[i]?.v === v ? "" : v })}>{v}</button>
              ))}
            </div>
            <input aria-label={`Remarks butir ${it.no || i + 1}`} id={`${id}-${i}`} placeholder="Remarks (opsional)" maxLength={120} value={ans[i]?.r ?? ""} onChange={(e) => set(i, { r: e.target.value })} />
          </div>
        </li>
      ))}
    </ol>
  );
}

type Props = { suhu: Suhu; ikanSaja?: boolean; site: string; toast: (m: string) => void; syncSite: string; sync: boolean };
export default function ChecklistPenerimaan({ suhu, ikanSaja = false, site, toast, syncSite, sync }: Props) {
  const [st, setSt] = useState<CklState>(() => sanitizeCkl(null, todayStr(), site));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  // Tanda tangan: tersimpan di perangkat (IndexedDB "ttd:ckl:...") dan di tab "ttd" Google Sheet, sampai dihapus.
  const k = syncSite || "bcp", t = [useSyncedImg("/api/ttd", "ttd:ckl:", `${k} ckl~0`, sync), useSyncedImg("/api/ttd", "ttd:ckl:", `${k} ckl~1`, sync), useSyncedImg("/api/ttd", "ttd:ckl:", `${k} ckl~2`, sync)];
  const sig = t.map((x) => x.data || null);
  const tRef = useRef(t); tRef.current = t;

  useEffect(() => { setSt(load(site)); setReady(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => onDocChange((n) => { if (n === "ckl") { setSt(load(site)); setPdf(null); } }), [site]);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(st)); docTouched(); } catch { /* penyimpanan penuh */ } }, [st, ready]);
  // Tanda tangan lama (versi sebelum sinkron, IndexedDB "ttd:<urutan>") dipindah sekali ke penyimpanan yang tersinkron.
  useEffect(() => {
    void (async () => {
      for (const i of [0, 1, 2]) {
        const b = await ttdGet(i);
        if (b && !(await tRef.current[i].set(new File([b], "ttd.png", { type: b.type || "image/png" })))) await ttdDel(i);
      }
    })();
  }, [k]);

  // Frozen punya dua isian: Frozen Poultry (bawaan) dan Fishery Product (ikan beku).
  const [ikan, setIkan] = useState(ikanSaja);
  // Barang Frozen yang dicentang di atas hanya Ikan: checklist ikut pindah ke Fishery Product (masih bisa diganti).
  useEffect(() => { setIkan(ikanSaja); }, [ikanSaja]);
  const j: Jenis = suhu === "Frozen" && ikan ? "Fishery" : suhu;
  const f = st.fill[j], def = CKL[j], pg = progress(f);
  const up = (p: Partial<CklState>) => { setPdf(null); setSt((x) => ({ ...x, ...p })); };
  // p boleh fungsi dari isian terkini, supaya ketukan beruntun tidak saling menimpa.
  // Jam tiba yang masih kosong terisi jam sekarang begitu surat mulai diisi (kecuali yang diubah memang jam tibanya).
  const upF = (p: Partial<CklFill> | ((c: CklFill) => Partial<CklFill>)) => {
    setPdf(null);
    setSt((x) => {
      const c = x.fill[j], ch = typeof p === "function" ? p(c) : p;
      return { ...x, fill: { ...x.fill, [j]: { ...c, ...(c.tiba || "tiba" in ch ? {} : { tiba: nowHM() }), ...ch } } };
    });
  };
  const setVeh = (i: number, p: Partial<Ans>) => upF((c) => ({ veh: c.veh.map((a, k) => (k === i ? { ...a, ...p } : a)) }));
  const setSec = (s: number) => (i: number, p: Partial<Ans>) => upF((c) => ({ sec: c.sec.map((g, k) => (k === s ? g.map((a, j) => (j === i ? { ...a, ...p } : a)) : g)) }));
  const allY = (a: Ans[]) => a.map((x) => (x.v ? x : { ...x, v: "Y" as const }));

  const pickSig = async (i: number, file?: File) => { if (!file) return; const err = await t[i].set(file); if (err) toast(err); setPdf(null); };
  const fromXlsx = async (file?: File) => {
    if (!file) return;
    try {
      const bs = await ttdFromXlsx(file);
      let n = 0;
      for (const [i, b] of bs.entries()) if (b && !(await t[i].set(new File([b], "ttd", { type: b.type })))) n++;
      setPdf(null); toast(n ? `${n} tanda tangan diambil dari Excel` : "Tidak ada gambar tanda tangan di Excel itu"); }
    catch { toast("Berkas Excel tidak bisa dibaca"); }
  };
  const make = async () => {
    setBusy(true);
    try {
      const bmps = await Promise.all(t.map(async (x) => (x.img ? createImageBitmap(x.img).catch(() => null) : null)));
      // Isian contoh dipakai apa adanya (belum ada yang diubah): jam tiba = sekarang.
      const tiba = f.tiba || nowHM(), s = { ...st, fill: { ...st.fill, [j]: { ...f, tiba } } };
      if (!f.tiba) setSt((x) => (x.fill[j].tiba ? x : { ...x, fill: { ...x.fill, [j]: { ...x.fill[j], tiba } } }));
      const file = new File([new Uint8Array(await checklistPdf(s, j, bmps))], `${cklName(j, s.date, site)}.pdf`, { type: "application/pdf" });
      bmps.forEach((b) => b?.close());
      setPdf(file); saveFile(file);
      toast("PDF diunduh. Kalau tidak terbuka, ketuk \"Buka / bagikan PDF\".");
    } catch (e) { toast("PDF gagal dibuat: " + (e instanceof Error ? e.message : "coba lagi")); } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="ck-h">
      <div className="hv-head" style={{ marginTop: 0 }}><h2 id="ck-h" style={{ margin: 0 }}>Checklist Penerimaan {CKL_JENIS[j]} (PDF)</h2><span className="hv-count">{pg.done}/{pg.total} terisi</span></div>
      <p className="hint" style={{ marginTop: 4 }}>Form HSE-FSA-SFM-014 · {def.title}. Ganti jenis suhu di atas untuk checklist Frozen, Chilled, atau Dry. Butir yang tidak diperiksa boleh dikosongkan.</p>
      {suhu === "Frozen" && (
        <div className="hv-seg" role="tablist" aria-label="Jenis checklist Frozen" style={{ marginBottom: 10 }}>
          {([[false, "Frozen Poultry"], [true, "Fishery Product"]] as const).map(([v, l]) => <button key={l} type="button" role="tab" aria-selected={ikan === v} className={ikan === v ? "on" : ""} onClick={() => { setIkan(v); setPdf(null); }}>{l}</button>)}
        </div>
      )}
      <div className="g2">
        <div><label htmlFor="ck-date">Tanggal</label><input id="ck-date" type="date" value={st.date} onChange={(e) => e.target.value && up({ date: e.target.value })} /></div>
        <div><label htmlFor="ck-lok">Location Inspection</label><input id="ck-lok" value={st.lokasi} maxLength={40} onChange={(e) => up({ lokasi: e.target.value })} /></div>
      </div>
      <div className="g1"><label htmlFor="ck-ins">Inspector</label><input id="ck-ins" value={st.inspector} maxLength={60} placeholder="Nama pemeriksa" onChange={(e) => up({ inspector: e.target.value })} /></div>

      <details className="hv-cd" open>
        <summary>Supplier Vehicle <span className="hv-count">{progress({ ...f, sec: [] }).done}/{f.veh.length}</span></summary>
        <div className="g2">
          <div><label htmlFor="ck-sup">Supplier Name</label><input id="ck-sup" value={f.supplier} maxLength={60} onChange={(e) => upF({ supplier: e.target.value })} /></div>
          <div><label htmlFor="ck-trk">Truck Pol. No</label><input id="ck-trk" value={f.truck} maxLength={30} onChange={(e) => upF({ truck: e.target.value.toUpperCase() })} /></div>
          <div><label htmlFor="ck-po">PO/DO Number</label><input id="ck-po" value={f.po} maxLength={40} onChange={(e) => upF({ po: e.target.value })} /></div>
          <div><label htmlFor="ck-tb">Waktu tiba (WITA)</label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}><input id="ck-tb" type="time" style={{ flex: "1 1 100px", minWidth: 0 }} value={f.tiba} onChange={(e) => upF({ tiba: e.target.value })} /><button type="button" className="mini" onClick={() => upF({ tiba: nowHM() })}>Sekarang</button></div>
          </div>
        </div>
        <Items items={def.vehicle} ans={f.veh} set={setVeh} id="ck-v" />
        <div className="acts"><button type="button" onClick={() => upF((c) => ({ veh: allY(c.veh) }))}>Yang kosong jadi Y</button></div>
      </details>

      {def.sections.map((s, i) => {
        const done = f.sec[i].filter((a) => a.v).length;
        return (
          <details className="hv-cd" key={j + s.name} open={done > 0}>
            <summary>{s.name} <span className="hv-count">{done}/{s.items.length}</span></summary>
            <Items items={s.items} ans={f.sec[i]} set={setSec(i)} id={`ck-s${i}`} />
            {s.note && <p className="hint">*) {s.note.flat().filter(Boolean).join(" · ")}</p>}
            <div className="acts">
              <button type="button" onClick={() => upF((c) => ({ sec: c.sec.map((g, k) => (k === i ? allY(g) : g)) }))}>Yang kosong jadi Y</button>
              {done > 0 && <button type="button" onClick={() => upF((c) => ({ sec: c.sec.map((g, k) => (k === i ? g.map(() => ({ v: "" as const, r: "" })) : g)) }))}>Kosongkan bagian ini</button>}
            </div>
          </details>
        );
      })}

      <details className="hv-cd">
        <summary>Tanda tangan {sig.filter(Boolean).length}/3</summary>
        <p className="hint" style={{ marginTop: 4 }}>{sync ? "Tanda tangan tersimpan dan muncul di semua perangkat pada site yang sama" : "Sinkron mati: tanda tangan hanya tersimpan di perangkat ini"}, dipakai otomatis di setiap PDF. Bisa diganti kapan saja.</p>
        <label className="hv-btn ghost" style={{ marginBottom: 8 }}>Ambil tanda tangan dari Excel checklist
          <input className="hv-vh" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { void fromXlsx(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <div className="ck-sign">
          {st.ttd.map((s, i) => (
            <div key={i} className="ck-signer">
              <b>{s.role}</b>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {sig[i] ? <img data-zoom src={sig[i]!} alt={`Tanda tangan ${s.jab}`} /> : <div className="ck-nosig">Belum ada tanda tangan</div>}
              <div className="acts" style={{ marginTop: 4 }}>
                <label className="hv-btn ghost">{sig[i] ? "Ganti" : "Pasang"}<input className="hv-vh" type="file" accept="image/*" onChange={(e) => { void pickSig(i, e.target.files?.[0]); e.target.value = ""; }} /></label>
                {sig[i] && <button type="button" onClick={async () => { await t[i].clear(); setPdf(null); }}>Hapus</button>}
              </div>
              <label htmlFor={`ck-nm${i}`}>Nama</label>
              <input id={`ck-nm${i}`} value={s.nama} maxLength={60} placeholder="Nama (opsional)" onChange={(e) => up({ ttd: st.ttd.map((x, k) => (k === i ? { ...x, nama: e.target.value } : x)) })} />
              <label htmlFor={`ck-jb${i}`}>Jabatan</label>
              <input id={`ck-jb${i}`} value={s.jab} maxLength={40} onChange={(e) => up({ ttd: st.ttd.map((x, k) => (k === i ? { ...x, jab: e.target.value } : x)) })} />
            </div>
          ))}
        </div>
      </details>

      <div className="acts">
        <button type="button" className="hv-wa" disabled={busy} onClick={make}>{busy ? "Membuat PDF…" : `Unduh PDF Checklist ${CKL_JENIS[j]}`}</button>
        {pdf && <button type="button" onClick={() => shareFile(pdf, toast)}>Buka / bagikan PDF</button>}
      </div>
    </section>
  );
}
