"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drawRowCollage, drawTfCollage } from "@/lib/canvas";
import { buildImage, usePhotos } from "@/lib/harianPhotos";
import { buildSlides, daysInMonth, jmlText, laporanName, rekapName, rekapRows, rekapWindow, tglPanjang, type Laporan, type Rekap } from "@/lib/laporan";
import { clearLapImage, lapImage, loadLaporan, loadLapImages, loadRekap, saveLaporan, setLapImage, upsertRekap, useLapVersion, type LapSlot } from "@/lib/laporanStore";
import { drawSlide, loadBg, prepare, renderPdf, renderPptx } from "@/lib/laporanRender";
import { rekapXlsx } from "@/lib/rekapXlsx";
import { usePhotoList } from "@/lib/photos";
import { saveBlob } from "@/lib/share";
import { todayStr } from "@/lib/text";
import type { HarianSub } from "./HarianTab";

type Props = { toast: (m: string) => void; ns: string; go: (s: HarianSub) => void };

// Beberapa foto jadi satu baris gambar (tinggi sama), satu foto dipakai apa adanya.
async function composeRow(files: File[]): Promise<Blob | null> {
  const ok = files.filter((f) => f.type.startsWith("image/"));
  if (!ok.length) return null;
  if (ok.length === 1) return ok[0];
  const bm = await Promise.all(ok.map((f) => createImageBitmap(f)));
  const c = document.createElement("canvas");
  drawRowCollage(c, bm);
  bm.forEach((b) => b.close());
  return new Promise((r) => c.toBlob(r, "image/jpeg", 0.9));
}

function Thumb({ blob }: { blob?: Blob | null }) {
  const [u, setU] = useState<string | null>(null);
  useEffect(() => { if (!blob) { setU(null); return; } const x = URL.createObjectURL(blob); setU(x); return () => URL.revokeObjectURL(x); }, [blob]);
  // eslint-disable-next-line @next/next/no-img-element
  return u ? <img className="hv-lthumb" src={u} alt="" /> : <div className="hv-lthumb empty">Belum ada</div>;
}

function Slot({ slot, label, extra, toast }: { slot: LapSlot; label: string; extra?: { label: string; run: () => Promise<Blob | null | undefined> }; toast: (m: string) => void }) {
  const rec = lapImage(slot);
  const [busy, setBusy] = useState(false);
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fs = [...(e.target.files ?? [])]; e.target.value = "";
    if (!fs.length) return;
    setBusy(true);
    try { const b = await composeRow(fs); if (b) await setLapImage(slot, b); else toast("Pilih file gambar"); } catch { toast("Foto tidak bisa dibaca"); } finally { setBusy(false); }
  };
  const take = async () => {
    if (!extra) return;
    setBusy(true);
    try { const b = await extra.run(); if (b) { await setLapImage(slot, b); toast("Gambar diambil"); } } finally { setBusy(false); }
  };
  return (
    <div className="hv-lslot">
      <div className="hv-lh"><b>{label}</b>{rec && <small>tersimpan {new Date(rec.at).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</small>}</div>
      <Thumb blob={rec?.blob} />
      <div className="acts">
        <label className="hv-btn ghost">{busy ? "Memproses…" : rec ? "Ganti foto" : "Pilih foto"}<input className="hv-vh" type="file" accept="image/*" multiple disabled={busy} onChange={pick} /></label>
        {extra && <button type="button" disabled={busy} onClick={take}>{extra.label}</button>}
        {rec && <button type="button" onClick={() => clearLapImage(slot)}>Hapus</button>}
      </div>
    </div>
  );
}

