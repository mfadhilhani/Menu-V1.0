"use client";
import { useEffect, useRef, useState } from "react";
import { blobOf, Brand, DINNER_TEMPLATES, drawKolase, drawPoster, posterDate, EXTRA_MAX, Meal, SlotView, SLOT_COUNT, TEMPLATE_NAMES, tvFrames } from "@/lib/canvas";
import { slotKey } from "@/lib/days";
import { setLapImage } from "@/lib/laporanStore";
import { libDel, libGet, libPut } from "@/lib/photolib";
import { useSlotPhotos } from "@/lib/photos";
import { cur, kaloriReport, siteName, Slot, State, Sync, warnaMessage } from "@/lib/report";
import { saveBlob, shareFiles } from "@/lib/share";
import { norm, num, toTitle } from "@/lib/text";
import { useFoods } from "./FoodsContext";
import NameInput from "./NameInput";
import { SortableList } from "./Sortable";
import { useSendGuard } from "./SendGuard";

type SetSlots = (fn: (l: Slot[]) => Slot[]) => void;
// ns = awalan site pada kunci foto ("" untuk BCP), brand = identitas site selain BCP (null untuk BCP).
type Props = { s: State; up: (p: Partial<State>) => void; setSlots: SetSlots; sync: Sync; toast: (m: string) => void; ns: string; brand: Brand | null };

