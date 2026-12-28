"use client";
// PDF Food Sample Record (A4 tegak), digambar meniru public/templates/food-sample.xlsx (lebar kolom & tinggi baris dalam poin).
import { loadSrc } from "./canvas";
import { FSR_COL_PT, fsrData, fsrPeriode } from "./foodSample";
import { orgDate } from "./organoleptik";
import { makePdf } from "./pdf";
import type { State } from "./report";

type Img = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
const PW = 595.28, PH = 841.89, K = 3;
const TW = FSR_COL_PT.reduce((a, b) => a + b, 0), L = (PW - TW) / 2;
const cx = (c: number) => L + FSR_COL_PT.slice(0, c).reduce((a, b) => a + b, 0);
const FONT = "Calibri, Carlito, Arial, sans-serif";
const RH = 35, HEAD = 25.5, SUB = 13.5;

export async function fsrPage(s: State, site: string, nama: string, sigs: (Img | null)[], k = K): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  c.width = Math.round(PW * k); c.height = Math.round(PH * k);
  const x = c.getContext("2d")!; x.scale(k, k);
  x.fillStyle = "#fff"; x.fillRect(0, 0, PW, PH);
  const text = (t: string, tx: number, ty: number, size: number, align: CanvasTextAlign = "center", bold = false) => {
    x.font = `${bold ? "bold " : ""}${size}px ${FONT}`; x.fillStyle = "#000"; x.textAlign = align; x.textBaseline = "middle"; x.fillText(t, tx, ty);
  };
  const line = (x1: number, y1: number, x2: number, y2: number, w = 0.6) => { x.strokeStyle = "#000"; x.lineWidth = w; x.beginPath(); x.moveTo(x1, y1); x.lineTo(x2, y2); x.stroke(); };
  const sig = (im: Img | null, bx: number, by: number, bw: number, bh: number) => {
    if (!im) return;
    const q = Math.min(bw / im.width, bh / im.height), w = im.width * q, h = im.height * q;
    x.drawImage(im, bx + (bw - w) / 2, by + (bh - h) / 2, w, h);
  };

  text("HSE-FSA-SFM-001 New Doc. 01 - 10 - 2023", PW - L, 20, 8, "right");
  const logo = await loadSrc("/assets/logo.jpg").catch(() => null);
  if (logo) { const h = 36, w = (logo.width * h) / logo.height; x.drawImage(logo, L, 26, w, h); }
  let y = 50;
  text("FOOD SAMPLE RECORD", PW - L, y + 10, 16, "right", true);
  y += 24; line(cx(3), y, PW - L, y, 1.5);
  text(`Periode : ${fsrPeriode(s.dt)}`, L, y + 11, 11, "left");
  text(`Lokasi : ${site}`, cx(5), y + 11, 11, "left");
  y += 22;

  // Kepala tabel
  const top = y, R = PW - L;
  line(L, y, R, y, 1.5);
  text("TANGGAL", (cx(0) + cx(2)) / 2, y + HEAD / 2, 10);
  text("MEAL TIME", (cx(2) + cx(3)) / 2, y + HEAD / 2, 10);
  text("MENU", (cx(3) + cx(5)) / 2, y + (HEAD + SUB) / 2, 10);
  text("KETERANGAN", (cx(5) + cx(6)) / 2, y + (HEAD + SUB) / 2, 10);
  text("NAMA & PARAF", (cx(6) + R) / 2, y + (HEAD + SUB) / 2 - 6, 10);
  text("PELAKSANA", (cx(6) + R) / 2, y + (HEAD + SUB) / 2 + 6, 10);
  line(cx(0), y + HEAD, cx(3), y + HEAD);
  text("IN", (cx(0) + cx(1)) / 2, y + HEAD + SUB / 2, 10);
  text("OUT", (cx(1) + cx(2)) / 2, y + HEAD + SUB / 2, 10);
  text("B/L/D/S", (cx(2) + cx(3)) / 2, y + HEAD + SUB / 2, 10);
  line(cx(1), y + HEAD, cx(1), y + HEAD + SUB);
  y += HEAD + SUB;
  line(L, y, R, y, 1.5);

  fsrData(s).forEach((d) => {
    const d0 = y;
    text(d.in, (cx(0) + cx(1)) / 2, d0 + RH * 2, 11);
    text(d.out, (cx(1) + cx(2)) / 2, d0 + RH * 2, 11);
    d.rows.forEach((r, j) => {
      const ry = d0 + j * RH, mid = ry + RH / 2;
      text(r.meal, (cx(2) + cx(3)) / 2, mid, 10);
      [r.kiri, r.kanan].forEach((ls, ci) => ls.forEach((t, li) => {
        x.font = `10px ${FONT}`;
        let s2 = t; while (s2.length > 3 && x.measureText(s2).width > FSR_COL_PT[3] - 10) s2 = s2.slice(0, -2) + "…";
        text(s2, cx(3 + ci) + 5, mid + (li - (ls.length - 1) / 2) * 13, 10, "left");
      }));
      if (r.ada) {
        text("OK", (cx(5) + cx(6)) / 2, mid, 11);
        const nm = nama.trim();
        sig(sigs[0], cx(6) + 4, ry + 3, FSR_COL_PT[6] - 8, nm ? 22 : 32);
        if (nm) text(nm, (cx(6) + R) / 2, ry + RH - 8, 9, "center");
      }
      if (j) line(cx(2), ry, R, ry);
    });
    y += RH * 4;
    line(L, y, R, y, 1.5);
  });
  [L, cx(1), cx(2), cx(3), cx(5), cx(6), R].forEach((vx, i) => line(vx, i === 1 ? top + HEAD : top, vx, y, i === 0 || i === 6 ? 1.5 : 0.6));
  line(cx(4), top + HEAD + SUB, cx(4), y, 0.3);

  // Tanda tangan
  y += 16;
  text("Dikontrol oleh,", L, y, 11, "left"); text("Diketahui oleh,", cx(5), y, 11, "left");
  sig(sigs[1], L, y + 8, 150, 44); sig(sigs[2], cx(5), y + 8, 150, 44);
  y += 60;
  line(L, y + 7, L + 150, y + 7); line(cx(5), y + 7, R, y + 7);
  text("Dept. HSEQ", L, y, 11, "left"); text("PM - Penanggung Jawab Ops.", cx(5), y, 11, "left");
  text(`Tanggal: ${sigs[1] ? orgDate(s.dt) : ""}`, L, y + 16, 11, "left");
  text(`Tanggal: ${sigs[2] ? orgDate(s.dt) : ""}`, cx(5), y + 16, 11, "left");
  return c;
}

export async function fsrPdf(s: State, site: string, nama: string, sigs: (Img | null)[]): Promise<Uint8Array> {
  const c = await fsrPage(s, site, nama, sigs);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!b) throw new Error("Halaman gagal digambar");
  return makePdf([{ jpg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height }], PW, PH);
}
