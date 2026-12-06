"use client";
// Tutorial singkat untuk pengguna baru: sorot satu tombol/bagian, jelaskan fungsinya. Langkah yang bagiannya
// tidak ada di layar saat ini (mis. sedang di halaman Harian) dilewati.
import { useEffect, useRef, useState } from "react";

export const TOUR_KEY = "tfm2_tour";

type Step = { sel?: string; title: string; text: string };
const STEPS: Step[] = [
  { title: "Selamat datang di Tesfood", text: "Aplikasi untuk Test Food, Menu & Kalori, poster, dan laporan harian. Tutorial singkat ini menjelaskan fungsi tombol-tombol utamanya." },
  { sel: "nav.tabs", title: "Kelompok halaman", text: "Menu: Test Food, Menu & Kalori, Gramasi, Riwayat. Harian: Briefing, Hadir, Dokumentasi, Hygiene, Packmeal, Terima, Scan. Laporan: Safety Daily Report (khusus Site BCP)." },
  { sel: ".subnav", title: "Halaman di dalam kelompok", text: "Test Food: nilai rasa menu lalu kirim ke WhatsApp. Menu & Kalori: kalori, poster, kolase kode warna, video TV. Gramasi: foto dan gramasi packmeal Lunch/Supper. Riwayat: koreksi data makanan dan foto." },
  { sel: ".statbar .chip.site", title: "Site aktif", text: "Semua isian disimpan per site. Ganti site di bagian Info umum." },
  { sel: ".statbar .chip.sync", title: "Status sinkron", text: "Menunjukkan isian sudah tersimpan ke server. Isian yang sama muncul di HP dan laptop pada site yang sama." },
  { sel: "[data-tour=sinkron]", title: "Sinkron nyala/mati", text: "Matikan kalau isian hanya mau disimpan di perangkat ini. Ketuk lagi untuk menyalakan." },
  { sel: "[data-tour=reset]", title: "Mulai baru", text: "Mengosongkan semua isian hari ini untuk site ini dan kembali ke pola menu. Selalu ada konfirmasi sebelum dihapus." },
  { sel: ".fold", title: "Info umum", text: "Atur waktu makan, tanggal, jenis menu (Reguler, Live Cooking, Tematik), dan site. Ketuk judulnya untuk membuka atau menutup." },
  { sel: ".helpb", title: "Tombol ?", text: "Membuka Cara pakai kapan saja. Di sana ada tombol untuk mengulang tutorial ini." },
];

export default function Tour({ onClose }: { onClose: () => void }) {
  const [steps] = useState(() => STEPS.filter((x) => !x.sel || document.querySelector(x.sel)));
  const [i, setI] = useState(0);
  const [r, setR] = useState<DOMRect | null>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const st = steps[i], last = i === steps.length - 1;

  useEffect(() => {
    const el = st.sel ? document.querySelector(st.sel) : null;
    if (!el) { setR(null); return; }
    el.scrollIntoView({ block: "center" });
    const measure = () => setR(el.getBoundingClientRect());
    measure();
    const t = setTimeout(measure, 80);
    window.addEventListener("resize", measure); window.addEventListener("scroll", measure, true);
    return () => { clearTimeout(t); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [st]);

  useEffect(() => { nextBtn.current?.focus(); }, [i]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const below = r ? r.top + r.height / 2 < window.innerHeight / 2 : true;
  const pos: React.CSSProperties = !r ? { top: "50%", left: "50%", transform: "translate(-50%,-50%)" }
    : { left: Math.max(12, Math.min(r.left, window.innerWidth - 332)), ...(below ? { top: r.bottom + 14 } : { bottom: window.innerHeight - r.top + 14 }) };

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Tutorial penggunaan">
      {r ? <div className="tour-hole" style={{ left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12 }} /> : <div className="tour-dim" />}
      <div className="tour-card" style={pos}>
        <div className="tour-n">{i + 1} / {steps.length}</div>
        <h3>{st.title}</h3>
        <p>{st.text}</p>
        <div className="tour-acts">
          <button type="button" onClick={onClose}>{last ? "Tutup" : "Lewati"}</button>
          <span className="grow" />
          {i > 0 && <button type="button" onClick={() => setI(i - 1)}>Kembali</button>}
          <button type="button" className="p" ref={nextBtn} onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "Selesai" : "Lanjut"}</button>
        </div>
      </div>
    </div>
  );
}