export default function PosterSection({ s, up, setSlots, sync, toast, ns, brand }: Props) {
  const guard = useSendGuard();
  const meal = s.meal as Meal, dinner = meal === "Dinner";
  const slots = cur(s).slots, set = setSlots;
  const names = (k: string) => (k === "Dinner" ? DINNER_TEMPLATES : TEMPLATE_NAMES); // Galeri Malam hanya untuk poster biasa Dinner
  const tplOf = (k: string) => Math.min(names(k).length - 1, Math.max(0, Math.round(s.pt?.[k] ?? 0)));
  const tpl = tplOf(meal), tplK = tplOf(meal + "-kolase");
  const label = s.pl?.[meal] ?? "";
  const picker = (k: string, cur: number, what: string) => (
    <>
      <p className="hint" style={{ margin: "0 0 6px" }}>Pilih desain {what} {meal}:</p>
      <div className="seg" role="radiogroup" aria-label={`Desain ${what} ${meal}`}>
        {names(k).map((t, i) => (
          <button key={t} type="button" role="radio" aria-checked={cur === i} className={cur === i ? "on" : ""} onClick={() => up({ pt: { ...s.pt, [k]: i } })}>{t}</button>
        ))}
      </div>
    </>
  );
  const { foods, patchFood, addManual } = useFoods();
  const pk = (id: string) => slotKey(ns, s.dt, id);   // foto per tanggal: tiap tanggal punya foto posternya sendiri
  const photos = useSlotPhotos(Object.values(s.md).flatMap((m) => m.slots).map((x) => pk(x.id)));
  const poster = useRef<HTMLCanvasElement>(null), kolase = useRef<HTMLCanvasElement>(null);
  const ready = useRef<{ poster?: Blob; kolase?: Blob }>({});
  const [hasKolase, setHasKolase] = useState(false);
  const upd = (id: string, p: Partial<Slot>) => set((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  // Menu extra 1 dan 2 = kotak tambahan di bawah poster (Breakfast: menu 5-6, Dinner: menu 7-8). Ada tidaknya ditandai id kotaknya.
  const xid = (k: number) => `${meal[0]}-sl-x${k}`;
  const hasX = (k: number) => slots.some((x) => x.id === xid(k));
  const toggleX = (k: number, on: boolean) => set((l) => (on ? (l.some((x) => x.id === xid(k)) ? l : [...l, { id: xid(k), n: "", kkal: "", desc: "" }]) : l.filter((x) => x.id !== xid(k))));

  const mkViews = (): SlotView[] => slots.map((x) => ({ name: toTitle(x.n), desc: x.desc, kkal: num(x.kkal), img: photos.map[pk(x.id)]?.bmp ?? null }));
  const [vid, setVid] = useState<{ file: File; url: string } | null>(null);
  const [vbusy, setVbusy] = useState("");
  const dropVid = () => setVid((v) => { if (v) URL.revokeObjectURL(v.url); return null; });

  // Gambar ulang poster dan kolase setiap isian atau foto berubah (jeda singkat supaya tidak berat).
  // Video lama dibuang karena isinya sudah tidak sesuai.
  useEffect(() => {
    const views = mkViews();
    dropVid();
    ready.current = {};
    gen.current++;
    let dead = false, pre: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(async () => {
      try {
        if (poster.current) await drawPoster(poster.current, meal, views, brand, tpl, posterDate(s.dt), label);
        const hk = !!kolase.current && (await drawKolase(kolase.current, views, brand, tplK, posterDate(s.dt)));
        setHasKolase(hk);
        // File kiriman disiapkan sekarang: menu bagikan HP harus dibuka langsung dari ketukan tombol Kirim.
        const r: typeof ready.current = {};
        if (poster.current) r.poster = await blobOf(poster.current, "image/jpeg", 0.9);
        if (kolase.current && hk) r.kolase = await blobOf(kolase.current, "image/jpeg", 0.9);
        if (!dead) ready.current = r;
        // Siapkan video di latar setelah isian tenang 1,5 detik (hanya saat halaman sedang dilihat).
        if (!dead && hk) pre = setTimeout(() => { if (document.visibilityState === "visible") startVideo(); }, 1500);
      } catch (e) { console.error("[poster]", e); }
    }, 150);
    // Isian berubah: kiriman video lama dihentikan supaya tidak berebut sinyal dengan kiriman baru.
    return () => { dead = true; clearTimeout(t); clearTimeout(pre); job.current?.ac.abort(); job.current = null; };
  }, [meal, slots, photos.map, brand, ns, tpl, tplK, s.dt, label]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- simpanan foto per nama menu ----------
  // Foto yang dipasang untuk suatu menu disimpan dengan kunci nama menu itu, dan dipasang lagi otomatis saat nama
  // yang sama dipakai (mis. besok atau minggu depan). Foto poster per tanggal terhapus 7 hari setelah tanggalnya.
  const lib = useRef({ pend: new Set<string>(), off: new Map<string, string>(), tried: new Set<string>() });
  const live = useRef({ slots, map: photos.map });
  live.current = { slots, map: photos.map };
  const pickPhoto = async (x: Slot, f: File) => {
    const pid = pk(x.id), saved = await photos.set(pid, f);
    if (!saved) { toast("Foto tidak bisa dibaca. Coba foto lain (JPG atau PNG)."); return; }
    const k = norm(x.n);
    lib.current.off.delete(pid);
    if (k.length >= 2) { lib.current.pend.delete(pid); libPut(k, saved); } else lib.current.pend.add(pid); // belum bernama: disimpan setelah namanya diisi
  };
  const dropPhoto = (x: Slot, forget: boolean) => {
    const pid = pk(x.id), k = norm(x.n);
    if (k) lib.current.off.set(pid, k); // jangan dipasang otomatis lagi untuk nama ini selama halaman terbuka
    lib.current.pend.delete(pid);
    photos.clear(pid);
    if (forget && k) { libDel(k); toast("Foto dihapus dari simpanan"); }
  };
  useEffect(() => {
    if (!photos.ready) return;
    const t = setTimeout(() => {
      slots.forEach(async (x) => {
        const pid = pk(x.id), k = norm(x.n), ph = photos.map[pid], L = lib.current;
        if (ph) {
          if (ph.auto && ph.auto !== k) { photos.clear(pid); return; }           // nama diganti: foto simpanan menu lama dilepas
          if (!ph.auto && L.pend.has(pid) && k.length >= 2) { L.pend.delete(pid); libPut(k, ph.file); }
          return;
        }
        if (k.length < 2 || L.off.get(pid) === k || L.tried.has(pid + "\n" + k)) return;
        L.tried.add(pid + "\n" + k);
        const f = await libGet(k);
        const now = live.current;
        if (f && !now.map[pid] && norm(now.slots.find((y) => y.id === x.id)?.n || "") === k) photos.set(pid, f, k, true);
      });
    }, 700);
    return () => clearTimeout(t);
  }, [slots, photos.map, photos.ready, ns]); // eslint-disable-line react-hooks/exhaustive-deps

  // Video TV: kartu tiap menu digambar di HP, MP4 disusun di server (hasil sama di iPhone dan Android).
  // Supaya tombol langsung memberi hasil, video sudah mulai dibuat diam-diam beberapa detik setelah isian/foto berhenti
  // berubah (job.gen = versi isian saat dibuat). Tombol tinggal memakai hasil itu, atau menunggu sisanya.
  const gen = useRef(0), job = useRef<{ gen: number; p: Promise<File>; ac: AbortController } | null>(null);
  const buildVideo = async (views: SlotView[], meta: { jenis: string; site: string; date: string; label: string }, name: string, signal: AbortSignal): Promise<File> => {
    // Kartu digambar 1920x1080 lalu dikecilkan ke ukuran video (720p): kiriman lebih kecil, server tidak perlu mengecilkan.
    const frames = (await tvFrames(views, meta, brand, tplK)).map((c) => {
      const d = document.createElement("canvas"); d.width = 1280; d.height = 720;
      const x = d.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, d.width, d.height);
      return d;
    });
    if (!frames.length) throw new Error("Isi nama atau foto minimal satu menu");
    let blobs: Blob[] = [];
    for (const q of [0.85, 0.75, 0.65, 0.55]) {         // kiriman kecil = unggah cepat di data HP (video dikompres ulang, beda mutu tak terlihat), dan di bawah batas Vercel 4,5 MB
      blobs = await Promise.all(frames.map((c) => blobOf(c, "image/jpeg", q)));
      if (blobs.reduce((a, b) => a + b.size, 0) < 4_000_000) break;
    }
    const fd = new FormData();
    fd.append("sec", "5");
    blobs.forEach((b, i) => fd.append("frames", b, `kartu-${i + 1}.jpg`));
    const r = await fetch("/api/video", { method: "POST", body: fd, signal });
    if (!r.ok) {
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      throw new Error(r.status === 401 ? "Sesi login habis. Muat ulang halaman lalu masuk lagi." : r.status === 413 ? "Kiriman terlalu besar. Coba dengan foto lebih sedikit." : j.error || `Server menjawab ${r.status}`);
    }
    return new File([await r.blob()], name, { type: "video/mp4" });
  };
  const startVideo = () => {
    const g = gen.current;
    if (job.current?.gen !== g) {
      const ac = new AbortController();
      const p = buildVideo(mkViews(), { jenis: s.jn, site: siteName(s), date: posterDate(s.dt), label: label || meal }, `video-menu-${meal.toLowerCase()}-${s.dt}.mp4`, ac.signal);
      p.catch(() => {});                           // hasil latar yang gagal dicoba lagi saat tombol diketuk
      job.current = { gen: g, p, ac };
    }
    return job.current;
  };
  const makeVideo = async () => {
    setVbusy("Membuat video…");
    let j = startVideo();
    try {
      let file: File;
      try { file = await j.p; } catch (e) {
        if (j.gen !== gen.current) throw e;
        job.current = null; j = startVideo(); file = await j.p;   // hasil latar gagal (mis. sinyal putus): coba sekali lagi
      }
      if (j.gen !== gen.current) return;           // isian berubah selama menunggu: video lama tidak ditampilkan
      setVid((v) => { if (v) URL.revokeObjectURL(v.url); return { file, url: URL.createObjectURL(file) }; });
      toast("Video siap. Putar dulu untuk cek, lalu simpan.");
    } catch (e) {
      if (j.gen !== gen.current) return;           // isian berubah selama menunggu (kiriman lama dihentikan): bukan kegagalan
      job.current = null;
      toast("Video gagal: " + (e instanceof Error ? e.message : "coba lagi"));
    } finally {
      setVbusy("");
    }
  };
  // Tombol terpisah (bukan otomatis setelah video jadi) karena menu bagikan iPhone hanya mau dibuka langsung dari ketukan.
  const shareVid = async () => {
    if (!vid) return;
    try {
      if (navigator.canShare && navigator.canShare({ files: [vid.file] })) { await navigator.share({ files: [vid.file] }); return; }
    } catch (e) { if ((e as Error).name === "AbortError") return; }
    saveBlob(vid.file, vid.file.name);
    toast("Video disimpan");
  };

  const files = async (which: "poster" | "kolase") => {
    const c = which === "poster" ? poster.current : kolase.current;
    if (!c) return null;
    // JPEG, bukan PNG: poster berfoto sebagai PNG bisa beberapa MB dan sering gagal terkirim saat WhatsApp mengunggahnya ke beberapa grup.
    const b = ready.current[which] ?? (await blobOf(c, "image/jpeg", 0.9));
    const f = new File([b], `menu-${meal.toLowerCase()}${which === "kolase" ? "-kode-warna" : ""}.jpg`, { type: "image/jpeg" });
    if (which === "kolase" && dinner && ns === "") void setLapImage("warna", f);   // Site BCP: kode warna Dinner ikut masuk ke Laporan
    return f;
  };
  const download = async (which: "poster" | "kolase") => {
    const f = await files(which);
    if (f) { saveBlob(f, f.name.replace(".jpg", `-${s.dt}.jpg`)); toast("Gambar disimpan"); }
  };
  const send = async (which: "poster" | "kolase") => {
    const f = await files(which);
    if (f) await shareFiles([f], which === "poster" ? kaloriReport(s) : warnaMessage(s), toast);
  };
  const saveKkal = (x: Slot) => {
    const f = foods.find((y) => y.key === norm(x.n)), v = num(x.kkal);
    if (f && v != null && v !== f.kkal) patchFood(f.key, { kkal: v, status: "sudah dicek" });
    else if (!f && v != null && x.n.trim().length >= 2) addManual(x.n.trim(), v);
  };

  return (
    <section>
      <h2>Poster menu {meal} ({slots.length} menu)</h2>
      <div className="g1">
        {Array.from({ length: EXTRA_MAX }, (_, i) => i + 1).map((k) => (
          <label key={k} className="chk"><input type="checkbox" checked={hasX(k)} onChange={(e) => toggleX(k, e.target.checked)} /> Menu extra {k} (poster memanjang ke bawah)</label>
        ))}
      </div>
      <SortableList items={slots} onChange={(n) => set(() => n)} className="slots">
        {(x, i, handle) => {
          const ph = photos.map[pk(x.id)];
          return (
            <div className="sl">
              <h3>{handle}<span>Menu {i + 1}{i >= SLOT_COUNT[meal] ? " · extra" : ""}</span></h3>
              <NameInput
                value={x.n}
                onChange={(v) => (x.sid ? sync.name("slots", x.sid, v) : upd(x.id, { n: v }))}
                onFood={(f) => (x.sid ? sync.food(x.sid, f) : upd(x.id, { n: f.nama, kkal: f.kkal != null ? String(f.kkal).replace(".", ",") : "", ...(dinner ? { desc: f.deskripsi || "" } : {}) }))}
              />
              <input style={{ marginTop: 6 }} inputMode="decimal" placeholder="kkal per 100 g" value={x.kkal} onChange={(e) => (x.sid ? sync.kkal(x.sid, e.target.value) : upd(x.id, { kkal: e.target.value }))} onBlur={() => saveKkal(x)} />
              {dinner && <input style={{ marginTop: 6 }} maxLength={120} placeholder="Deskripsi singkat" value={x.desc} onChange={(e) => upd(x.id, { desc: e.target.value })} />}
              <div className="pf">
                {ph && <img data-zoom className="pth" src={ph.url} alt={`Foto menu ${i + 1}`} />}
                <label className="fbtn">{ph ? "Ganti foto" : "Pilih foto"}
                  <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pickPhoto(x, f); }} />
                </label>
                {ph && <button type="button" className="x" aria-label={`Hapus foto menu ${i + 1}`} onClick={() => dropPhoto(x, false)}>✕</button>}
              </div>
              {ph?.auto && (
                <div className="note">Dari simpanan foto menu ini. <button type="button" className="lnkb" onClick={() => dropPhoto(x, true)}>Hapus dari simpanan</button></div>
              )}
            </div>
          );
        }}
      </SortableList>
      <div className="note">
        {dinner
          ? "Urutan: Menu 1-3 baris atas (kiri ke kanan), 4-6 baris bawah, extra: 7 ujung kiri dan 8 ujung kanan di baris paling bawah, tengahnya tulisan Selamat menikmati. Deskripsi hanya tampil di poster biasa."
          : "Urutan: Menu 1 = lingkaran paling atas (kanan), 2 = kiri, 3 = kanan bawah, 4 = kiri bawah, extra: 5 = kanan, 6 = kiri di bagian tambahan di bawah."}{" "}
        Nama, kalori, dan deskripsi terisi dari Sheet; urutan form = posisi di poster. Geser ⠿ untuk memindah urutan. Menu tanpa kalori tetap muncul di kolase, tanpa kartu kode warna.
        {" "}Foto yang kamu pasang disimpan per nama menu dan muncul lagi otomatis saat menu yang sama dipakai di lain hari.
      </div>
      {brand && <div className="note">Poster, kolase, dan video memakai tulisan <b>Site {brand.site}</b>{brand.logo ? " dan logo site ini" : " tanpa logo DH (unggah logo di Info umum kalau ada)"}.</div>}
      <h3 className="ph">Poster biasa</h3>
      {picker(meal, tpl, "poster")}
      {(tpl > 0 || tplK > 0) && (
        <label className="hint" style={{ display: "block", margin: "8px 0" }}>Tulisan di bawah MENU (poster tema dan sampul video tema). Kosongkan untuk memakai "{meal.toUpperCase()}"; besok kembali otomatis.
          <input maxLength={30} placeholder={meal.toUpperCase()} value={label} onChange={(e) => up({ pl: { ...s.pl, [meal]: e.target.value } })} />
        </label>
      )}
      <canvas ref={poster} className="cvs narrow" />
      <h3 className="ph">Poster kode warna (kolase)</h3>
      {hasKolase && picker(meal + "-kolase", tplK, "poster kode warna")}
      <canvas ref={kolase} className="cvs" hidden={!hasKolase} />
      {!hasKolase && <p className="hint">Isi nama atau foto minimal satu menu untuk melihat kolase.</p>}
      <div className="acts">
        <button type="button" onClick={() => download("poster")}>Unduh poster biasa</button>
        <button type="button" disabled={!hasKolase} onClick={() => download("kolase")}>Unduh poster kode warna</button>
        {dinner && ns === "" && <button type="button" disabled={!hasKolase} onClick={async () => { if (await files("kolase")) toast("Kode Warna Dinner disimpan ke Laporan"); }}>Simpan ke Laporan (Kode Warna Dinner)</button>}
        <button type="button" className="p" onClick={() => guard(() => send("poster"))}>Kirim poster biasa + laporan kalori ke WhatsApp</button>
        <button type="button" className="p" disabled={!hasKolase} onClick={() => guard(() => send("kolase"))}>Kirim poster kode warna + pesan kode warna ke WhatsApp</button>
      </div>
      <h3 className="ph">Video untuk TV (MP4)</h3>
      <p className="hint">Urutan: sampul (jenis menu, site, dan logo site dari Info umum), kartu kode warna tiap menu, lalu penutup “Selamat Menikmati”. 5 detik per gambar, ukuran 1280×720 (HD). Video sudah disiapkan otomatis beberapa detik setelah isian selesai, jadi tombol biasanya langsung memberi hasil.</p>
      <div className="acts">
        <button type="button" className="p" disabled={!hasKolase || !!vbusy} onClick={makeVideo}>{vbusy || (vid ? "Buat ulang video" : "Buat video TV (MP4)")}</button>
      </div>
      {vid && (
        <>
          <video className="cvs" src={vid.url} controls playsInline muted loop />
          <div className="acts">
            <button type="button" onClick={() => { saveBlob(vid.file, vid.file.name); toast("Video disimpan"); }}>Unduh video</button>
            <button type="button" className="p" onClick={shareVid}>Simpan ke Galeri / bagikan</button>
          </div>
        </>
      )}
    </section>
  );
}
