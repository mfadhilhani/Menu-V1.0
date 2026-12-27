import { NextRequest } from "next/server";
import { getImg, putImg } from "@/lib/imgRoute";
import { siteKeyOf } from "@/lib/text";

// Logo site selain BCP (gambar kecil, dikecilkan dulu di browser). Disimpan di tab "logo" Google Sheet supaya
// muncul di semua perangkat pada site yang sama.
// GET ?site=<kunci>&since=<versi>
export const GET = (req: NextRequest) => getImg(req, siteKeyOf);
export const PUT = (req: NextRequest) => putImg(req, siteKeyOf);
