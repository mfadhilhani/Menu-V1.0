// Penangan GET/PUT gambar kecil di tab Sheet (logo site dan tanda tangan Form Organoleptic).
import { NextRequest, NextResponse } from "next/server";
import { guard, guardSite } from "@/lib/auth";
import { getLogo, putLogo } from "@/lib/store";

const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });
const DATA = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX = 400000; // karakter data URL (sekitar 300 KB gambar)

// Dipakai juga oleh /api/ttd: key = cara membaca kunci dari "site" ("" = tidak valid), tab = tab Sheet.
export async function getImg(req: NextRequest, key: (s: string) => string, tab?: string) {
  try {
    const site = key(req.nextUrl.searchParams.get("site") || "");
    const d = site ? await guardSite(req, site) : await guard(req);
    if (d) return d;
    if (!site) return NextResponse.json({ error: "Site belum diisi" }, { status: 400 });
    const since = Number(req.nextUrl.searchParams.get("since") || 0);
    const cur = await getLogo(site, tab);
    if (!cur) return NextResponse.json({ logo: null });
    return NextResponse.json({ logo: cur.at > since ? cur : { at: cur.at } });
  } catch (e) { return fail(e); }
}

// PUT { site, data, device }: data = data URL gambar, atau "" untuk menghapus logo.
export async function putImg(req: NextRequest, key: (s: string) => string, tab?: string) {
  const d = await guard(req);
  if (d) return d;
  try {
    const raw = await req.text();
    if (raw.length > MAX + 1000) return NextResponse.json({ error: "Logo terlalu besar" }, { status: 413 });
    const b = JSON.parse(raw) as { site?: string; data?: string; device?: string };
    const site = key(String(b.site || "")), data = String(b.data || "");
    if (!site || (data && (data.length > MAX || !DATA.test(data)))) return NextResponse.json({ error: "Logo tidak valid" }, { status: 400 });
    const no = await guardSite(req, site);
    if (no) return no;
    const r = await putLogo(site, data, String(b.device || "").slice(0, 30), tab);
    return NextResponse.json({ ok: true, at: r.at });
  } catch (e) { return fail(e); }
}
