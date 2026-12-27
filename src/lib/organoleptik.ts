// Form Daily Organoleptic Test (DCS-CAT-SFM-006): satu hari, empat waktu makan, tiap waktu makan berisi menu 2-5
// dari Test Food dengan centang Rasa, Tampilan, Higiene (1-5). Excel diisi dari public/templates/organoleptik.xlsx
// (salinan template asli dengan 4 baris per waktu makan). Murni (tanpa DOM) supaya bisa diuji.
import JSZip from "jszip";
import { tfIdx } from "./gramasi";
import { ASPEK, skorOf, type MealKey, type State } from "./report";
import { dateParts, toTitle } from "./text";

export const ORG_MEALS: [MealKey, string][] = [["Breakfast", "Sarapan Pagi"], ["Lunch", "Makan Siang"], ["Dinner", "Makan Malam"], ["Supper", "Makan Tengah malam"]];
export const ORG_ROLES = ["Chef", "HSE / Nutr.", "PIC / PJO-PM"];
export type OrgRow = { nama: string; skor: number[] | null }; // skor = [Rasa, Tampilan, Higiene]; null = baris kosong

// Menu nomor 2-5 Test Food (m1-m4). Baris tanpa nama dibiarkan kosong di form.
export function orgRows(s: State, m: MealKey): OrgRow[] {
  const menu = s.md[m]?.menu ?? [];
  return [1, 2, 3, 4].map((i) => {
    const r = menu[tfIdx(menu, i)], nama = r?.n.trim() ? toTitle(r.n.trim()) : "";
    return { nama, skor: nama && r ? ASPEK.map(([k]) => skorOf(r, k)) : null };
  });
}
export const orgDate = (dt: string) => { const d = dateParts(dt); return `${d.hari}, ${d.d} ${d.m} ${d.y}`; };
export const orgName = (dt: string) => `Organoleptic Test ${dt}`;

// Baris pertama tiap waktu makan di template (sesudah baris judul waktu makan), kolom nilai D-R, catatan S.
const FIRST = [7, 12, 17, 22], SCORE_COLS = "DEFGHIJKLMNOPQR";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Isi sel yang sudah ada di template (gaya sel dipertahankan) dengan teks.
export function setCell(xml: string, ref: string, text: string) {
  const re = new RegExp(`<c r="${ref}"((?: [\\w:]+="[^"]*")*?)\\s*(?:/>|>[\\s\\S]*?</c>)`);
  const m = xml.match(re);
  if (!m) throw new Error(`Sel ${ref} tidak ada di template`);
  return xml.replace(re, `<c r="${ref}"${m[1].replace(/ t="[^"]*"/, "")} t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`);
}

// Bersihkan gambar tanda tangan (RGBA, diubah di tempat): latar kertas jadi transparan, coretan tetap (tepi halus).
// Kembalikan kotak coretan [x, y, w, h] untuk dipotong, atau null kalau tidak ada coretan.
// shortcut: latar dianggap satu terang (kertas); bayangan gelap atau tepi meja di foto ikut terbaca coretan, potong fotonya dulu kalau begitu.
export function sigInk(px: Uint8ClampedArray, w: number, h: number): [number, number, number, number] | null {
  const n = w * h, lum = new Float32Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const p = i * 4; lum[i] = 0.299 * px[p] + 0.587 * px[p + 1] + 0.114 * px[p + 2];
    hist[px[p + 3] >= 128 ? lum[i] | 0 : 255]++; // bagian transparan (goresan di layar) dihitung kertas putih
  }
  // Terang kertas = persentil 90. Coretan = jauh lebih gelap dari itu.
  let bg = 255;
  for (let v = 0, c = 0; v < 256; v++) { c += hist[v]; if (c >= n * 0.9) { bg = v; break; } }
  const hi = bg * 0.8, lo = bg * 0.55;
  const rows = new Uint32Array(h), cols = new Uint32Array(w);
  let ink = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 4, a = px[p + 3] / 255 * Math.min(1, Math.max(0, (hi - lum[i]) / (hi - lo || 1)));
    px[p + 3] = Math.round(a * 255);
    if (a > 0.3) { rows[(i / w) | 0]++; cols[i % w]++; ink++; }
  }
  if (ink < 10) return null;
  // Buang 0,5% piksel coretan (min. 3) di tiap sisi supaya bintik debu di pinggir tidak memperlebar kotak.
  const cut = (a: Uint32Array) => {
    const t = Math.max(3, ink * 0.005); let s = 0, e = a.length - 1;
    for (let c = 0; s < a.length && (c += a[s]) <= t; s++);
    for (let c = 0; e > s && (c += a[e]) <= t; e--);
    return [s, e];
  };
  const [x0, x1] = cut(cols), [y0, y1] = cut(rows);
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.03) + 2;
  const x = Math.max(0, x0 - pad), y = Math.max(0, y0 - pad);
  return [x, y, Math.min(w, x1 + pad + 1) - x, Math.min(h, y1 + pad + 1) - y];
}

