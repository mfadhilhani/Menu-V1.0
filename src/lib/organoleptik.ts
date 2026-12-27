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

export type SigPng = { png: Uint8Array; w: number; h: number };
const EMU = 12700; // per poin
// Tanda tangan di baris 31-33, kolom B, J, S (di antara "Dicek/Verifikasi/Disetujui Oleh" dan jabatan).
const SIG_COL = [1, 9, 18], SIG_H = 44, SIG_W = 140; // baris 31-33 setinggi 3 x 16 pt
const anchor = (i: number, s: SigPng, rid: string) => {
  const k = Math.min(SIG_W / s.w, SIG_H / s.h), cx = Math.round(s.w * k * EMU), cy = Math.round(s.h * k * EMU);
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>${SIG_COL[i]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>30</xdr:row><xdr:rowOff>${2 * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>`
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
