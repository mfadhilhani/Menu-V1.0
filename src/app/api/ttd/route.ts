import { NextRequest } from "next/server";
import { getImg, putImg } from "@/lib/imgRoute";
import { TTD_TAB } from "@/lib/sheets";
import { siteKeyOf } from "@/lib/text";

// Tanda tangan Form Organoleptic (0 Chef, 1 HSE/Nutr., 2 PIC/PJO-PM) dan Food Sample Record (3 Pelaksana) per site, di tab "ttd" Google Sheet.
// Tidak kedaluwarsa: hanya hilang kalau dihapus dari web. site = "<nama site>~<urutan>".
const key = (s: string) => { const m = s.match(/^(.+)~([0-3])$/); const k = m ? siteKeyOf(m[1]) : ""; return k ? `${k}~${m![2]}` : ""; };
export const GET = (req: NextRequest) => getImg(req, key, TTD_TAB());
export const PUT = (req: NextRequest) => putImg(req, key, TTD_TAB());