export type SigPng = { png: Uint8Array; w: number; h: number };
const EMU = 12700; // per poin
// Tanda tangan di baris 31-33 (3 x 22 pt), di tengah blok kolom B-I, J-R, S (blok yang sama dengan
// "Dicek/Verifikasi/Disetujui Oleh" dan jabatan, yang rata tengah di template).
const COL_PT = [1.5, 18, 147.75, ...Array(15).fill(32.25), 147];   // kolom A-S template (poin)
const SIG_BLOCK = [[1, 9], [9, 18], [18, 19]], SIG_ROWS_H = 66, SIG_H = 60, SIG_W = 180;
const colX = (c: number) => COL_PT.slice(0, c).reduce((a, b) => a + b, 0);
export function sigPlace(i: number, w: number, h: number) {
  const [a, b] = SIG_BLOCK[i], bw = colX(b) - colX(a);
  const k = Math.min(Math.min(SIG_W, bw - 10) / w, SIG_H / h), pw = w * k, ph = h * k;
  const left = colX(a) + (bw - pw) / 2;
  let col = a; while (col + 1 < b && colX(col + 1) <= left) col++;
  return { col, colOff: left - colX(col), rowOff: (SIG_ROWS_H - ph) / 2, w: pw, h: ph };
}
const anchor = (i: number, s: SigPng, rid: string) => {
  const p = sigPlace(i, s.w, s.h), cx = Math.round(p.w * EMU), cy = Math.round(p.h * EMU);
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>${p.col}</xdr:col><xdr:colOff>${Math.round(p.colOff * EMU)}</xdr:colOff><xdr:row>30</xdr:row><xdr:rowOff>${Math.round(p.rowOff * EMU)}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>`
    + `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${9001 + i}" name="TTD ${ORG_ROLES[i]}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`
    + `<xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`
    + `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
};

export async function orgXlsx(template: ArrayBuffer | Uint8Array, s: State, sigs: (SigPng | null)[]): Promise<Uint8Array> {
  const z = await JSZip.loadAsync(template);
  const sp = "xl/worksheets/sheet1.xml";
  let x = await z.file(sp)!.async("string");
  x = setCell(x, "D4", orgDate(s.dt));
  ORG_MEALS.forEach(([m], j) => orgRows(s, m).forEach((r, i) => {
    const row = FIRST[j] + i;
    if (!r.skor) return;
    x = setCell(x, `C${row}`, r.nama);
    r.skor.forEach((v, a) => { x = setCell(x, `${SCORE_COLS[a * 5 + v - 1]}${row}`, "✓"); });
  }));
  z.file(sp, x);
  const dp = "xl/drawings/drawing1.xml", rp = "xl/drawings/_rels/drawing1.xml.rels";
  let dx = await z.file(dp)!.async("string"), rx = await z.file(rp)!.async("string");
  sigs.forEach((sg, i) => {
    if (!sg) return;
    const rid = `rIdTtd${i}`;
    z.file(`xl/media/ttd${i}.png`, sg.png);
    rx = rx.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/ttd${i}.png"/></Relationships>`);
    dx = dx.replace("</xdr:wsDr>", anchor(i, sg, rid) + "</xdr:wsDr>");
  });
  z.file(dp, dx); z.file(rp, rx);
  return z.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
