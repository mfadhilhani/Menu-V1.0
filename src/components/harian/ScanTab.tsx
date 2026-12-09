"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { setScan } from "@/lib/harianPhotos";
import { photoId, shiftAt } from "@/lib/harian";
import { aspect, detect, enh, isConvex, Pt, ScanMode, warp } from "@/lib/scan";
import { saveBlob, sendImage } from "@/lib/share";
import LiveCamera from "./LiveCamera";

type Target = "hadir" | "hyg" | "none";
const TG: Record<string, string> = { hadir: "Daftar Hadir", hyg: "Inspection Personal Hygiene" };
const MODES: [ScanMode, string][] = [["doc", "Dokumen"], ["warna", "Warna bersih"], ["bw", "Hitam putih"], ["asli", "Asli"]];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function ScanTab({ toast, openForm }: { toast: (m: string) => void; openForm: (id: "hadir" | "hyg") => void }) {
  const cv = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null), edRef = useRef<HTMLElement>(null), outRef = useRef<HTMLElement>(null);
  const src = useRef<HTMLCanvasElement | null>(null);   // foto sumber (maks 2400 px)
  const pts = useRef<Pt[]>([]), drag = useRef(-1), ds = useRef(1), gen = useRef(0), busyRef = useRef(false);
  const [has, setHas] = useState(false);
  const [st, setSt] = useState<{ t: string; k: "" | "ok" | "warn"; spin?: boolean }>({ t: "" , k: "" });
  const [mode, setMode] = useState<ScanMode>("doc");
  const [target, setTarget] = useState<Target>("hadir");
  const [autoProc, setAutoProc] = useState(true);
  const [autoFill, setAutoFill] = useState(true);
  const [busy, setBusy] = useState(false);
  const [camOpen, setCamOpen] = useState(false);               // kamera live (auto crop) terbuka
  const [res, setRes] = useState<{ blob: Blob; url: string } | null>(null);
  const [msg, setMsg] = useState("");
  const live = useRef({ mode, target, autoFill });
  live.current = { mode, target, autoFill };

  const kpx = () => { const c = cv.current; return c ? c.width / (c.getBoundingClientRect().width || c.width) : 1; };
  const draw = useCallback(() => {
    const c = cv.current, S = src.current; if (!c || !S || !S.width) return;
    const cx = c.getContext("2d")!;
    const w = wrap.current?.clientWidth || 320, cw = Math.max(160, Math.min(w, Math.round(innerHeight * 0.66 * S.width / S.height))), dpr = Math.min(devicePixelRatio || 1, 2);
    const d = (ds.current = Math.min(1, (cw * dpr) / S.width));
    c.width = Math.round(S.width * d); c.height = Math.round(S.height * d); c.style.width = cw + "px";
    cx.drawImage(S, 0, 0, c.width, c.height);
    const k = kpx(), P = pts.current.map(([x, y]) => [x * d, y * d] as Pt);
    cx.save(); cx.beginPath(); cx.rect(0, 0, c.width, c.height); P.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.closePath(); cx.fillStyle = "rgba(0,0,0,.45)"; cx.fill("evenodd"); cx.restore();
    cx.beginPath(); P.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.closePath(); cx.lineWidth = 2.5 * k; cx.strokeStyle = "#f58a1f"; cx.stroke();
    P.forEach(([x, y], i) => { cx.beginPath(); cx.arc(x, y, (i === drag.current ? 15 : 12) * k, 0, 7); cx.fillStyle = "#f58a1f"; cx.fill(); cx.lineWidth = 2 * k; cx.strokeStyle = "#fff"; cx.stroke(); });
    if (drag.current >= 0) { // kaca pembesar supaya jari tidak menutupi sudut
      const [px, py] = pts.current[drag.current], R = 60 * k, left = P[drag.current][0] > c.width / 2, lx = left ? R + 8 * k : c.width - R - 8 * k, ly = R + 8 * k, z = 2.5, sz = (2 * R) / (d * z);
      cx.save(); cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.clip(); cx.fillStyle = "#000"; cx.fillRect(lx - R, ly - R, 2 * R, 2 * R);
      cx.drawImage(S, px - sz / 2, py - sz / 2, sz, sz, lx - R, ly - R, 2 * R, 2 * R); cx.restore();
      cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.lineWidth = 3 * k; cx.strokeStyle = "#fff"; cx.stroke();
      cx.beginPath(); cx.moveTo(lx - 10 * k, ly); cx.lineTo(lx + 10 * k, ly); cx.moveTo(lx, ly - 10 * k); cx.lineTo(lx, ly + 10 * k); cx.lineWidth = 1.5 * k; cx.strokeStyle = "#f58a1f"; cx.stroke();
    }
  }, []);

  const fullQ = (): Pt[] => { const S = src.current!, w = S.width, h = S.height, i = 0.03; return [[w * i, h * i], [w * (1 - i), h * i], [w * (1 - i), h * (1 - i)], [w * i, h * (1 - i)]]; };
  const detectNow = (): Pt[] | null => {
    const S = src.current!, m = Math.min(1, 480 / Math.max(S.width, S.height)), dw = Math.round(S.width * m), dh = Math.round(S.height * m), c = document.createElement("canvas");
    c.width = dw; c.height = dh; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(S, 0, 0, dw, dh);
    const d = x.getImageData(0, 0, dw, dh).data, g = new Uint8Array(dw * dh);
    for (let i = 0; i < g.length; i++) g[i] = (77 * d[i * 4] + 150 * d[i * 4 + 1] + 29 * d[i * 4 + 2]) >> 8;
    const r = detect(g, dw, dh); if (!r) return null;
    const q = r.q.map(([a, b]): Pt => [(a * S.width) / dw, (b * S.height) / dh]), cx = q.reduce((a, p) => a + p[0], 0) / 4, cy = q.reduce((a, p) => a + p[1], 0) / 4;
    return q.map(([a, b]): Pt => [a + (cx - a) * 0.008, b + (cy - b) * 0.008]); // tarik sedikit ke dalam agar pinggir meja tak ikut
  };
  const autoDetect = useCallback(async () => {
    const my = ++gen.current; setSt({ t: "Mendeteksi tepi dokumen…", k: "", spin: true }); await wait(30);
    let q: Pt[] | null = null; try { q = detectNow(); } catch { q = null; }
    if (my !== gen.current) return false;
    if (q) { pts.current = q; setSt({ t: "Tepi dokumen terdeteksi otomatis. Geser titik oranye jika kurang pas.", k: "ok" }); }
    else { pts.current = fullQ(); setSt({ t: "Tepi belum terdeteksi. Geser 4 titik oranye ke sudut kertas (foto di atas alas yang kontras lebih mudah).", k: "warn" }); }
    draw(); return !!q;
  }, [draw]);

  const clearResult = useCallback(() => { setRes((r) => { if (r) URL.revokeObjectURL(r.url); return null; }); setMsg(""); }, []);
  useEffect(() => () => { setRes((r) => { if (r) URL.revokeObjectURL(r.url); return r; }); }, []);

  const process = useCallback(async (m?: ScanMode) => {
    const S = src.current; if (!S || busyRef.current) return;
    if (!isConvex(pts.current)) { toast("Titik sudut tidak valid. Susun ulang sudutnya."); return; }
    busyRef.current = true; setBusy(true); await wait(40);
    try {
      const P = pts.current, d = (a: Pt, c: Pt) => Math.hypot(a[0] - c[0], a[1] - c[1]);
      const r = aspect(P, S.width / 2, S.height / 2), H0 = Math.max(d(P[0], P[3]), d(P[1], P[2])), W0 = H0 * r, k = Math.min(1, 1600 / Math.max(W0, H0));
      const W = Math.max(40, Math.round(W0 * k)), H = Math.max(40, Math.round(H0 * k));
      const od = warp(S.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, S.width, S.height), P, W, H);
      enh(od, m ?? live.current.mode);
      const oc = document.createElement("canvas"); oc.width = W; oc.height = H;
      oc.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(od.data), W, H), 0, 0);
      const blob = await new Promise<Blob | null>((ok) => oc.toBlob(ok, "image/jpeg", 0.92));
      if (!blob) throw new Error("gambar kosong");
      setRes((old) => { if (old) URL.revokeObjectURL(old.url); return { blob, url: URL.createObjectURL(blob) }; });
      const { target: tg, autoFill: af } = live.current; let text = "Hasil scan siap.";
      if (af && tg !== "none") { setScan(photoId(tg, shiftAt(new Date().getHours())), new File([blob], `scan-${Date.now()}.jpg`, { type: "image/jpeg" })); text = `✓ Foto 1 pada form ${TG[tg]} sudah terisi otomatis.`; }
      setMsg(text);
      setTimeout(() => outRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    } catch (e) { toast("Scan gagal: " + (e instanceof Error ? e.message : "coba foto lain")); }
    busyRef.current = false; setBusy(false);
  }, [toast]);

  const load = async (f?: File) => {
    if (!f) return;
    try {
      const b = await createImageBitmap(f), m = Math.min(1, 2400 / Math.max(b.width, b.height));
      const S = src.current ?? (src.current = document.createElement("canvas"));
      S.width = Math.round(b.width * m); S.height = Math.round(b.height * m);
      S.getContext("2d", { willReadFrequently: true })!.drawImage(b, 0, 0, S.width, S.height); b.close();
    } catch { toast("Foto tidak bisa dibuka"); return; }
    clearResult(); setHas(true);
    await wait(30); edRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    const ok = await autoDetect();
    if (ok && autoProc) process();
  };

  // ---- geser sudut ----
  const pos = (e: React.PointerEvent): Pt => { const c = cv.current!, r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width * c.width) / ds.current, ((e.clientY - r.top) / r.height * c.height) / ds.current]; };
  const movePt = (e: React.PointerEvent) => { const S = src.current!, [x, y] = pos(e); pts.current[drag.current] = [Math.max(0, Math.min(S.width, x)), Math.max(0, Math.min(S.height, y))]; draw(); };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const [x, y] = pos(e); let best = -1, bd = 1e9;
    pts.current.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y) * ds.current; if (d < bd) { bd = d; best = i; } });
    if (bd < 56 * kpx()) { drag.current = best; e.currentTarget.setPointerCapture(e.pointerId); movePt(e); }
  };
  const up = () => { if (drag.current < 0) return; drag.current = -1; draw(); setSt({ t: "Sudut diatur manual. Ketuk “Proses scan”.", k: "" }); };
  useEffect(() => { const f = () => { if (has) draw(); }; addEventListener("resize", f); return () => removeEventListener("resize", f); }, [has, draw]);
  useEffect(() => { if (has) draw(); }, [has, draw]);

  const rotate = () => {
    const S = src.current; if (!S) return;
    const t = document.createElement("canvas"); t.width = S.height; t.height = S.width; const c = t.getContext("2d")!;
    c.translate(t.width, 0); c.rotate(Math.PI / 2); c.drawImage(S, 0, 0);
    S.width = t.width; S.height = t.height; S.getContext("2d", { willReadFrequently: true })!.drawImage(t, 0, 0);
    clearResult(); autoDetect();
  };
  const pickMode = (m: ScanMode) => { setMode(m); if (res) process(m); };
  const name = () => `scan-${target}-${Date.now()}.jpg`;

  return (
    <>
      {camOpen && <LiveCamera onClose={() => setCamOpen(false)} onCapture={(f) => { setCamOpen(false); load(f); }} />}
      <section aria-labelledby="hv-sc">
        <h2 id="hv-sc">Scan Dokumen</h2>
        <p className="hint" style={{ marginTop: 0 }}>Foto kertas dari atas. Tepinya terdeteksi otomatis lalu diluruskan seperti CamScanner.</p>
        <label htmlFor="sc-tg">Hasil scan untuk</label>
        <select id="sc-tg" value={target} onChange={(e) => setTarget(e.target.value as Target)}>
          <option value="hadir">Daftar Hadir Safety Briefing</option>
          <option value="hyg">Daily Inspection Personal Hygiene Sanitasi</option>
          <option value="none">Hanya scan (tanpa form)</option>
        </select>
        <div className="acts">
          <button type="button" className="hv-wa" onClick={() => setCamOpen(true)}>📹 Kamera live (auto crop)</button>
        </div>
        <div className="acts">
          <label className="hv-btn ghost">📷 Ambil foto<input className="hv-vh" type="file" accept="image/*" capture="environment" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <label className="hv-btn ghost">🖼 Dari galeri<input className="hv-vh" type="file" accept="image/*" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
      </section>

      <section ref={edRef} hidden={!has} aria-label="Atur sudut dokumen">
        <div className={"hv-stat" + (st.k ? " " + st.k : "")} role="status">{st.spin && <span className="hv-spin" />} {st.t}</div>
        <div className="hv-cvw" ref={wrap}>
          <canvas ref={cv} className="hv-cv" aria-label="Atur sudut dokumen dengan menggeser titik oranye" onPointerDown={down} onPointerMove={(e) => { if (drag.current >= 0) movePt(e); }} onPointerUp={up} onPointerCancel={up} />
        </div>
        <div className="acts">
          <button type="button" onClick={() => autoDetect()}>✨ Deteksi ulang</button>
          <button type="button" onClick={() => { if (src.current) { pts.current = fullQ(); setSt({ t: "Seluruh foto dipilih. Geser titik jika perlu.", k: "" }); draw(); } }}>⛶ Seluruh foto</button>
          <button type="button" onClick={rotate}>⟳ Putar 90°</button>
        </div>
        <label style={{ marginTop: 12 }}>Tampilan hasil</label>
        <div className="hv-seg" role="tablist" aria-label="Tampilan hasil">
          {MODES.map(([m, l]) => <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} onClick={() => pickMode(m)}>{l}</button>)}
        </div>
        <label className="chk"><input type="checkbox" checked={autoProc} onChange={(e) => setAutoProc(e.target.checked)} /> Proses otomatis setelah foto dipilih</label>
        <label className="chk"><input type="checkbox" checked={autoFill} onChange={(e) => setAutoFill(e.target.checked)} /> Isi otomatis Foto 1 pada form tujuan</label>
        <div className="acts"><button type="button" className="p" disabled={busy} onClick={() => process()}>{busy ? <><span className="hv-spin" /> Memproses…</> : "Proses scan"}</button></div>
      </section>

      <section ref={outRef} hidden={!res} aria-label="Hasil scan">
        <h2>Hasil scan</h2>
        {res && (
          // eslint-disable-next-line @next/next/no-img-element
          <img data-zoom className="hv-pv" src={res.url} alt="Hasil scan" />
        )}
        <p className="hint">{msg}</p>
        <div className="acts">
          <button type="button" className="hv-wa" onClick={async () => { if (res) await sendImage(res.blob, name(), target === "none" ? "" : `Scan ${TG[target]}`, toast); }}>Kirim ke WhatsApp</button>
          <button type="button" onClick={() => res && saveBlob(res.blob, name())}>Unduh</button>
          {target !== "none" && <button type="button" onClick={() => openForm(target)}>Buka form tujuan</button>}
        </div>
      </section>
    </>
  );
}
