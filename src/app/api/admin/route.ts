import { NextRequest, NextResponse } from "next/server";
import { addAkun, addSite, admin, BCP, cekIsian, cleanSite, cleanUser, data, delAkun, delSite, hashPw, setAkun, setSite } from "@/lib/akun";
import { guard, sesi } from "@/lib/auth";
import { siteKeyOf } from "@/lib/text";

// Panel admin. Semua aksi lewat POST { aksi, ... }; jawaban { ok } atau { error }.
const err = (m: string, status = 400) => NextResponse.json({ error: m }, { status });
async function onlyAdmin(req: NextRequest) {
  const d = await guard(req);
  if (d) return d;
  return (await sesi(req))?.admin ? null : err("Khusus admin", 403);
}

// GET -> { akun: [...tanpa hash], site: [...] }
export async function GET(req: NextRequest) {
  const no = await onlyAdmin(req);
  if (no) return no;
  try {
    const d = await data(true);
    return NextResponse.json({ akun: d.akun.map(({ hash: _h, ...a }) => a), site: d.site });
  } catch (e) { return err(e instanceof Error ? e.message : "Kesalahan server", 500); }
}

type Body = { aksi?: string; username?: string; nama?: string; password?: string; site?: string; id?: string };
export async function POST(req: NextRequest) {
  const no = await onlyAdmin(req);
  if (no) return no;
  const b = (await req.json().catch(() => ({}))) as Body;
  const u = cleanUser(b.username), id = String(b.id || "");
  try {
    const d = await data(true);
    const akun = d.akun.find((x) => x.username === u), site = d.site.find((x) => x.id === (b.site ?? id));
    const butuhAkun = () => (akun ? null : err("Akun tidak ditemukan", 404));
    switch (b.aksi) {
      // ----- akun -----
      case "setujui": {   // sekalian menyetujui site barunya kalau masih menunggu
        if (!akun) return butuhAkun()!;
        const st = d.site.find((x) => x.id === akun.site);
        if (st?.status === "menunggu") await setSite(st.id, { status: "aktif" });
        await setAkun(u, { status: "aktif" });
        break;
      }
      case "hapus": {     // juga dipakai untuk menolak pendaftaran; site baru yang ikut menunggu ikut dihapus
        if (!akun) return butuhAkun()!;
        await delAkun(u);
        const st = d.site.find((x) => x.id === akun.site);
        if (st?.status === "menunggu" && !d.akun.some((x) => x.site === st.id && x.username !== u)) await delSite(st.id);
        break;
      }
      case "tambah": {
        const nama = String(b.nama || "").replace(/\s+/g, " ").trim(), pw = String(b.password || "");
        const bad = cekIsian(nama, u, pw);
        if (bad) return err(bad);
        if (u === admin().username || akun) return err("Username sudah dipakai", 409);
        if (!site || site.status !== "aktif") return err("Pilih site yang aktif");
        await addAkun({ username: u, nama, hash: await hashPw(pw), site: site.id, status: "aktif", pindah: null });
        break;
      }
      case "pindah": {    // admin memindah langsung, atau menyetujui permintaan pindah (site = tujuan)
        if (!akun) return butuhAkun()!;
        if (!site || site.status !== "aktif") return err("Pilih site tujuan yang aktif");
        await setAkun(u, { site: site.id, pindah: null });
        break;
      }
      case "tolakPindah":
        if (!akun) return butuhAkun()!;
        await setAkun(u, { pindah: null });
        break;
      case "sandi": {
        if (!akun) return butuhAkun()!;
        const pw = String(b.password || "");
        if (pw.length < 6 || pw.length > 100) return err("Password minimal 6 karakter");
        await setAkun(u, { hash: await hashPw(pw) });
        break;
      }
      // ----- site -----
      case "siteTambah": {
        const nama = cleanSite(b.nama), sid = siteKeyOf(nama);
        if (nama.length < 2 || !sid) return err("Nama site minimal 2 huruf");
        if (d.site.some((x) => x.id === sid)) return err("Site sudah ada", 409);
        await addSite({ id: sid, nama, status: "aktif" });
        break;
      }
      case "siteAktif":   // menyetujui site baru, atau mengaktifkan lagi site yang dinonaktifkan
      case "siteNonaktif":
        if (!site) return err("Site tidak ditemukan", 404);
        if (site.id === BCP.id && b.aksi === "siteNonaktif") return err("Site BCP tidak bisa dinonaktifkan");
        await setSite(site.id, { status: b.aksi === "siteAktif" ? "aktif" : "nonaktif" });
        break;
      case "siteHapus": {
        if (!site) return err("Site tidak ditemukan", 404);
        if (site.id === BCP.id) return err("Site BCP tidak bisa dihapus");
        const n = d.akun.filter((x) => x.site === site.id).length;
        if (n) return err(`Masih ada ${n} akun di site ini. Hapus atau pindahkan dulu, atau nonaktifkan site-nya saja.`);
        for (const a of d.akun.filter((x) => x.pindah === site.id)) await setAkun(a.username, { pindah: null });
        await delSite(site.id);
        break;
      }
      default:
        return err("Aksi tidak dikenal");
    }
    return NextResponse.json({ ok: true });
  } catch (e) { return err(e instanceof Error ? e.message : "Kesalahan server", 500); }
}
