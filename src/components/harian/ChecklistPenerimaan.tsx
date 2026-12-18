"use client";
import { useEffect, useRef, useState } from "react";
import { CKL, cklName, numbered, progress, sanitizeCkl, type Ans, type CklFill, type CklState } from "@/lib/checklist";
import { nowHM, type Suhu } from "@/lib/harian";
import { checklistPdf } from "@/lib/checklistPdf";
import { saveFile, shareFile } from "@/lib/share";
import { todayStr } from "@/lib/text";
import { ttdDel, ttdFromXlsx, ttdGet, ttdSet } from "@/lib/ttd";

// Checklist Inspeksi Penerimaan (form HSE-FSA-SFM-014) untuk jenis suhu yang dipilih di tab Terima, diunduh sebagai PDF.
// Isian disimpan di perangkat ini. Awalnya berisi isian file contoh; hari baru membawa isian terakhir (PO/DO dan jam tiba dikosongkan).
const KEY = "tfm2_ckl";
const load = (site: string) => { try { return sanitizeCkl(JSON.parse(localStorage.getItem(KEY) || "null"), todayStr(), site); } catch { return sanitizeCkl(null, todayStr(), site); } };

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

export default function ChecklistPenerimaan({ suhu, site, toast }: { suhu: Suhu; site: string; toast: (m: string) => void }) {
  const [st, setSt] = useState<CklState>(() => sanitizeCkl(null, todayStr(), site));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pdf, setPdf] = useState<File | null>(null);
  const [sig, setSig] = useState<(string | null)[]>([null, null, null]);   // URL pratinjau tanda tangan
  const blobs = useRef<(Blob | null)[]>([null, null, null]);

  useEffect(() => { setSt(load(site)); setReady(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* penyimpanan penuh */ } }, [st, ready]);
  const reloadSig = async () => {
    const bs = await Promise.all([0, 1, 2].map(ttdGet));
    blobs.current = bs;
    setSig((old) => { old.forEach((u) => u && URL.revokeObjectURL(u)); return bs.map((b) => (b ? URL.createObjectURL(b) : null)); });
  };
  useEffect(() => { void reloadSig(); }, []);

  const f = st.fill[suhu], def = CKL[suhu], pg = progress(f);
  const up = (p: Partial<CklState>) => { setPdf(null); setSt((x) => ({ ...x, ...p })); };
  // p boleh fungsi dari isian terkini, supaya ketukan beruntun tidak saling menimpa.
  // Jam tiba yang masih kosong terisi jam sekarang begitu surat mulai diisi (kecuali yang diubah memang jam tibanya).
  const upF = (p: Partial<CklFill> | ((c: CklFill) => Partial<CklFill>)) => {
    setPdf(null);
    setSt((x) => {
      const c = x.fill[suhu], ch = typeof p === "function" ? p(c) : p;
      return { ...x, fill: { ...x.fill, [suhu]: { ...c, ...(c.tiba || "tiba" in ch ? {} : { tiba: nowHM() }), ...ch } } };
    });
  };
  const setVeh = (i: number, p: Partial<Ans>) => upF((c) => ({ veh: c.veh.map((a, k) => (k === i ? { ...a, ...p } : a)) }));
  const setSec = (s: number) => (i: number, p: Partial<Ans>) => upF((c) => ({ sec: c.sec.map((g, k) => (k === s ? g.map((a, j) => (j === i ? { ...a, ...p } : a)) : g)) }));
  const allY = (a: Ans[]) => a.map((x) => (x.v ? x : { ...x, v: "Y" as const }));

  const pickSig = async (i: number, file?: File) => { if (!file) return; await ttdSet(i, file); await reloadSig(); setPdf(null); };
  const fromXlsx = async (file?: File) => {
    if (!file) return;
    try { const n = await ttdFromXlsx(file); await reloadSig(); setPdf(null); toast(n ? `${n} tanda tangan diambil dari Excel` : "Tidak ada gambar tanda tangan di Excel itu"); }
    catch { toast("Berkas Excel tidak bisa dibaca"); }
  };
  const make = async () => {
    setBusy(true);
    try {
      const bmps = await Promise.all(blobs.current.map(async (b) => (b ? createImageBitmap(b).catch(() => null) : null)));
      // Isian contoh dipakai apa adanya (belum ada yang diubah): jam tiba = sekarang.
      const tiba = f.tiba || nowHM(), s = { ...st, fill: { ...st.fill, [suhu]: { ...f, tiba } } };
      if (!f.tiba) setSt((x) => (x.fill[suhu].tiba ? x : { ...x, fill: { ...x.fill, [suhu]: { ...x.fill[suhu], tiba } } }));
      const file = new File([new Uint8Array(await checklistPdf(s, suhu, bmps))], `${cklName(suhu, s.date)}.pdf`, { type: "application/pdf" });
      bmps.forEach((b) => b?.close());
      setPdf(file); saveFile(file);
      toast("PDF diunduh. Kalau tidak terbuka, ketuk \"Buka / bagikan PDF\".");
    } catch (e) { toast("PDF gagal dibuat: " + (e instanceof Error ? e.message : "coba lagi")); } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="ck-h">
      <div className="hv-head" style={{ marginTop: 0 }}><h2 id="ck-h" style={{ margin: 0 }}>Checklist Penerimaan {suhu} (PDF)</h2><span className="hv-count">{pg.done}/{pg.total} terisi</span></div>
      <p className="hint" style={{ marginTop: 4 }}>Form HSE-FSA-SFM-014 · {def.title}. Ganti jenis suhu di atas untuk checklist Frozen, Chilled, atau Dry. Butir yang tidak diperiksa boleh dikosongkan.</p>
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
          <details className="hv-cd" key={suhu + s.name} open={done > 0}>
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
        <p className="hint" style={{ marginTop: 4 }}>Tanda tangan disimpan hanya di perangkat ini dan dipakai otomatis di setiap PDF. Bisa diganti kapan saja.</p>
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
                {sig[i] && <button type="button" onClick={async () => { await ttdDel(i); await reloadSig(); setPdf(null); }}>Hapus</button>}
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
        <button type="button" className="hv-wa" disabled={busy} onClick={make}>{busy ? "Membuat PDF…" : `Unduh PDF Checklist ${suhu}`}</button>
        {pdf && <button type="button" onClick={() => shareFile(pdf, toast)}>Buka / bagikan PDF</button>}
      </div>
    </section>
  );
}
