"use client";
import { useEffect, useRef, useState } from "react";
import { blobOf, Brand, drawKolase, posterDate, TEMPLATE_NAMES } from "@/lib/canvas";
import { slotKey } from "@/lib/days";
import { setLapImage } from "@/lib/laporanStore";
import { useSlotPhotos } from "@/lib/photos";
import { cur, State, warnaMessage } from "@/lib/report";
import { shareFiles } from "@/lib/share";
import { num, toTitle } from "@/lib/text";
import { useSendGuard } from "./SendGuard";

// Tombol "Kirim poster kode warna" di Test Food: poster yang sama dengan di Menu & Kalori (desain pilihan di sana),
// disusun lebih dulu di latar supaya menu bagikan HP bisa dibuka langsung dari ketukan.
export default function KodeWarnaButton({ s, ns, brand, toast }: { s: State; ns: string; brand: Brand | null; toast: (m: string) => void }) {
  const guard = useSendGuard();
  const slots = cur(s).slots, meal = s.meal;
  const photos = useSlotPhotos(slots.map((x) => slotKey(ns, s.dt, x.id)));
  const tpl = Math.min(TEMPLATE_NAMES.length - 1, Math.max(0, Math.round(s.pt?.[meal + "-kolase"] ?? 0)));
  const ready = useRef<Blob | null>(null);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    ready.current = null; setOk(false);
    let dead = false;
    const t = setTimeout(async () => {
      const views = slots.map((x) => ({ name: toTitle(x.n), desc: x.desc, kkal: num(x.kkal), img: photos.map[slotKey(ns, s.dt, x.id)]?.bmp ?? null }));
      const cv = document.createElement("canvas");
      try {
        if (!(await drawKolase(cv, views, brand, tpl, posterDate(s.dt))) || dead) return;
        const b = await blobOf(cv, "image/jpeg", 0.9);
        if (!dead) { ready.current = b; setOk(true); }
      } catch (e) { console.error("[kode warna]", e); }
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [slots, photos.map, brand, tpl, ns, s.dt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!slots.length) return null;   // Lunch dan Supper tidak punya poster
  const send = async () => {
    const b = ready.current;
    if (!b) { toast("Poster kode warna masih disiapkan. Tunggu sebentar lalu ketuk lagi."); return; }
    const f = new File([b], `menu-${meal.toLowerCase()}-kode-warna.jpg`, { type: "image/jpeg" });
    if (meal === "Dinner" && ns === "") void setLapImage("warna", f);   // sama seperti di Menu & Kalori: masuk ke Laporan
    await shareFiles([f], warnaMessage(s), toast);
  };
  return (
    <button type="button" className="p" disabled={!ok} onClick={() => guard(send)}>
      {ok ? "Kirim poster kode warna ke WhatsApp" : "Isi menu poster dulu untuk kode warna"}
    </button>
  );
}
