import { NextRequest, NextResponse } from "next/server";
import { admin, adminOn, cekPw, cleanUser, data } from "@/lib/akun";
import { belumSiap, COOKIE, isMock, makeToken, noteTry, sesi, SETUP, tooMany } from "@/lib/auth";

const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });

// GET -> { user: null } atau { user: { username, nama, admin, site, pindah }, sites (admin: semua site aktif) }.
export async function GET(req: NextRequest) {
  if (belumSiap()) return NextResponse.json({ user: null, error: SETUP });
  try {
    const s = await sesi(req);
    if (!s) return NextResponse.json({ user: null, mock: isMock() });
    const sites = s.admin ? (await data().catch(() => null))?.site.filter((x) => x.status === "aktif") ?? [s.site] : undefined;
    return NextResponse.json({ user: s, sites, mock: isMock() });
  } catch (e) { return fail(e); }
}

// POST { username, password }: masuk. Akun harus sudah disetujui admin dan site-nya aktif.
export async function POST(req: NextRequest) {
  if (belumSiap()) return NextResponse.json({ error: SETUP }, { status: 500 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const b = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
  const u = cleanUser(b.username), pw = String(b.password || ""), tk = `${ip}|${u}`;
  if (tooMany(tk)) return NextResponse.json({ error: "Terlalu banyak percobaan gagal, coba lagi 10 menit lagi" }, { status: 429 });
  const salah = () => { noteTry(tk); return NextResponse.json({ error: "Username atau password salah" }, { status: 401 }); };
  try {
    const ad = admin();
    let ok = false;
    if (adminOn() && u === ad.username) ok = await cekPw(pw, ad.hash);
    else {
      const d = await data(true);
      const a = d.akun.find((x) => x.username === u);
      if (!(await cekPw(pw, a?.hash || ""))) return salah();
      if (a!.status !== "aktif") return NextResponse.json({ error: "Akun belum disetujui admin" }, { status: 403 });
      if (!d.site.some((x) => x.id === a!.site && x.status === "aktif")) return NextResponse.json({ error: "Site akun ini belum disetujui admin" }, { status: 403 });
      ok = true;
    }
    if (!ok) return salah();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE, makeToken(u), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86400 });
    return res;
  } catch (e) { return fail(e); }
}
