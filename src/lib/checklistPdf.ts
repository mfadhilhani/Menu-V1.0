"use client";
// PDF Checklist Penerimaan (A4 tegak), meniru cetakan form Excel HSE-FSA-SFM-014: kepala & kaki halaman DPS,
// kotak judul, data inspeksi, pita abu-abu "Supplier Vehicle"/"Product", tabel No | Item | Y/N | Remarks
// (teks rata bawah seperti Excel), catatan ukuran ikan, lalu kotak tanda tangan dengan jabatan di bawahnya.
// Halaman digambar di canvas lalu dijadikan PDF (lib/pdf).
import { CKL, CklState, numbered, type Ans, type Jenis } from "./checklist";
import { hariOf, lng } from "./harian";
import { makePdf, type PdfPage } from "./pdf";

type Img = ImageBitmap | HTMLCanvasElement | HTMLImageElement;
const PW = 595.28, PH = 841.89, K = 3;                    // ukuran halaman dalam poin; K = piksel per poin (±216 dpi)
const L = 42, W = PW - 2 * L, TOP = 54, BOT = PH - 54;    // tepi tabel dan batas isi (margin Excel 0,75 inci)
const COLS = [28, 445, 49, 271].map((v) => (v * W) / 793); // No | Item | Y/N | Remarks, perbandingan lebar kolom Excel
const ALIGN: CanvasTextAlign[] = ["center", "left", "center", "left"];
const FONT = "Calibri, Carlito, Arial, sans-serif";
const FS = 7.3, LH = 9, ROW = 10.8, GRAY = "#7F7F7F";
const HEAD = ["No.", "Item", "Y/N", "Remarks"];

function wrap(x: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const w of para.split(/\s+/).filter(Boolean)) {
      const t = line ? line + " " + w : w;
      if (line && x.measureText(t).width > maxW) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}

