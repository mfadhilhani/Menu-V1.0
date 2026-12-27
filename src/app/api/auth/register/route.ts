import { NextRequest, NextResponse } from "next/server";
import { admin, cekIsian, cleanUser, data, hashPw, siteUntuk, addAkun } from "@/lib/akun";
import { belumSiap, noteTry, SETUP, tooMany } from "@/lib/auth";

const fail = (e: unknown) => NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });

// GET -> daftar site aktif untuk pilihan saat mendaftar (nama saja).
export async function GET() {
  if (belumSiap()) return NextResponse.json({ sites: [], error: SETUP });
  try {
    return NextResponse.json({ sites: (await data()).site.filter((x) => x.status === "aktif").map(({ id, nama }) => ({ id, nama })) });
  } catch (e) { return fail(e); }
}

// POST { nama, username, password, site?: id, siteBaru?: nama }: akun baru berstatus "menunggu" sampai disetujui admin.
// siteBaru = nama site yang belum ada; site itu juga menunggu persetujuan.
export async function POST(req: NextRequest) {
  if (belumSiap()) return NextResponse.json({ error: SETUP }, { status: 500 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (tooMany("reg|" + ip, 20)) return NextResponse.json({ error: "Terlalu banyak pendaftaran, coba lagi 10 menit lagi" }, { status: 429 });
  noteTry("reg|" + ip);
  const b = (await req.json().catch(() => ({}))) as { nama?: string; username?: string; password?: string; site?: string; siteBaru?: string };
  const nama = String(b.nama || "").replace(/\s+/g, " ").trim(), username = cleanUser(b.username), password = String(b.password || "");
  const bad = cekIsian(nama, username, password);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  try {
    const d = await data(true);
    if (username === admin().username || d.akun.some((x) => x.username === username)) return NextResponse.json({ error: "Username sudah dipakai" }, { status: 409 });
    let site: string;
    if (b.siteBaru) {
      const s = await siteUntuk(b.siteBaru);
      if (typeof s === "string") return NextResponse.json({ error: s }, { status: 400 });
      site = s.id;
    } else {
      const s = d.site.find((x) => x.id === b.site && x.status === "aktif");
      if (!s) return NextResponse.json({ error: "Pilih site" }, { status: 400 });
      site = s.id;
    }
    await addAkun({ username, nama, hash: await hashPw(password), site, status: "menunggu", pindah: null });
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
