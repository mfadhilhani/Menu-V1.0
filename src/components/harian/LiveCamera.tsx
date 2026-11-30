"use client";
import { useEffect, useRef, useState } from "react";
import { detect, Pt, quadArea, smooth, stable } from "@/lib/scan";

const HOLD_MS = 1000;      // bingkai harus diam selama ini sebelum foto otomatis diambil
const LOOP_MS = 120;       // jeda antar deteksi (deteksi sendiri memakan waktu)
const MIN_AREA = 0.2;      // dokumen minimal 20% luas gambar

// Kamera di dalam halaman: bingkai oranye mengikuti tepi kertas, foto diambil otomatis saat bingkai stabil
// atau manual lewat tombol. Hasilnya diserahkan ke editor sudut (ScanTab) untuk koreksi presisi.
export default function LiveCamera({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: () => void }) {
  const vid = useRef<HTMLVideoElement>(null), ov = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<{ t: string; k: "" | "ok" | "warn" }>({ t: "Membuka kamera…", k: "" });
  const [auto, setAuto] = useState(true);
  const [ready, setReady] = useState(false);
  const autoRef = useRef(auto), doneRef = useRef(false), shootRef = useRef<() => void>(() => {});
  autoRef.current = auto;

  useEffect(() => {
    let stream: MediaStream | null = null, dead = false, timer: ReturnType<typeof setTimeout> | undefined;
    const small = document.createElement("canvas"), sx = small.getContext("2d", { willReadFrequently: true })!;
    let shown: Pt[] | null = null, last: Pt[] | null = null, since = 0;   // bingkai tampil, deteksi sebelumnya, awal diam

    const stop = () => { dead = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
    const shoot = () => {
      const v = vid.current; if (!v || !v.videoWidth || doneRef.current) return;
      doneRef.current = true;
      const k = Math.min(1, 2400 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas");
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      setStatus({ t: "Mengambil foto…", k: "ok" });
      c.toBlob((b) => {
        stop();
        if (b) onCapture(new File([b], `kamera-${Date.now()}.jpg`, { type: "image/jpeg" }));
        else onClose();
      }, "image/jpeg", 0.92);
    };
    shootRef.current = shoot;

    function paint() {
      const c = ov.current, v = vid.current; if (!c || !v) return;
      const cw = c.clientWidth, ch = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(cw * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const x = c.getContext("2d")!; x.clearRect(0, 0, c.width, c.height);
      if (!shown) return;
      const sc = (cw / small.width) * dpr, held = since ? Math.min(1, (performance.now() - since) / HOLD_MS) : 0;
      x.beginPath(); shown.forEach(([px, py], i) => (i ? x.lineTo(px * sc, py * sc) : x.moveTo(px * sc, py * sc))); x.closePath();
      x.fillStyle = held > 0.05 ? "rgba(21,128,61,.18)" : "rgba(245,138,31,.14)"; x.fill();
      x.lineWidth = 4 * dpr; x.strokeStyle = held > 0.05 ? "#22c55e" : "#f58a1f"; x.stroke();
      shown.forEach(([px, py]) => { x.beginPath(); x.arc(px * sc, py * sc, 7 * dpr, 0, 7); x.fillStyle = x.strokeStyle; x.fill(); });
    }

    async function loop() {
      if (dead) return;
      const v = vid.current;
      if (v && v.videoWidth && !doneRef.current) {
        const m = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)), w = Math.round(v.videoWidth * m), h = Math.round(v.videoHeight * m);
        if (small.width !== w) { small.width = w; small.height = h; }
        sx.drawImage(v, 0, 0, w, h);
        let q: Pt[] | null = null;
        try {
          const d = sx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
          for (let i = 0; i < g.length; i++) g[i] = (77 * d[i * 4] + 150 * d[i * 4 + 1] + 29 * d[i * 4 + 2]) >> 8;
          const r = detect(g, w, h);
          q = r && quadArea(r.q) >= MIN_AREA * w * h ? r.q : null;
        } catch { q = null; }
        if (q) {
          shown = smooth(shown, q, 0.55);
          const diam = stable(last, q, Math.max(w, h) * 0.025);
          if (!diam) since = performance.now();
          last = q;
          const held = performance.now() - since;
          if (autoRef.current && diam && held >= HOLD_MS) { paint(); shoot(); return; }
          setStatus(autoRef.current ? (diam ? { t: "Dokumen terdeteksi. Tahan sebentar…", k: "ok" } : { t: "Dokumen terdeteksi. Tahan HP agar diam.", k: "ok" }) : { t: "Dokumen terdeteksi. Ketuk tombol untuk memotret.", k: "ok" });
        } else {
          shown = null; last = null; since = 0;
          setStatus({ t: "Arahkan ke dokumen di atas alas yang kontras (meja gelap untuk kertas putih).", k: "warn" });
        }
        paint();
      }
      timer = setTimeout(loop, LOOP_MS);
    }

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setStatus({ t: "Kamera tidak didukung di browser ini. Pakai tombol Ambil foto.", k: "warn" }); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (dead) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = vid.current!; v.srcObject = stream; v.muted = true; await v.play();
        if (box.current && v.videoWidth) box.current.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`;
        setReady(true); setStatus({ t: "Arahkan ke dokumen.", k: "" });
        loop();
      } catch (e) {
        const n = (e as Error).name;
        setStatus({ t: n === "NotAllowedError" ? "Izin kamera ditolak. Izinkan kamera di pengaturan browser, atau pakai tombol Ambil foto." : "Kamera tidak bisa dibuka. Pakai tombol Ambil foto.", k: "warn" });
      }
    })();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { stop(); onClose(); } };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { stop(); document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="hv-live" role="dialog" aria-modal="true" aria-label="Kamera scan dokumen">
      <div className="hv-live-top">
        <button type="button" className="hv-live-x" aria-label="Tutup kamera" onClick={onClose}>✕</button>
        <div className={"hv-live-st" + (status.k ? " " + status.k : "")} role="status">{status.t}</div>
      </div>
      <div className="hv-live-stage">
        <div className="hv-live-box" ref={box}>
          <video ref={vid} playsInline muted autoPlay />
          <canvas ref={ov} aria-hidden="true" />
        </div>
      </div>
      <div className="hv-live-bar">
        <label className="chk"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> Foto otomatis</label>
        <button type="button" className="hv-shutter" disabled={!ready} aria-label="Ambil foto sekarang" onClick={() => shootRef.current()} />
        <span className="hv-live-sp" />
      </div>
    </div>
  );
}