export async function checklistPdf(st: CklState, t: Jenis, sigs: (Img | null)[]): Promise<Uint8Array> {
  const def = CKL[t], f = st.fill[t];
  const pages: HTMLCanvasElement[] = [];
  let x!: CanvasRenderingContext2D, y = 0, top = -1;   // top = awal blok berbingkai tebal di halaman ini (-1: tidak ada)
  const font = (size = FS, style = "") => { x.font = `${style} ${size}px ${FONT}`.trim(); };
  const text = (s: string, tx: number, ty: number, align: CanvasTextAlign = "left", color = "#000") => {
    x.fillStyle = color; x.textAlign = align; x.textBaseline = "alphabetic"; x.fillText(s, tx, ty);
  };
  const stroke = (rx: number, ry: number, w: number, h: number, lw = 0.5, color = "#000") => { x.strokeStyle = color; x.lineWidth = lw; x.strokeRect(rx, ry, w, h); };
  const band = (s: string, h: number, size: number, style: string) => {
    x.fillStyle = GRAY; x.fillRect(L, y, W, h); font(size, style); text(s, PW / 2, y + h - 3.5, "center", "#fff"); y += h;
  };
  const page = () => {
    const c = document.createElement("canvas");
    c.width = Math.round(PW * K); c.height = Math.round(PH * K);
    x = c.getContext("2d")!; x.scale(K, K);
    x.fillStyle = "#fff"; x.fillRect(0, 0, PW, PH);
    font(7.5); text("DIRE PRATAMA SERVICES", L + 1, 16); text("HSE-FSA-SFM-014 Issued Date : 02 Feb 2024", PW - 14, 16, "right");
    text("Business Management System", L + 1, PH - 12);
    pages.push(c); y = TOP;
  };
  const open = () => { top = y; };
  const close = () => { if (top >= 0) stroke(L, top, W, y - top, 1.2); top = -1; };
  // Kalau tidak muat: tutup bingkai di halaman ini, lanjut di halaman baru (judul kolom tidak diulang, sama seperti Excel).
  const need = (h: number) => { if (y + h <= BOT) return; const inBlock = top >= 0; close(); page(); if (inBlock) open(); };

  const lines = (s: string, i: number) => { font(); return wrap(x, s, COLS[i] - 4); };
  const rowH = (cells: string[]) => Math.max(ROW, ...cells.map((c, i) => lines(c, i).length * LH + 2.5));
  const row = (cells: string[]) => {
    const h = rowH(cells);
    need(h);
    let cx = L;
    cells.forEach((c, i) => {
      stroke(cx, y, COLS[i], h);
      const ls = lines(c, i), tx = ALIGN[i] === "center" ? cx + COLS[i] / 2 : cx + 2;
      ls.forEach((l, k) => text(l, tx, y + h - 2.4 - (ls.length - 1 - k) * LH, ALIGN[i]));
      cx += COLS[i];
    });
    y += h;
  };
  const rowsOf = (items: string[], a: Ans[]) => numbered(items).map((it, i) => [it.no, it.text, a[i]?.v ?? "", a[i]?.r ?? ""]);

  page();
  // Judul
  open();
  font(9); text("Quality Control Inspection", PW / 2, y + 9.5, "center");
  font(12, "bold"); text("GENERAL CHECKLIST RECEIVING", PW / 2, y + 25, "center"); text(def.title, PW / 2, y + 43, "center");
  y += 48; close();
  // Data inspeksi
  open();
  font(7.8);
  ([["Date", `${hariOf(st.date)}, ${lng(st.date)}`], ["Location Inspection", st.lokasi], ["Inspector", st.inspector]] as const)
    .forEach(([k, v], i) => { text(k, L + 21, y + 9 + i * 11); text(`: ${v}`, L + 298, y + 9 + i * 11); });
  y += 37; close();
  y += 4;
  // Kendaraan supplier
  open();
  band("Supplier Vehicle", 15.5, 11, "bold");
  font(7.8);
  const tiba = f.tiba ? `${f.tiba.replace(":", ".")} WITA` : "";
  ([[["Supplier Name", f.supplier], ["Truck Pol. No", f.truck]], [["PO/DO Number", f.po], ["Waktu tiba", tiba]]] as const).forEach(([[a, av], [b, bv]], i) => {
    const ty = y + 9 + i * 11;
    text(a, L + 2, ty); text(`:  ${av}`, L + 62, ty);
    text(b, L + 306, ty, "right"); text(`:  ${bv}`, L + 308, ty);
  });
  y += 25; close();
  y += 4;
  const vRows = rowsOf(def.vehicle, f.veh);
  need(ROW + rowH(vRows[0]));
  open(); row(HEAD); vRows.forEach(row); close();
  y += 3;
  // Produk: pita abu-abu, satu baris kosong, lalu bagian-bagian yang saling menempel
  need(13 + 9 + 12 + ROW * 2);
  open(); band("Product", 13, 10, ""); y += 9; close();
  def.sections.forEach((s, i) => {
    const rows = rowsOf(s.items, f.sec[i]);
    need(12 + ROW + rowH(rows[0]));
    open();
    font(8, "italic bold"); text(s.name, L + 2, y + 9); y += 12;
    row(HEAD); rows.forEach(row);
    if (s.note) {
      const nh = s.note.length * 10 + 3, rx = L + COLS[0] + COLS[1] + COLS[2] + 1;
      need(nh);
      font(FS, "italic"); text("*)", L + 2, y + 8);
      s.note.forEach(([a, b], k) => { text(a, L + 21, y + 8 + k * 10); if (b) text(b, rx, y + 8 + k * 10); });
      y += nh;
    }
    close();
  });
  // Tanda tangan: kotak bergaris biru, tiga kolom; jabatan di bawah kotak. Nama dicetak hanya kalau diisi.
  const BH = 71, BW = 470, CX = [7, 182, 352], bx = L + 2;
  y += 19;
  need(BH + 14);
  stroke(bx, y, BW, BH, 1, "#2F5597");
  st.ttd.forEach((s, i) => {
    const cx = bx + CX[i], cw = (CX[i + 1] ?? BW) - CX[i] - 10, ih = s.nama ? 44 : 54, im = sigs[i];
    font(7.8); text(s.role, cx, y + 9); text(s.jab, cx, y + BH + 9);
    if (im) {
      const k = Math.min(cw / im.width, ih / im.height);
      x.drawImage(im, cx, y + 13 + (ih - im.height * k) / 2, im.width * k, im.height * k);
    }
    if (s.nama) { font(7.8, "bold"); text(s.nama, cx, y + BH - 5); }
  });
  y += BH + 14;

  const out: PdfPage[] = [];
  for (const c of pages) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    if (!b) throw new Error("Halaman gagal digambar");
    out.push({ jpg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height });
  }
  return makePdf(out, PW, PH);
}
