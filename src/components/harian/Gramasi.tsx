"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import { blobOf, drawGramCollage } from "@/lib/canvas";
import { gramasiText, kalOf, pmDefault, pmOf, pmRows, PM, PMeal, rowLabel, tfIdx, zipName } from "@/lib/gramasi";
import { useSlotPhotos } from "@/lib/photos";
import { fmt, norm, num } from "@/lib/text";
import { useFoods } from "../FoodsContext";
import type { MealKey, State, Sync } from "@/lib/report";
import NameInput from "../NameInput";
import type { Ask } from "../Confirm";
import { copyText, saveBlob, sendImage } from "@/lib/share";

// Form Gramasi Packmeal (Lunch / Supper), ada di kelompok Menu (tanggal dan site dari Info umum): 8 baris nama + gramasi + foto timbangan. Nama baris 2-5 adalah
// menu Test Food waktu makan itu: mengetik di sini langsung mengubah Test Food dan Menu & Kalori (sama seperti mengetik di Test Food).
// Kolom nama memakai saran dari data makanan. Foto disimpan per kotak dan ikut tersinkron antar perangkat (lib/imgsync.ts).
type Props = { s: State; setS: (fn: (p: State) => State) => void; syncOf: (m: MealKey) => Sync; ns: string; toast: (m: string) => void; confirm: (a: Ask) => void };
export default function Gramasi({ s, setS, syncOf, ns, toast, confirm }: Props) {
  const p = pmOf(s), rows = pmRows(s, p);
  const ids = useMemo(() => rows.map((r) => `${ns}gram-${p.meal[0]}-${r.no}`), [ns, p.meal]); // eslint-disable-line react-hooks/exhaustive-deps
  const ph = useSlotPhotos(ids);
  const [pv, setPv] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setPm = (patch: Partial<PM>) => setS((x) => ({ ...x, pm: { ...pmOf(x), ...patch } }));
  const edit = (k: "n" | "g", i: number, v: string) => setS((x) => { const q = pmOf(x); return { ...x, pm: { ...q, [k]: q[k].map((o, j) => (j === i ? v : o)) } }; });
  // Baris 2-5: nama ada di Test Food. Baris berpasangan (sid) diubah lewat sync supaya Menu & Kalori ikut berubah.
  const tfRow = (i: number) => { const menu = s.md[p.meal]?.menu ?? []; return menu[tfIdx(menu, i)]; };
  const editTf = (i: number, v: string) => {
    const sid = tfRow(i)?.sid;
    if (sid) { syncOf(p.meal).name("menu", sid, v); return; }
    setS((x) => {
      const md = x.md[p.meal], k = tfIdx(md.menu, i);
      return k < 0 ? x : { ...x, md: { ...x.md, [p.meal]: { ...md, menu: md.menu.map((r, j) => (j === k ? { ...r, n: v } : r)) } } };
    });
  };

  // kkal per 100 g: nomor 2-5 dari baris Menu & Kalori pasangannya (sid sama) kalau terisi, selain itu dari data makanan menurut nama.
  const { foods } = useFoods();
  const kr = s.md[p.meal]?.rows ?? [];
  const krOf = (i: number) => { const sid = tfRow(i)?.sid; return sid ? kr.find((x) => x.sid === sid) : undefined; };
  const per100 = rows.map((r, i) => (r.fixed ? num(krOf(i)?.kkal) : null) ?? (r.name ? foods.find((f) => f.key === norm(r.name))?.kkal ?? null : null));
  const kal = rows.map((r, i) => kalOf(r.gram, per100[i]));
  const totKal = kal.reduce<number>((a, k) => a + (k ?? 0), 0);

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

  const pick = async (i: number, f?: File) => { if (f && !(await ph.set(ids[i], f))) toast("Foto tidak bisa dibaca"); };
  // Beberapa foto sekaligus: mengisi kotak yang masih kosong, berurutan dari atas.
  const bulk = async (fs: FileList | null) => {
    const list = fs ? [...fs] : [], empty = ids.filter((id) => !ph.map[id]);
    for (let k = 0; k < Math.min(list.length, empty.length); k++) await ph.set(empty[k], list[k]);
    if (list.length > empty.length) toast(`Kotak kosong hanya ${empty.length}; ${list.length - empty.length} foto terakhir tidak dipakai`);
  };
  const base = `gramasi-packmeal-${p.meal.toLowerCase()}-${s.dt}`;
  const send = async () => {
    if (!have) { toast((await copyText(text)) ? "Belum ada foto. Teks disalin." : "Belum ada foto"); return; }
    const r = ready.current;
    if (!r || r.gen !== gen.current) { toast("Kolase masih disiapkan. Tunggu pratinjau muncul, lalu ketuk Kirim lagi."); return; }
    setBusy(true);
    try { await sendImage(r.blob, base + ".jpg", text, toast); } finally { setBusy(false); }
  };
  const zip = async () => {
    if (!have) { toast("Belum ada foto"); return; }
    setBusy(true);
    try {
      const z = new JSZip();
      rows.forEach((r, i) => { const f = ph.map[ids[i]]?.file; if (f) z.file(zipName(r), f); }); // hanya nomor berfoto
      z.file("kolase.jpg", await collage());
      saveBlob(await z.generateAsync({ type: "blob", compression: "STORE" }), base + ".zip"); // JPEG sudah terkompres
      toast("ZIP diunduh");
    } catch { toast("ZIP gagal dibuat"); } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="gr-h">
      <h2 id="gr-h">Gramasi Packmeal</h2>
      <div className="g2">
        <div>
          <label htmlFor="gr-meal">Waktu makan</label>
          <select id="gr-meal" value={p.meal} onChange={(e) => setPm({ meal: e.target.value as PMeal, n: pmDefault().n, g: pmDefault().g, buah: false })}><option>Lunch</option><option>Supper</option></select>
        </div>
        <div><label htmlFor="gr-cat">Katering</label><input id="gr-cat" value={p.cat} onChange={(e) => setPm({ cat: e.target.value })} /></div>
      </div>
      <p className="hint">Nomor 2–5 mengikuti Test Food {p.meal} (diubah di sini ikut berubah di sana).</p>

      {rows.map((r, i) => {
        const photo = ph.map[ids[i]];
        return (
          <div key={r.no} style={{ margin: "8px 0" }}>
          <div className="gr-row">
            <b>{r.no}</b>
            <div className="gr-name">
              {i === 7 && (
                <select aria-label="Isi nomor 8" value={p.buah ? "b" : "a"} onChange={(e) => setPm({ buah: e.target.value === "b" })} >
                  <option value="a">Agar-agar</option><option value="b">Buah</option>
                </select>
              )}
              {i === 7 && !p.buah ? null : (
                <div style={{ minWidth: 0 }}>
                  <NameInput label={`Nama nomor ${r.no}`} value={r.fixed ? (tfRow(i)?.n ?? "") : p.n[i]} placeholder={i === 7 ? "Nama buah" : r.name || "Nama makanan"}
                    onChange={(v) => (r.fixed ? editTf(i, v) : edit("n", i, v))}
                    onFood={(f) => { const sid = r.fixed ? tfRow(i)?.sid : undefined; if (sid) syncOf(p.meal).food(sid, f); else if (r.fixed) editTf(i, f.nama); else edit("n", i, f.nama); }} />
                </div>
              )}
            </div>
            <input aria-label={`Gramasi nomor ${r.no} (gram)`} className={r.ok == null ? undefined : r.ok ? "gr-ok" : "gr-no"} inputMode="decimal" placeholder="gr" value={p.g[i]} onChange={(e) => edit("g", i, e.target.value)} />
            <div style={{ display: "flex", gap: 4 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photo && <img data-zoom src={photo.url} alt={`Foto nomor ${r.no}, ketuk untuk memperbesar`} style={{ width: 52, height: 44, objectFit: "cover", borderRadius: 8, cursor: "zoom-in" }} />}
              <label className="hv-btn ghost" style={{ minHeight: 44, padding: 0, flex: 1, justifyContent: "center" }} aria-label={photo ? `Ganti foto nomor ${r.no}` : `Foto nomor ${r.no}`}>
                {photo ? "↻" : "📷"}
                <input className="hv-vh" type="file" accept="image/*" onChange={(e) => { void pick(i, e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>
          </div>
          {r.std != null && (
            <p className="gr-n">
              {r.ok == null ? `Standar ${r.std} gr` : r.ok ? <><b className="gr-b ok">✓</b>Sesuai standar ({r.std} gr)</> : <><b className="gr-b no">✗</b>Kurang {Math.round((r.std - (num(r.gram) ?? 0)) * 10) / 10} gr dari standar {r.std} gr</>}
            </p>
          )}
          {per100[i] != null && (
            <p className="gr-n">{kal[i] == null ? `${fmt(per100[i]!)} kkal/100 g` : `${r.gram} gr ÷ 100 × ${fmt(per100[i]!)} kkal = ${fmt(kal[i]!)} kkal`}</p>
          )}
          </div>
        );
      })}

      <p style={{ margin: "10px 0 0" }}><b>Total kalori: {fmt(Math.round(totKal * 10) / 10)} kkal</b>{kal.some((k, i) => k == null && rows[i].name) && <span className="hint"> (nomor tanpa gramasi atau kalori belum dihitung)</span>}</p>
      <div className="acts">
        <label className="hv-btn ghost">🖼 Pilih banyak foto<input className="hv-vh" type="file" accept="image/*" multiple onChange={(e) => { void bulk(e.target.files); e.target.value = ""; }} /></label>
        {have > 0 && <button type="button" onClick={() => confirm({
          title: `Hapus semua foto Gramasi ${p.meal}?`,
          body: <p>{have} foto dihapus dari perangkat ini dan dari perangkat lain pada site yang sama. Teks dan gramasi tidak ikut terhapus.</p>,
          actions: [{ label: "Ya, hapus foto", kind: "d", run: () => rows.forEach((_, i) => ph.clear(ids[i])) }],
        })}>Hapus semua foto</button>}
        <button type="button" onClick={() => confirm({
          title: `Reset Gramasi ${p.meal}?`,
          body: <p>Nama, gramasi, dan {have} foto {p.meal} dikosongkan, juga di perangkat lain pada site yang sama. Nama nomor 2–5 (Test Food) tidak ikut terhapus. Katering tetap.</p>,
          actions: [{ label: "Ya, reset", kind: "d", run: () => { setPm({ n: pmDefault().n, g: pmDefault().g, buah: false }); rows.forEach((_, i) => ph.clear(ids[i])); } }],
        })}>Reset isian</button>
      </div>
      {pv && /* eslint-disable-next-line @next/next/no-img-element */ <img data-zoom className="hv-pv" src={pv} alt="Pratinjau kolase gramasi" />}

      <label htmlFor="gr-txt" style={{ marginTop: 12 }}>Teks WhatsApp</label>
      <textarea id="gr-txt" rows={13} readOnly value={text} />
      <div className="acts">
        <button type="button" className="hv-wa" disabled={busy} onClick={send}>{busy ? "Menyusun…" : "Kirim ke WhatsApp"}</button>
        <button type="button" onClick={async () => toast((await copyText(text)) ? "Teks disalin" : "Gagal menyalin, salin manual")}>Salin teks</button>
        <button type="button" disabled={busy || !have} onClick={zip}>Unduh ZIP foto</button>
      </div>
      <p className="hint">ZIP berisi foto yang sudah diberi nomor (1-nasi-putih.jpg, dst.) dan kolase.jpg.</p>
    </section>
  );
}
