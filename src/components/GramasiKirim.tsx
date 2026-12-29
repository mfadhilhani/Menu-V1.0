"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { blobOf, drawGramCollage } from "@/lib/canvas";
import { gramasiText, pmOf, pmRows, rowLabel } from "@/lib/gramasi";
import { useSlotPhotos } from "@/lib/photos";
import type { State } from "@/lib/report";
import { copyText, sendImage } from "@/lib/share";

// Teks, foto, dan kolase Gramasi Packmeal untuk waktu makan di Info umum. Dipakai form Gramasi dan jalan pintas kirim di Test Food.
export function useGramasiSend(s: State, ns: string, toast: (m: string) => void) {
  const p = pmOf(s), rows = pmRows(s, p);
  const ids = useMemo(() => rows.map((r) => `${ns}gram-${p.meal[0]}-${r.no}`), [ns, p.meal]); // eslint-disable-line react-hooks/exhaustive-deps
  const ph = useSlotPhotos(ids);
  const [pv, setPv] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const has = rows.map((_, i) => !!ph.map[ids[i]]);
  const have = has.filter(Boolean).length;
  // Nomor tanpa foto tidak masuk teks chat dan kolase (kalau belum ada foto sama sekali, teks tetap lengkap).
  const text = gramasiText(s, have ? has : undefined);
  const shown = rows.map((r, i) => ({ r, i })).filter(({ i }) => !have || has[i]);
  const imgs = shown.map(({ i }) => ph.map[ids[i]]?.bmp ?? null);
  const labelSig = shown.map(({ r }) => rowLabel(r)).join("|");
  const collage = async () => {
    const cv = document.createElement("canvas");
    drawGramCollage(cv, imgs, shown.map(({ r }) => rowLabel(r)));
    return blobOf(cv, "image/jpeg", 0.88);
  };

  // Pratinjau kolase; dibuat ulang (tertunda sebentar) setiap foto atau label berubah. Hasilnya disimpan untuk tombol Kirim:
  // menu bagikan HP hanya mau dibuka langsung dari ketukan, jadi kolase tidak boleh baru disusun setelah tombol diketuk
  // (kalau begitu gambar tidak ikut terkirim, hanya teksnya).
  const ready = useRef<{ gen: number; blob: Blob } | null>(null), gen = useRef(0);
  useEffect(() => {
    const g = ++gen.current;
    ready.current = null;
    if (!have) { setPv(null); return; }
    let dead = false, url: string | null = null;
    const t = setTimeout(async () => {
      try {
        const b = await collage();
        if (dead) return;
        ready.current = { gen: g, blob: b };
        url = URL.createObjectURL(b); setPv(url);
      } catch { if (!dead) setPv(null); }
    }, 200);
    return () => { dead = true; clearTimeout(t); if (url) URL.revokeObjectURL(url); };
  }, [ph.map, labelSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const base = `gramasi-packmeal-${p.meal.toLowerCase()}-${s.dt}`;
  const send = async () => {
    if (!have) { toast((await copyText(text)) ? "Belum ada foto. Teks disalin." : "Belum ada foto"); return; }
    const r = ready.current;
    if (!r || r.gen !== gen.current) { toast("Kolase masih disiapkan. Tunggu pratinjau muncul, lalu ketuk Kirim lagi."); return; }
    setBusy(true);
    try { await sendImage(r.blob, base + ".jpg", text, toast); } finally { setBusy(false); }
  };
  return { p, rows, ids, ph, has, have, text, pv, busy, setBusy, collage, send, base };
}

// Jalan pintas di Test Food (Lunch/Supper): kirim Gramasi tanpa membuka menu Gramasi. Isian dan foto tetap diisi di menu Gramasi.
export default function GramasiKirim({ s, ns, toast, open }: { s: State; ns: string; toast: (m: string) => void; open: () => void }) {
  const { p, have, text, pv, busy, send } = useGramasiSend(s, ns, toast);
  return (
    <section aria-labelledby="grk-h">
      <h2 id="grk-h">Kirim Gramasi Packmeal {p.meal}</h2>
      <p className="hint">{have ? `${have} dari 8 nomor sudah berfoto.` : "Belum ada foto gramasi."} Isian dan foto diubah di menu Gramasi.</p>
      {pv && /* eslint-disable-next-line @next/next/no-img-element */ <img data-zoom className="hv-pv" src={pv} alt="Pratinjau kolase gramasi" />}
      <div className="acts">
        <button type="button" className="hv-wa" disabled={busy} onClick={send}>{busy ? "Menyusun…" : "Kirim Gramasi ke WhatsApp"}</button>
        <button type="button" onClick={async () => toast((await copyText(text)) ? "Teks gramasi disalin" : "Gagal menyalin, salin manual")}>Salin teks</button>
        <button type="button" onClick={open}>Buka Gramasi</button>
      </div>
    </section>
  );
}
