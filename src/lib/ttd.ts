"use client";
// Tanda tangan Checklist Penerimaan: disimpan hanya di perangkat ini (IndexedDB "ttd:<urutan>", tidak ikut terhapus
// saat hari berganti) dan tidak dikirim ke server. Bisa dipasang satu per satu atau diambil dari berkas Excel checklist.
import JSZip from "jszip";
import { idbDel, idbGet, idbSet } from "./idb";

export const ttdGet = async (i: number) => { const v = await idbGet<Blob>(`ttd:${i}`); return v instanceof Blob ? v : null; };
export const ttdSet = (i: number, b: Blob) => idbSet(`ttd:${i}`, b);
export const ttdDel = (i: number) => idbDel(`ttd:${i}`);

// Gambar di lembar pertama Excel (urut kiri ke kanan) = tanda tangan Inspeksi, Disetujui, Diketahui.
// Mengembalikan jumlah tanda tangan yang dipasang.
export async function ttdFromXlsx(file: File): Promise<number> {
  const z = await JSZip.loadAsync(file);
  const dr = Object.keys(z.files).filter((n) => /^xl\/drawings\/drawing\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  if (!dr) return 0;
  const xml = await z.file(dr)!.async("string");
  const rels = (await z.file(dr.replace("drawings/", "drawings/_rels/") + ".rels")?.async("string")) ?? "";
  const pics: { col: number; off: number; path: string }[] = [];
  for (const a of xml.matchAll(/<xdr:(?:twoCellAnchor|oneCellAnchor)[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g)) {
    const from = a[0].match(/<xdr:from><xdr:col>(\d+)<\/xdr:col><xdr:colOff>(\d+)<\/xdr:colOff>/), id = a[0].match(/r:embed="([^"]+)"/)?.[1];
    const target = id && rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`))?.[1];
    if (from && target) pics.push({ col: +from[1], off: +from[2], path: "xl/" + target.replace(/^\.\.\//, "") });
  }
  pics.sort((a, b) => a.col - b.col || a.off - b.off);
  let n = 0;
  for (const [i, p] of pics.slice(0, 3).entries()) {
    const f = z.file(p.path);
    if (!f) continue;
    const ext = p.path.split(".").pop()?.toLowerCase();
    await ttdSet(i, new Blob([await f.async("arraybuffer")], { type: ext === "png" ? "image/png" : "image/jpeg" }));
    n++;
  }
  return n;
}
