"use client";
// Penyaji slide Laporan Harian: canvas (pratinjau dan PDF) dan PPTX. Keduanya membaca deskripsi slide yang sama (lib/laporan).
import type { Box, Dims, Slide } from "./laporan";
import { SLIDE_H, SLIDE_W } from "./laporan";
import { makePdf } from "./pdf";

type Bmp = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
export type Prepared = { bmps: Record<string, Bmp>; dims: Dims; urls: Record<string, string> };

const bgCache = new Map<string, Promise<ImageBitmap>>();
export const loadBg = (name: string) => {
  let p = bgCache.get(name);
  if (!p) { p = fetch(`/assets/laporan/${name}`).then((r) => { if (!r.ok) throw new Error(`Latar ${name} tidak ditemukan`); return r.blob(); }).then((b) => createImageBitmap(b)); bgCache.set(name, p); }
  return p;
};
export const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result)); f.onerror = () => rej(f.error); f.readAsDataURL(b); });

// Semua gambar dinormalkan jadi JPEG (maks. 1800 px, latar putih) supaya PPTX dan PDF tidak membengkak.
export async function prepare(blobs: Record<string, Blob | undefined>): Promise<Prepared> {
  const out: Prepared = { bmps: {}, dims: {}, urls: {} };
  for (const [key, blob] of Object.entries(blobs)) {
    if (!blob) continue;
    try {
      const b = await createImageBitmap(blob), k = Math.min(1, 1800 / Math.max(b.width, b.height));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k));
      const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); b.close();
      out.bmps[key] = c; out.dims[key] = { w: c.width, h: c.height }; out.urls[key] = c.toDataURL("image/jpeg", 0.88);
    } catch { /* gambar rusak dilewati */ }
  }
  return out;
}

const FONT = { Arial: 'Arial, Helvetica, "Liberation Sans", sans-serif', Calibri: 'Calibri, Carlito, "Segoe UI", Arial, sans-serif' };
function wrap(x: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + " " + w : w;
      if (line && x.measureText(t).width > maxW) { lines.push(line); line = w; } else line = t;
    }
    lines.push(line);
  }
  return lines;
}
function drawBox(x: CanvasRenderingContext2D, b: Box, k: number) {
  if (b.fill) { x.fillStyle = "#" + b.fill; x.fillRect(b.x * k, b.y * k, b.w * k, b.h * k); }
  if (b.line) { x.strokeStyle = "#000"; x.lineWidth = Math.max(1, k); x.strokeRect(b.x * k, b.y * k, b.w * k, b.h * k); }
  if (!b.text) return;
  const size = (b.size ?? 14) * k, pad = (b.pad ?? 7) * k, lh = size * 1.2;
  x.font = `${b.bold ? "bold " : ""}${size}px ${FONT[b.font ?? "Arial"]}`;
  x.fillStyle = "#" + (b.color ?? "000000"); x.textBaseline = "middle";
  const lines = wrap(x, b.text, b.w * k - 2 * pad), total = lines.length * lh;
  const top = b.valign === "t" ? b.y * k + pad : b.valign === "b" ? (b.y + b.h) * k - total - pad : b.y * k + (b.h * k - total) / 2;
  x.textAlign = b.align === "c" ? "center" : b.align === "r" ? "right" : "left";
  const px = b.align === "c" ? (b.x + b.w / 2) * k : b.align === "r" ? (b.x + b.w) * k - pad : b.x * k + pad;
  lines.forEach((l, i) => x.fillText(l, px, top + i * lh + lh / 2));
}
export function drawSlide(cv: HTMLCanvasElement, slide: Slide, bg: Bmp, imgs: Record<string, Bmp>, width = 1920) {
  const k = width / SLIDE_W;
  cv.width = width; cv.height = Math.round(SLIDE_H * k);
  const x = cv.getContext("2d")!;
  x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height);
  x.drawImage(bg, 0, 0, cv.width, cv.height);
  for (const e of slide.els) {
    if (e.t === "img") { const im = imgs[e.key]; if (im) x.drawImage(im, e.x * k, e.y * k, e.w * k, e.h * k); }
    else drawBox(x, e, k);
  }
}

export async function renderPdf(slides: Slide[], imgs: Record<string, Bmp>): Promise<Uint8Array> {
  const pages = [];
  for (const s of slides) {
    const cv = document.createElement("canvas");
    drawSlide(cv, s, await loadBg(s.bg), imgs, 1920);
    const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/jpeg", 0.92));
    if (!blob) throw new Error("Slide gagal digambar");
    pages.push({ jpg: new Uint8Array(await blob.arrayBuffer()), w: cv.width, h: cv.height });
  }
  return makePdf(pages, 960, 540);
}

export async function renderPptx(slides: Slide[], urls: Record<string, string>): Promise<Blob> {
  const PptxGenJS = (await import("pptxgenjs")).default;
  const p = new PptxGenJS();
  p.defineLayout({ name: "DPS", width: SLIDE_W / 72, height: SLIDE_H / 72 });
  p.layout = "DPS";
  p.title = "Safety Daily Report DPS";
  const inch = (v: number) => v / 72, raw = (u: string) => u.replace(/^data:/, "");
  const bgs = new Map<string, string>();
  for (const s of slides) {
    const sl = p.addSlide();
    // Latar dipasang sebagai gambar penuh di lapisan paling bawah, bukan "background" slide: latar gambar tidak tampil
    // (slide putih) di sebagian aplikasi, misalnya WPS dan PowerPoint di HP.
    let bg = bgs.get(s.bg);
    if (!bg) {
      const r = await fetch(`/assets/laporan/${s.bg}`);
      if (!r.ok) throw new Error(`Latar ${s.bg} tidak bisa dimuat. Periksa koneksi lalu coba lagi.`);
      bg = raw(await blobToDataUrl(await r.blob()));
      bgs.set(s.bg, bg);
    }
    sl.background = { color: "FFFFFF" };
    sl.addImage({ data: bg, x: 0, y: 0, w: SLIDE_W / 72, h: SLIDE_H / 72 });
    for (const e of s.els) {
      if (e.t === "img") { const u = urls[e.key]; if (u) sl.addImage({ data: raw(u), x: inch(e.x), y: inch(e.y), w: inch(e.w), h: inch(e.h) }); continue; }
      const pos = { x: inch(e.x), y: inch(e.y), w: inch(e.w), h: inch(e.h) };
      const line = e.line ? { color: "000000", width: 1 } : undefined, fill = e.fill ? { color: e.fill } : undefined;
      if (e.text) {
        sl.addText(e.text, {
          ...pos, shape: p.ShapeType.rect, fontFace: e.font ?? "Arial", fontSize: e.size ?? 14, bold: !!e.bold, color: e.color ?? "000000",
          align: e.align === "c" ? "center" : e.align === "r" ? "right" : "left", valign: e.valign === "t" ? "top" : e.valign === "b" ? "bottom" : "middle",
          margin: e.pad ?? 7, fill, line: line ?? { type: "none" }, fit: "none",
        });
      } else if (fill || line) sl.addShape(p.ShapeType.rect, { ...pos, fill: fill ?? { type: "none" }, line: line ?? { type: "none" } });
    }
  }
  return (await p.write({ outputType: "blob" })) as Blob;
}
