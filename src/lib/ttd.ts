"use client";
// Tanda tangan Checklist Penerimaan versi lama (hanya di perangkat, IndexedDB "ttd:<urutan>"): dibaca sekali lalu dipindah
// ke penyimpanan yang tersinkron (ChecklistPenerimaan, useSyncedImg). Juga: ambil tanda tangan dari berkas Excel checklist.
import JSZip from "jszip";
import { idbDel, idbGet } from "./idb";

export const ttdGet = async (i: number) => { const v = await idbGet<Blob>(`ttd:${i}`); return v instanceof Blob ? v : null; };
export const ttdDel = (i: number) => idbDel(`ttd:${i}`);

// Gambar di lembar pertama Excel (urut kiri ke kanan) = tanda tangan Inspeksi, Disetujui, Diketahui.
// Mengembalikan gambarnya (maks. 3, urut).
export async function ttdFromXlsx(file: File): Promise<(Blob | null)[]> {
  const z = await JSZip.loadAsync(file);
  const dr = Object.keys(z.files).filter((n) => /^xl\/drawings\/drawing\d+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  if (!dr) return [];
  const xml = await z.file(dr)!.async("string");
  const rels = (await z.file(dr.replace("drawings/", "drawings/_rels/") + ".rels")?.async("string")) ?? "";
  const pics: { col: number; off: number; path: string }[] = [];
  for (const a of xml.matchAll(/<xdr:(?:twoCellAnchor|oneCellAnchor)[\s\S]*?<\/xdr:(?:twoCellAnchor|oneCellAnchor)>/g)) {
    const from = a[0].match(/<xdr:from><xdr:col>(\d+)<\/xdr:col><xdr:colOff>(\d+)<\/xdr:colOff>/), id = a[0].match(/r:embed="([^"]+)"/)?.[1];
    const target = id && rels.match(new RegExp(`Id="${id}"[^>]*Target="([^"]+)"`))?.[1];
    if (from && target) pics.push({ col: +from[1], off: +from[2], path: "xl/" + target.replace(/^\.\.\//, "") });
  }
  pics.sort((a, b) => a.col - b.col || a.off - b.off);
  return Promise.all(pics.slice(0, 3).map(async (p) => {
    const f = z.file(p.path), ext = p.path.split(".").pop()?.toLowerCase();
    return f ? new Blob([await f.async("arraybuffer")], { type: ext === "png" ? "image/png" : "image/jpeg" }) : null;
  }));
}
