"use client";
import { useEffect, useRef, useState } from "react";
import { BARANG, Rep, Suhu, SUHU } from "@/lib/harian";
import { buildImage, loadKeptPhotos, markSent, peekPhotos, usePhotos, usePhotoVersion } from "@/lib/harianPhotos";
import { sendImage } from "@/lib/share";
import { todayStr } from "@/lib/text";
import ChecklistPenerimaan from "./ChecklistPenerimaan";
import PhotoReport from "./PhotoReport";

const gid = (t: Suhu, k: string) => `${t}_${k}`;
const rid = (t: Suhu, k: string, i: number) => `terima-${gid(t, k)}-${i}`;

function Status({ id }: { id: string }) {
  const p = usePhotos(id);
  return <b className="hv-ok">{p.sent ? "✓ terkirim" : p.files.length ? `● ${p.files.length} foto siap` : ""}</b>;
}

export default function TerimaTab({ toast, syncSite, sync }: { toast: (m: string) => void; syncSite: string; sync: boolean }) {
  const [date, setDate] = useState(todayStr());
  const [site, setSite] = useState("BCP");
  const [cur, setCur] = useState<Suhu>("Frozen");
  const [on, setOn] = useState<string[]>([]);            // "Suhu_kunci" yang dicentang
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const pv = usePhotoVersion();
  const sending = useRef(false);
  const s = site.trim() || "BCP";
  // Barang yang punya foto (tersimpan belum 24 jam, atau baru masuk dari perangkat lain) otomatis dicentang.
  useEffect(() => { void loadKeptPhotos(); }, []);
  useEffect(() => {
    const has: string[] = [];
    SUHU.forEach((t) => BARANG[t].forEach((g) => g.reps?.forEach((_, i) => { if (peekPhotos(rid(t, g.key, i)).files.length) has.push(gid(t, g.key)); })));
    setOn((x) => (has.every((k) => x.includes(k)) ? x : [...new Set([...x, ...has])]));
  }, [pv]);

  // Semua laporan pada barang yang dicentang, dan mana yang sudah ada foto tapi belum terkirim.
  const aktif: { id: string; rep: Rep; label: string }[] = [];
  SUHU.forEach((t) => BARANG[t].forEach((g) => { if (g.reps && on.includes(gid(t, g.key))) g.reps.forEach((rep, i) => aktif.push({ id: rid(t, g.key, i), rep, label: `${t} · ${g.label} · ${rep.name}` })); }));
  const siap = aktif.filter((a) => peekPhotos(a.id).files.length > 0 && !peekPhotos(a.id).sent);

  const toggle = (k: string, v: boolean) => setOn((x) => (v ? [...x, k] : x.filter((y) => y !== k)));
  // Kirim laporan berfoto berikutnya yang belum terkirim.
  const next = async () => {
    const a = siap[0];
    if (!a) { toast("Belum ada laporan berfoto yang menunggu dikirim"); return; }
    if (sending.current) return;
    sending.current = true;
    setOpen((x) => ({ ...x, [a.id]: true }));
    try {
      const ph = peekPhotos(a.id), b = await buildImage(ph.files, ph.lay);
      if (b && (await sendImage(b, `${a.id}-${Date.now()}.jpg`, a.rep.cap(s, date), toast))) markSent(a.id);
    } catch { toast("Gambar gagal disusun"); } finally { sending.current = false; }
  };

  return (
    <>
      <section aria-labelledby="hv-tm">
        <h2 id="hv-tm">Penerimaan Barang</h2>
        <div className="g2">
          <div><label htmlFor="tm-date">Tanggal</label><input id="tm-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div><label htmlFor="tm-site">Site</label><input id="tm-site" value={site} onChange={(e) => setSite(e.target.value)} /></div>
        </div>
        <label>Jenis suhu</label>
        <div className="hv-seg" role="tablist" aria-label="Jenis suhu" style={{ marginBottom: 10 }}>
          {SUHU.map((t) => <button key={t} type="button" role="tab" aria-selected={cur === t} className={cur === t ? "on" : ""} onClick={() => setCur(t)}>{t}{BARANG[t].some((g) => on.includes(gid(t, g.key))) ? " •" : ""}</button>)}
        </div>
        <label>Pilih barang yang diterima</label>
        <div className="hv-chips" role="group" aria-label="Barang yang diterima">
          {BARANG[cur].map((g) => {
            const k = gid(cur, g.key), checked = on.includes(k);
            return (
              <label key={k} className={"hv-chip" + (checked ? " on" : "") + (g.reps ? "" : " dis")}>
                <input className="hv-vh" type="checkbox" disabled={!g.reps} checked={checked} onChange={(e) => toggle(k, e.target.checked)} />
                {g.label}{g.reps ? "" : " (segera hadir)"}
              </label>
            );
          })}
        </div>
      </section>
      {aktif.length === 0 && <p className="hv-empty">Centang jenis barang di atas untuk menampilkan form laporannya.</p>}
      {SUHU.map((t) => BARANG[t].map((g) => g.reps && on.includes(gid(t, g.key)) && (
        <div className="hv-grp" key={gid(t, g.key)}>
          <h3>{t} · {g.label}</h3>
          {g.reps.map((rep, i) => {
            const id = rid(t, g.key, i), isOpen = open[id] !== false;
            return (
              <details className="hv-cd" key={id} open={isOpen} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; setOpen((x) => (x[id] === o ? x : { ...x, [id]: o })); }}>
                <summary>{rep.name} <Status id={id} /></summary>
                <PhotoReport id={id} defLay={rep.lay} caption={rep.cap(s, date)} toast={toast} />
              </details>
            );
          })}
        </div>
      )))}
      <ChecklistPenerimaan suhu={cur} ikanSaja={on.includes(gid("Frozen", "ikan")) && !on.includes(gid("Frozen", "poultry"))} site={s} toast={toast} syncSite={syncSite} sync={sync} />
      {aktif.length > 0 && (
        <div className="hv-sticky">
          <button type="button" className="hv-wa" disabled={siap.length === 0} onClick={next}>Kirim berikutnya{siap.length ? ` (${siap.length})` : ""}</button>
        </div>
      )}
    </>
  );
}
