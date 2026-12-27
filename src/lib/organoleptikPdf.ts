"use client";
// PDF Form Organoleptic (A4 mendatar), digambar meniru cetakan public/templates/organoleptik.xlsx:
// lebar kolom dan tinggi baris diambil dari template (poin), lalu diperkecil supaya muat satu halaman.
import { loadSrc } from "./canvas";
import { ORG_MEALS, ORG_ROLES, orgDate, orgRows } from "./organoleptik";
import { makePdf } from "./pdf";
import type { State } from "./report";

type Img = ImageBitmap | HTMLImageElement | HTMLCanvasElement;
const PW = 841.89, PH = 595.28, K = 3;                       // halaman dalam poin; K = piksel per poin
const COLW = [18, 147.8, ...Array(15).fill(32.2), 147];      // kolom B, C, D-R, S (template, poin)
const S = 770 / COLW.reduce((a, b) => a + b, 0), L = (PW - 770) / 2, TOP = 86;
// Tinggi baris 2-34 template (poin). Baris 6/11/16/21 = judul waktu makan, 7-10/12-15/17-20/22-25 = menu.
const ROWH: Record<number, number> = { 2: 16.5, 3: 17.2, 4: 13.5, 5: 16.5, 6: 15, 11: 15, 16: 15, 21: 15, 26: 12.8, 27: 11.2, 28: 11.2, 29: 12.8, 30: 12.8, 31: 22, 32: 22, 33: 22, 34: 12.8 };
const rh = (r: number) => (ROWH[r] ?? 12) * S;
const ry = (r: number) => { let y = TOP; for (let i = 2; i < r; i++) y += rh(i); return y; };
const cx = (c: number) => L + COLW.slice(0, c).reduce((a, b) => a + b, 0) * S;   // c: 0 = B, 1 = C, 2-16 = D-R, 17 = S
const cw = (c: number, n = 1) => cx(c + n) - cx(c);
const SERIF = "Cambria, Caladea, Georgia, serif", SANS = "Tahoma, Verdana, Arial, sans-serif";
const TAN = "#C4BD97", GRAY = "#D9D9D9";

