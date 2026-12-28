"use client";
import { useEffect, useRef, useState } from "react";
import { addPhotos, buildImage, fileUrl, Lay, loadKeptPhotos, markSent, movePhoto, removePhoto, setLay, usePhotos } from "@/lib/harianPhotos";
import { LapSlot, setLapImage } from "@/lib/laporanStore";
import { saveBlob, sendImage } from "@/lib/share";

// Susunan foto yang terakhir diteruskan ke Laporan, per form. Dipakai supaya membuka ulang form (atau pergantian shift)
// tidak menimpa slot Laporan dengan foto yang sama; hanya perubahan foto yang diteruskan.
const mirrored = new Map<string, { f: File[]; l: Lay }>();

// Foto + keterangan + kirim. Foto disimpan di memori halaman (lib/harianPhotos), jadi tidak hilang saat pindah tab.
// lapSlot: kalau diisi (Site BCP), gambar hasil susunan otomatis ikut masuk ke slot itu di tab Laporan.
export default function PhotoReport({ id, defLay = "v", caption, toast, lapSlot }: { id: string; defLay?: Lay; caption: string; toast: (m: string) => void; lapSlot?: LapSlot }) {
  const ph = usePhotos(id, defLay);
  useEffect(() => { void loadKeptPhotos(); }, []);   // foto tersimpan / dari perangkat lain
  const [cap, setCap] = useState(caption);
  const [pv, setPv] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slot = useRef(lapSlot);
  slot.current = lapSlot;
  useEffect(() => { setCap(caption); }, [caption]);

  // Pratinjau hasil susunan; dibuat ulang (tertunda sebentar) setiap foto atau susunan berubah.
  useEffect(() => {
    let dead = false, url: string | null = null;
    const t = setTimeout(async () => {
      try {
        const b = await buildImage(ph.files, ph.lay);
        if (dead) return;
        if (b) {
          url = URL.createObjectURL(b); setPv(url);
          const m = mirrored.get(id);
          if (slot.current && (!m || m.f !== ph.files || m.l !== ph.lay)) { mirrored.set(id, { f: ph.files, l: ph.lay }); void setLapImage(slot.current, b); }
        } else setPv(null);
      } catch { if (!dead) setPv(null); }
    }, 120);
    return () => { dead = true; clearTimeout(t); if (url) URL.revokeObjectURL(url); };
  }, [ph.files, ph.lay, id]);

  const n = ph.files.length;
  const take = (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files) void addPhotos(id, e.target.files, defLay); e.target.value = ""; };
  const name = () => `${id.replace(/[^a-z0-9]+/gi, "-")}-${Date.now()}.jpg`;
  const send = async () => {
    setBusy(true);
    try {
      const b = await buildImage(ph.files, ph.lay);
      if (!b) { toast("Pilih foto dulu"); return; }
      if (await sendImage(b, name(), cap, toast)) markSent(id);
    } catch { toast("Gambar gagal disusun. Coba foto yang lebih kecil."); } finally { setBusy(false); }
  };
  const dl = async () => {
    const b = await buildImage(ph.files, ph.lay);
    if (!b) { toast("Pilih foto dulu"); return; }
    saveBlob(b, name()); toast("Gambar diunduh");
  };
  return (
    <div className="hv-pc">
      <div className="hv-add">
        <label className="hv-btn ghost">📷 Kamera<input className="hv-vh" type="file" accept="image/*" capture="environment" onChange={take} /></label>
        <label className="hv-btn ghost">🖼 Galeri<input className="hv-vh" type="file" accept="image/*" multiple onChange={take} /></label>
      </div>
      {n === 0 && <p className="hint">Belum ada foto. Ketuk Kamera atau Galeri (bisa pilih beberapa sekaligus).</p>}
      {n > 0 && (
        <div className="hv-thumbs">
          {ph.files.map((f, i) => (
            <figure className="hv-th" key={f.name + f.size + f.lastModified + i}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-zoom src={fileUrl(f)} alt={`Foto ${i + 1}`} decoding="async" />
              <b>{i + 1}</b>
              <button type="button" className="rm" aria-label={`Hapus foto ${i + 1}`} onClick={() => removePhoto(id, i)}>×</button>
              {i > 0 && <button type="button" className="mv" aria-label={`Geser foto ${i + 1} ke depan`} onClick={() => movePhoto(id, i)}>‹</button>}
            </figure>
          ))}
        </div>
      )}
      {n > 1 && (
        <div className="g1" style={{ marginTop: 10 }}>
          <label htmlFor={id + "-lay"}>Susunan foto</label>
          <select id={id + "-lay"} value={ph.lay} onChange={(e) => setLay(id, e.target.value as Lay)}>
            <option value="v">Atas – bawah</option><option value="h">Berjajar</option><option value="g">Kolase 2 kolom</option>
          </select>
        </div>
      )}
      {pv && n > 0 && (
        // eslint-disable-next-line @next/next/no-img-element
        <img data-zoom className="hv-pv" src={pv} alt="Pratinjau gambar yang dikirim" />
      )}
      <label htmlFor={id + "-cap"} style={{ marginTop: 12 }}>Keterangan gambar</label>
      <textarea id={id + "-cap"} rows={3} value={cap} onChange={(e) => setCap(e.target.value)} />
      <div className="acts">
        <button type="button" className="hv-wa" disabled={!n || busy} onClick={send}>{busy ? "Menyusun…" : ph.sent ? "✓ Terkirim · kirim lagi" : "Kirim ke WhatsApp"}</button>
        <button type="button" disabled={!n || busy} onClick={dl}>Unduh gambar</button>
      </div>
    </div>
  );
}
