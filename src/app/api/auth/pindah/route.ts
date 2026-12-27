import { NextRequest, NextResponse } from "next/server";
import { data, setAkun } from "@/lib/akun";
import { guard, sesi } from "@/lib/auth";

// POST { site: id }: minta pindah ke site lain (menunggu persetujuan admin). site "" = batalkan permintaan.
export async function POST(req: NextRequest) {
  const d = await guard(req);
  if (d) return d;
  try {
    const s = (await sesi(req))!;
    if (s.admin) return NextResponse.json({ error: "Admin bisa membuka semua site" }, { status: 400 });
    const want = String(((await req.json().catch(() => ({}))) as { site?: string }).site || "");
    if (want && (want === s.site.id || !(await data(true)).site.some((x) => x.id === want && x.status === "aktif"))) {
      return NextResponse.json({ error: "Pilih site tujuan yang lain" }, { status: 400 });
    }
    await setAkun(s.username, { pindah: want || null });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });
  }
}
