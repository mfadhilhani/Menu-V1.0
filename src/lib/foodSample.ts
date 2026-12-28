// Form Food Sample Record (HSE-FSA-SFM-001): 4 hari per lembar (tanggal Info umum dan 3 hari sebelumnya), tiap hari
// 4 waktu makan B/L/D/S. Menu = menu 2-5 Test Food (sama dengan Form Organoleptic), ditulis dua kolom seperti form
// tulisan tangan. Keterangan dan nama + paraf pelaksana diisi per baris (4 per hari). OUT = IN + 2 hari (sampel disimpan 2 hari).
// Excel diisi dari public/templates/food-sample.xlsx (template asli dengan kolom MENU dibagi dua: D dan E).
import JSZip from "jszip";
import { addDays } from "./days";
import { ORG_MEALS, orgDate, orgRows, setCell, type SigPng } from "./organoleptik";
import type { MealKey, State } from "./report";
import { dateParts } from "./text";

export const FSR_MEALS: [MealKey, string][] = ORG_MEALS.map(([m]) => [m, m[0]]);
export const FSR_KEEP = 2;   // hari sampel disimpan (OUT - IN)
export const fsrDays = (dt: string) => [3, 2, 1, 0].map((n) => addDays(dt, -n));
const day = (d: string) => String(Number(d.slice(8, 10)));

export type FsrRow = { meal: string; kiri: string[]; kanan: string[]; ada: boolean };
export type FsrDay = { tgl: string; in: string; out: string; rows: FsrRow[] };
// Isian menu tanggal d: tanggal yang sedang dibuka ada di s.md, tanggal lain di s.days.
export function fsrData(s: State): FsrDay[] {
  return fsrDays(s.dt).map((d) => {
    const md = d === s.dt ? s.md : s.days?.[d]?.md;
    const rows = FSR_MEALS.map(([m, k]) => {
      const n = md ? orgRows({ md } as State, m).map((r) => r.nama) : ["", "", "", ""];
      return { meal: k, kiri: n.slice(0, 2).filter(Boolean), kanan: n.slice(2).filter(Boolean), ada: n.some(Boolean) };
    });
    return { tgl: d, in: day(d), out: day(addDays(d, FSR_KEEP)), rows };
  });
}
export function fsrPeriode(dt: string) {
  const [a, b] = [fsrDays(dt)[0], dt].map((d) => dateParts(d));
  if (a.y !== b.y) return `${a.d} ${a.m} ${a.y} - ${b.d} ${b.m} ${b.y}`;
  return a.m === b.m ? `${a.d} - ${b.d} ${b.m} ${b.y}` : `${a.d} ${a.m} - ${b.d} ${b.m} ${b.y}`;
}
export const fsrName = (dt: string) => `Food Sample Record ${fsrDays(dt)[0]} sd ${dt}`;

// Tanda tangan: 0 pelaksana (di tiap baris berisi menu), 1 Dept. HSEQ, 2 PM - Penanggung Jawab Ops.
const EMU = 12700, COL_PT = [38.6, 38.6, 54.6, 141.5, 141.5, 68.8, 76.3];   // kolom A-G (poin)
const anchor = (id: number, col: number, colOff: number, row: number, rowOff: number, w: number, h: number, rid: string) => {
  const cx = Math.round(w * EMU), cy = Math.round(h * EMU);
  return `<xdr:oneCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>${Math.round(colOff * EMU)}</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>${Math.round(rowOff * EMU)}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>`
    + `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="TTD ${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`
    + `<xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`
    + `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
};
const fitBox = (s: SigPng, bw: number, bh: number) => { const k = Math.min(bw / s.w, bh / s.h); return [s.w * k, s.h * k]; };

export async function fsrXlsx(template: ArrayBuffer | Uint8Array, s: State, site: string, nama: string, sigs: (SigPng | null)[]): Promise<Uint8Array> {
  const z = await JSZip.loadAsync(template);
  const sp = "xl/worksheets/sheet1.xml";
  let x = await z.file(sp)!.async("string");
  const pics: string[] = [];
  x = setCell(x, "A5", `Periode : ${fsrPeriode(s.dt)}`);
  x = setCell(x, "F5", `Lokasi : ${site}`);
  fsrData(s).forEach((d, i) => {
    const r0 = 8 + i * 4;
    x = setCell(x, `A${r0}`, d.in); x = setCell(x, `B${r0}`, d.out);
    d.rows.forEach((r, j) => {
      const row = r0 + j;
      if (!r.ada) return;
      x = setCell(x, `D${row}`, r.kiri.join("\n")); x = setCell(x, `E${row}`, r.kanan.join("\n"));
      x = setCell(x, `F${row}`, "OK");
      if (nama.trim()) x = setCell(x, `G${row}`, nama.trim());
      const sg = sigs[0];
      if (sg) { const [w, h] = fitBox(sg, COL_PT[6] - 8, nama.trim() ? 22 : 32); pics.push(anchor(9100 + row, 6, (COL_PT[6] - w) / 2, row - 1, 3, w, h, "rIdFsr0")); }
    });
  });
  // Dikontrol oleh (kolom A) dan Diketahui oleh (kolom F): tanda tangan di baris 26-28, tanggal diisi kalau ada tanda tangan.
  ([[1, 0, "A30"], [2, 5, "F30"]] as const).forEach(([i, col, ref]) => {
    const sg = sigs[i];
    if (!sg) return;
    const [w, h] = fitBox(sg, 150, 44);
    pics.push(anchor(9200 + i, col, 2, 25, 1, w, h, `rIdFsr${i}`));
    x = setCell(x, ref, `Tanggal: ${orgDate(s.dt)}`);
  });
  z.file(sp, x);
  const dp = "xl/drawings/drawing1.xml", rp = "xl/drawings/_rels/drawing1.xml.rels";
  let dx = await z.file(dp)!.async("string"), rx = await z.file(rp)!.async("string");
  sigs.forEach((sg, i) => {
    if (!sg) return;
    z.file(`xl/media/fsr${i}.png`, sg.png);
    rx = rx.replace("</Relationships>", `<Relationship Id="rIdFsr${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/fsr${i}.png"/></Relationships>`);
  });
  dx = dx.replace("</xdr:wsDr>", pics.join("") + "</xdr:wsDr>");
  z.file(dp, dx); z.file(rp, rx);
  const ct = await z.file("[Content_Types].xml")!.async("string");
  if (!/Extension="png"/i.test(ct)) z.file("[Content_Types].xml", ct.replace("<Default ", '<Default Extension="png" ContentType="image/png"/><Default '));
  return z.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
export const FSR_COL_PT = COL_PT;