export default function LaporanTab({ toast, ns, go }: Props) {
  const [L, setL] = useState<Laporan>(() => ({ ...loadLaporan(), date: todayStr() }));
  const [rekap, setRekap] = useState<Rekap>({});
  const [ready, setReady] = useState(false);
  const [allDays, setAllDays] = useState(false);
  const [busy, setBusy] = useState("");
  const lapVer = useLapVersion();
  const tf = usePhotoList(ns + "tfphotos");

  useEffect(() => { setL((x) => ({ ...loadLaporan(), date: x.date })); setRekap(loadRekap()); loadLapImages(); setReady(true); }, []);
  useEffect(() => { if (ready) saveLaporan(L); }, [L, ready]);
  const up = (p: Partial<Laporan>) => setL((x) => ({ ...x, ...p }));

  // Foto dari form Harian (Dokumentasi, Daftar Hadir, Hygiene) digabung sesuai susunannya.
  const dok = usePhotos("dok"), hadir = usePhotos("hadir"), hyg = usePhotos("hyg", "h");
  const [auto, setAuto] = useState<{ dok?: Blob | null; hadir?: Blob | null; hyg?: Blob | null }>({});
  useEffect(() => {
    let dead = false;
    (async () => {
      const [a, b, c] = await Promise.all([buildImage(dok.files, dok.lay), buildImage(hadir.files, hadir.lay), buildImage(hyg.files, hyg.lay)]).catch(() => [null, null, null] as (Blob | null)[]);
      if (!dead) setAuto({ dok: a, hadir: b, hyg: c });
    })();
    return () => { dead = true; };
  }, [dok.files, dok.lay, hadir.files, hadir.lay, hyg.files, hyg.lay]);

  const blobs = useCallback((): Record<string, Blob | undefined> => ({
    dok: auto.dok ?? undefined, hadir: auto.hadir ?? undefined, hyg: auto.hyg ?? undefined,
    "dok-malam": lapImage("dok-malam")?.blob, "hadir-malam": lapImage("hadir-malam")?.blob,
    "org-Breakfast": lapImage("org-Breakfast")?.blob, "org-Lunch": lapImage("org-Lunch")?.blob, "org-Dinner": lapImage("org-Dinner")?.blob,
    kegiatan: lapImage("kegiatan")?.blob, warna: lapImage("warna")?.blob, before: lapImage("before")?.blob, after: lapImage("after")?.blob,
  }), [auto]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows3 = useMemo(() => rekapWindow(rekap, L.date), [rekap, L.date]);

  // Pratinjau 6 slide (digambar ulang setiap isian berubah).
  const cvs = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => {
    if (!ready) return;
    let dead = false;
    const t = setTimeout(async () => {
      try {
        const pr = await prepare(blobs()), slides = buildSlides(L, rows3, pr.dims);
        for (let i = 0; i < slides.length; i++) { const c = cvs.current[i]; if (dead || !c) return; drawSlide(c, slides[i], await loadBg(slides[i].bg), pr.bmps, 960); }
      } catch (e) { console.error("[laporan]", e); }
    }, 250);
    return () => { dead = true; clearTimeout(t); };
  }, [L, rows3, blobs, lapVer, ready]);

  const make = async () => { const pr = await prepare(blobs()); return { pr, slides: buildSlides(L, rows3, pr.dims) }; };
  const guardBusy = async (name: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(name);
    try { await fn(); } catch (e) { console.error("[laporan]", e); toast("Gagal membuat berkas: " + (e instanceof Error ? e.message : "coba lagi")); } finally { setBusy(""); }
  };
  const pptx = () => guardBusy("PPTX", async () => {
    const { pr, slides } = await make();
    saveBlob(await renderPptx(slides, pr.urls), `${laporanName(L.date)}.pptx`); toast("PPTX diunduh");
  });
  const pdf = () => guardBusy("PDF", async () => {
    const { pr, slides } = await make();
    saveBlob(new Blob([new Uint8Array(await renderPdf(slides, pr.bmps))], { type: "application/pdf" }), `${laporanName(L.date)}.pdf`); toast("PDF diunduh");
  });
  const xlsx = () => guardBusy("Excel", async () => {
    saveBlob(new Blob([new Uint8Array(await rekapXlsx(L.date, rekapRows(rekap, L.date)))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `${rekapName(L.date)}.xlsx`); toast("Excel diunduh");
  });

  const editRek = (date: string, p: Partial<{ jml: string; bahas: string; hasil: string }>) => setRekap(upsertRekap(date, p));
  const shown = allDays ? rekapRows(rekap, L.date) : rows3.slice(-7);
  const tfBlob = async () => {
    if (!tf.items.length) { toast("Belum ada foto di tab Test Food"); return null; }
    const c = document.createElement("canvas");
    drawTfCollage(c, tf.items.map((p) => p.bmp), tf.items.map((p) => p.adj));
    return new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  };
  const nFoto = (n: number) => (n ? `${n} foto` : "belum ada foto");

  return (
    <>
      <section aria-labelledby="hv-lap">
        <h2 id="hv-lap">Laporan Safety Daily Report DPS</h2>
        <p className="hint" style={{ marginTop: 0 }}>Isi bagian di bawah, lalu unduh PPTX dan PDF. Nama berkas: <b>{laporanName(L.date)}</b></p>
        <div className="g2">
          <div><label htmlFor="lp-date">Tanggal laporan</label><input id="lp-date" type="date" value={L.date} onChange={(e) => up({ date: e.target.value || todayStr() })} /></div>
          <div><label htmlFor="lp-shift">Shift inspeksi</label><select id="lp-shift" value={L.shift} onChange={(e) => up({ shift: e.target.value as "Pagi" | "Malam" })}><option>Pagi</option><option>Malam</option></select></div>
        </div>
      </section>

      <section aria-labelledby="hv-l2">
        <h2 id="hv-l2">Slide 2 dan penutup · P5M &amp; presensi</h2>
        <p className="hint" style={{ marginTop: 0 }}>Shift pagi: foto diambil otomatis dari form Harian. Slide penutup memakai foto dokumentasi yang sama.</p>
        <ul className="hv-src">
          <li><span>Dokumentasi briefing: <b>{nFoto(dok.files.length)}</b></span><button type="button" className="mini" onClick={() => go("dok")}>Isi</button></li>
          <li><span>Daftar hadir (presensi): <b>{nFoto(hadir.files.length)}</b></span><button type="button" className="mini" onClick={() => go("hadir")}>Isi</button></li>
        </ul>
        {!L.malam && <div className="acts"><button type="button" onClick={() => up({ malam: true })}>+ Tambah Shift Malam (1 slide)</button></div>}
        {L.malam && (
          <div className="hv-malam">
            <div className="hv-head" style={{ marginTop: 4 }}><h3>Shift Malam</h3><button type="button" className="mini" onClick={() => up({ malam: false })}>Hapus slide malam</button></div>
            <p className="hint" style={{ marginTop: 0 }}>Bentuknya sama dengan shift pagi: satu foto dokumentasi dan satu daftar hadir. Kalau baru saja diisi di form Harian, ketuk “Ambil dari form”.</p>
            <Slot slot="dok-malam" label="Dokumentasi Shift Malam" toast={toast} extra={{ label: "Ambil dari form Dokumentasi", run: async () => { if (!auto.dok) toast("Form Dokumentasi masih kosong"); return auto.dok; } }} />
            <Slot slot="hadir-malam" label="Daftar Hadir Shift Malam" toast={toast} extra={{ label: "Ambil dari form Daftar Hadir", run: async () => { if (!auto.hadir) toast("Form Daftar Hadir masih kosong"); return auto.hadir; } }} />
          </div>
        )}
      </section>

      <section aria-labelledby="hv-l3">
        <h2 id="hv-l3">Slide 3 · Safe Day &amp; Summary Briefing</h2>
        <div className="g2">
          <div><label htmlFor="sd-day">Safe Day</label><input id="sd-day" inputMode="numeric" value={L.safe.day} onChange={(e) => up({ safe: { ...L.safe, day: e.target.value } })} /></div>
          <div><label htmlFor="sd-hrs">Safe Hours</label><input id="sd-hrs" inputMode="numeric" value={L.safe.hours} onChange={(e) => up({ safe: { ...L.safe, hours: e.target.value } })} /></div>
        </div>
        <div className="g1"><label htmlFor="sd-lti">Last LTI</label><input id="sd-lti" value={L.safe.lti} onChange={(e) => up({ safe: { ...L.safe, lti: e.target.value } })} /></div>
        <div className="hv-head"><h3>Rekap briefing {allDays ? "sebulan" : "7 hari terakhir"}</h3><span className="hv-count">terisi otomatis dari tab Briefing</span></div>
        <div className="hv-rk">
          {shown.map((r) => (
            <div className="hv-rkrow" key={r.date}>
              <b>{tglPanjang(r.date).slice(0, 2)}</b>
              <input inputMode="numeric" value={r.jml} placeholder="Orang" aria-label={`Jumlah peserta ${tglPanjang(r.date)}`} onChange={(e) => editRek(r.date, { jml: e.target.value.replace(/\D/g, "").slice(0, 6) })} />
              <input value={r.hasil} placeholder="Hasil" aria-label={`Hasil ${tglPanjang(r.date)}`} onChange={(e) => editRek(r.date, { hasil: e.target.value.slice(0, 40) })} />
              <input className="wide" value={r.bahas} placeholder="Pembahasan (materi terakhir briefing)" aria-label={`Pembahasan ${tglPanjang(r.date)}`} onChange={(e) => editRek(r.date, { bahas: e.target.value.slice(0, 200) })} />
              {r.jml && <small className="hv-jml">{jmlText(r.jml)}</small>}
            </div>
          ))}
        </div>
        <div className="acts">
          <button type="button" onClick={() => setAllDays((x) => !x)}>{allDays ? "Hanya 7 hari terakhir" : `Semua tanggal (${daysInMonth(L.date)})`}</button>
          <button type="button" disabled={!!busy} onClick={xlsx}>{busy === "Excel" ? "Membuat…" : "Unduh Excel rekap bulan"}</button>
        </div>
      </section>

      <section aria-labelledby="hv-l4">
        <h2 id="hv-l4">Slide 4 · Daily Activity</h2>
        <p className="hint" style={{ marginTop: 0 }}>Hygiene: <b>{nFoto(hyg.files.length)}</b> dari form Hygiene <button type="button" className="lnkb" onClick={() => go("hyg")}>Isi</button></p>
        <Slot slot="org-Breakfast" label="Organolpetik Breakfast" toast={toast} extra={{ label: "Ambil dari Test Food", run: tfBlob }} />
        <Slot slot="org-Lunch" label="Organolpetik Lunch" toast={toast} extra={{ label: "Ambil dari Test Food", run: tfBlob }} />
        <Slot slot="org-Dinner" label="Organolpetik Dinner" toast={toast} extra={{ label: "Ambil dari Test Food", run: tfBlob }} />
        <label className="chk"><input type="checkbox" checked={L.kegiatan.on} onChange={(e) => up({ kegiatan: { ...L.kegiatan, on: e.target.checked } })} /> Ada kegiatan hari ini (tampil sebelum Kode Warna)</label>
        {L.kegiatan.on && (
          <>
            <div className="g1" style={{ marginTop: 8 }}><label htmlFor="kg-j">Nama kegiatan</label><input id="kg-j" value={L.kegiatan.judul} onChange={(e) => up({ kegiatan: { ...L.kegiatan, judul: e.target.value.slice(0, 100) } })} /></div>
            <Slot slot="kegiatan" label="Dokumentasi kegiatan" toast={toast} />
          </>
        )}
        <Slot slot="warna" label="Kode Warna Makanan Dinner" toast={toast} />
        <p className="hint">Tips: di tab Menu (Dinner) ada tombol “Simpan ke Laporan” pada kolase kode warna.</p>
        {!L.kegiatan.on && <p className="hint">Tanpa kegiatan, Kode Warna menempati kolom kedua dan kolom ketiga dikosongkan.</p>}
      </section>

      <section aria-labelledby="hv-l5">
        <h2 id="hv-l5">Slide 5 · Daily Inspeksi</h2>
        <Slot slot="before" label="Foto Before" toast={toast} />
        <Slot slot="after" label="Foto After" toast={toast} />
        <label>Jenis temuan</label>
        <div className="hv-seg" role="tablist" aria-label="Jenis temuan">
          {(["negatif", "positif"] as const).map((j) => <button key={j} type="button" role="tab" aria-selected={L.jenis === j} className={L.jenis === j ? "on" : ""} onClick={() => up({ jenis: j })}>Temuan {j}</button>)}
        </div>
        <div className="g1"><label htmlFor="in-area">Judul area</label><input id="in-area" value={L.area} onChange={(e) => up({ area: e.target.value })} /></div>
        <div className="g1"><label htmlFor="in-lok">Lokasi</label><input id="in-lok" value={L.lokasi} onChange={(e) => up({ lokasi: e.target.value })} /></div>
        <div className="g2">
          <div><label htmlFor="in-obs">Observer</label><input id="in-obs" value={L.observer} onChange={(e) => up({ observer: e.target.value })} /></div>
          <div><label htmlFor="in-pg">Pengawas</label><input id="in-pg" value={L.pengawas} placeholder="isi nama" onChange={(e) => up({ pengawas: e.target.value })} /></div>
        </div>
        <div className="g1"><label htmlFor="in-tm">{L.jenis === "negatif" ? "Temuan negatif" : "Temuan positif"}</label><textarea id="in-tm" rows={3} value={L.temuan} onChange={(e) => up({ temuan: e.target.value })} /></div>
        {L.jenis === "negatif" && (
          <>
            <div className="g1"><label htmlFor="in-ac">Action / tindakan perbaikan</label><textarea id="in-ac" rows={3} value={L.tindakan} onChange={(e) => up({ tindakan: e.target.value })} /></div>
            <label>Status</label>
            <div className="hv-seg" role="tablist" aria-label="Status temuan">
              {(["Close", "Open"] as const).map((st) => <button key={st} type="button" role="tab" aria-selected={L.status === st} className={L.status === st ? "on" : ""} onClick={() => up({ status: st })}>{st}</button>)}
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="hv-pv">
        <h2 id="hv-pv">Pratinjau {L.malam ? 7 : 6} slide</h2>
        <div className="hv-slides">
          {["Sampul", "P5M & Presensi Shift Pagi", ...(L.malam ? ["P5M & Presensi Shift Malam"] : []), "Safe Day & Summary Briefing", "Daily Activity", "Daily Inspeksi", "Penutup"].map((t, i) => (
            <figure key={t}><canvas ref={(el) => { cvs.current[i] = el; }} aria-label={`Slide ${i + 1}: ${t}`} /><figcaption>{i + 1}. {t}</figcaption></figure>
          ))}
        </div>
      </section>

      <div className="hv-sticky">
        <div className="acts" style={{ marginTop: 0 }}>
          <button type="button" className="hv-wa" disabled={!!busy} onClick={pptx}>{busy === "PPTX" ? "Membuat PPTX…" : "Unduh PPTX"}</button>
          <button type="button" className="hv-wa" disabled={!!busy} onClick={pdf}>{busy === "PDF" ? "Membuat PDF…" : "Unduh PDF"}</button>
        </div>
      </div>
    </>
  );
}