// Halaman form sebagai kanvas (dipakai untuk PDF dan pratinjau cetak). k = piksel per poin.
export async function orgPage(s: State, sigs: (Img | null)[], k = K): Promise<HTMLCanvasElement> {
  const K = k, c = document.createElement("canvas");
  c.width = Math.round(PW * K); c.height = Math.round(PH * K);
  const x = c.getContext("2d")!; x.scale(K, K);
  x.fillStyle = "#fff"; x.fillRect(0, 0, PW, PH);
  const text = (t: string, tx: number, ty: number, font: string, align: CanvasTextAlign = "left") => {
    x.font = font; x.fillStyle = "#000"; x.textAlign = align; x.textBaseline = "middle"; x.fillText(t, tx, ty);
  };
  const box = (bx: number, by: number, w: number, h: number, lw = 0.5) => { x.strokeStyle = "#000"; x.lineWidth = lw; x.strokeRect(bx, by, w, h); };
  const fill = (bx: number, by: number, w: number, h: number, col: string) => { x.fillStyle = col; x.fillRect(bx, by, w, h); };
  const f = (size: number, fam = SERIF, bold = false) => `${bold ? "bold " : ""}${(size * S).toFixed(2)}px ${fam}`;
  const mid = (r: number) => ry(r) + rh(r) / 2;

  // Kepala halaman (sama dengan header Excel).
  text("PT Dire Pratama Services", 58, 30, `9px Calibri, Carlito, Arial, sans-serif`);
  text("Dok Reg. DCS-CAT-SFM-006", 782, 30, `9px Calibri, Carlito, Arial, sans-serif`, "right");
  text("Issued Date. 02 December 2026", 782, 42, `9px Calibri, Carlito, Arial, sans-serif`, "right");

  // Kotak judul (baris 2-4) dengan logo DPS di kanan.
  const right = cx(18);
  box(cx(0), ry(2), right - cx(0), ry(5) - ry(2), 0.8);
  text("ORGANOLEPTIC TEST", (cx(0) + cx(17)) / 2, mid(2) + 2, f(14, SANS, true), "center");
  const logo = await loadSrc("/templates/logo-dps.png").catch(() => null);   // logo yang sama dengan di template Excel
  if (logo) { const w = 99 * S, h = (logo.naturalHeight / logo.naturalWidth) * w; x.drawImage(logo, right - w - 4, ry(2) + 4, w, h); }
  text("Tanggal", cx(1) + 2, mid(4), f(10, SERIF, true));
  text(":", cx(1) + 100 * S, mid(4), f(10, SERIF, true));
  text(orgDate(s.dt), cx(2) + 2, mid(4), f(10, SERIF, true));

  // Judul kolom.
  fill(cx(1), ry(5), right - cx(1), rh(5), TAN);
  text("No", cx(0) + cw(0) / 2, ry(6), f(10), "center");
  text("Deskripsi", cx(1) + cw(1) / 2, mid(5), f(10), "center");
  ["Rasa", "Tampilan", "Higiene"].forEach((t, a) => text(t, cx(2 + a * 5) + cw(2 + a * 5, 5) / 2, mid(5), f(10), "center"));
  text("Catatan", cx(17) + cw(17) / 2, mid(5), f(10), "center");

  // Tiap waktu makan: baris judul abu-abu (angka 1-5), lalu 4 baris menu dengan centang.
  ORG_MEALS.forEach(([m, label], j) => {
    const hr = 6 + j * 5;
    fill(j ? cx(0) : cx(1), ry(hr), right - (j ? cx(0) : cx(1)), rh(hr), GRAY);
    text(label, cx(1) + cw(1) / 2, mid(hr), f(10), "center");
    for (let k = 0; k < 15; k++) text(String((k % 5) + 1), cx(2 + k) + cw(2 + k) / 2, mid(hr), f(10), "center");
    orgRows(s, m).forEach((r, i) => {
      const row = hr + 1 + i;
      text(String(i + 1), cx(0) + cw(0) / 2, mid(row), f(9), "center");
      if (!r.skor) return;
      text(r.nama, cx(1) + 2, mid(row), f(9));
      r.skor.forEach((v, a) => text("✓", cx(2 + a * 5 + v - 1) + cw(2) / 2, mid(row), f(10, "'Segoe UI Symbol', 'DejaVu Sans', sans-serif"), "center"));
    });
  });
  // Garis tabel baris 5-25 (sel judul gabungan tidak diberi garis tengah).
  x.strokeStyle = "#000"; x.lineWidth = 0.5;
  for (let r = 5; r <= 26; r++) { const ly = ry(r); x.beginPath(); x.moveTo(r === 6 ? cx(1) : cx(0), ly); x.lineTo(right, ly); x.stroke(); }
  for (let k = 0; k <= 18; k++) {
    const lx = k === 18 ? right : cx(k);
    for (let r = 5; r <= 25; r++) {
      if (r === 5 && k > 2 && k < 17 && (k - 2) % 5 !== 0) continue;   // Rasa / Tampilan / Higiene digabung per 5 kolom
      x.beginPath(); x.moveTo(lx, ry(r)); x.lineTo(lx, ry(r) + rh(r)); x.stroke();
    }
  }
  box(cx(0), ry(5), right - cx(0), ry(26) - ry(5), 1);
  x.lineWidth = 2; x.beginPath(); x.moveTo(cx(0), ry(2)); x.lineTo(cx(0), ry(26)); x.stroke();   // garis kiri tebal seperti template

  // Parameter penilaian.
  box(cx(0), ry(27), cx(10) - cx(0), rh(27) + rh(28), 0.8);
  text("Parameter Penilaian:", cx(0) + 2, mid(27), f(9, SANS));
  ([[1, "1= sangat kurang"], [2, "2 = kurang"], [4, "3 = cukup"], [6, "4 = baik"], [8, "5 = baik sekali"]] as [number, string][])
    .forEach(([k, t], i) => text(t, i ? cx(k) + 4 : cx(1) + cw(1) / 2, mid(28), f(9, SANS), i ? "left" : "center"));

  // Tanda tangan: label di baris 30, gambar di baris 31-33, jabatan di baris 34; rata kiri di kolom B, J, S seperti template.
  const BX = [[cx(0), cx(8)], [cx(8), cx(17)], [cx(17), cx(18)]], top = ry(31), ih = ry(34) - top - 6 * S;
  ["Dicek Oleh;", "Verifikasi Oleh;", "Disetujui Oleh;"].forEach((t, i) => text(t, BX[i][0], mid(30), f(10, SANS)));
  ORG_ROLES.forEach((t, i) => {
    const [a, b] = BX[i];
    text(t, a, mid(34), f(10, SANS));
    const im = sigs[i];
    if (im) { const k = Math.min(Math.min(180 * S, b - a - 10 * S) / im.width, ih / im.height), w = im.width * k, h = im.height * k; x.drawImage(im, a + 2 * S, top + (ry(34) - top - h) / 2, w, h); }
  });

  return c;
}

export async function orgPdf(s: State, sigs: (Img | null)[]): Promise<Uint8Array> {
  const c = await orgPage(s, sigs);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!b) throw new Error("Halaman gagal digambar");
  return makePdf([{ jpg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height }], PW, PH);
}
