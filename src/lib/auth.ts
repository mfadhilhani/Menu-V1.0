import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { admin, adminOn, BCP, data, type SiteRow } from "./akun";

export const COOKIE = "tf_auth";
const secret = () => process.env.AUTH_SECRET || (isMock() ? "dev-secret" : "");
export const isMock = () => process.env.MOCK_BACKEND === "1";

// Token cookie: <kedaluwarsa>.<username base64url>.<tanda tangan HMAC>. Hak akses (site, admin) tidak ada di token:
// dibaca dari data akun tiap permintaan, jadi akun yang dihapus atau dipindah langsung ikut (paling lambat 30 detik).
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("hex");
export function makeToken(username: string, days = 30) {
  const body = `${Date.now() + days * 86400000}.${Buffer.from(username).toString("base64url")}`;
  return `${body}.${sign(body)}`;
}
function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function tokenUser(tok?: string): string | null {
  const [e, u, s] = (tok || "").split(".");
  const exp = Number(e);
  if (!secret() || !u || !s || !Number.isFinite(exp) || exp <= Date.now() || !same(s, sign(`${e}.${u}`))) return null;
  return Buffer.from(u, "base64url").toString();
}

export type Sesi = { username: string; nama: string; admin: boolean; site: SiteRow; pindah: string | null };
// Sesi dari cookie, atau null (belum masuk / akun dihapus / belum disetujui / site tidak aktif).
export async function sesi(req: NextRequest): Promise<Sesi | null> {
  const u = tokenUser(req.cookies.get(COOKIE)?.value);
  if (!u) return null;
  const ad = admin();
  if (adminOn() && u === ad.username) return { username: u, nama: ad.nama, admin: true, site: BCP, pindah: null };
  const d = await data();
  const a = d.akun.find((x) => x.username === u && x.status === "aktif");
  const site = a && d.site.find((x) => x.id === a.site && x.status === "aktif");
  return a && site ? { username: u, nama: a.nama, admin: false, site, pindah: a.pindah } : null;
}
const belumSiap = () => (!adminOn() || !secret()) && !isMock();
const SETUP = "Login belum diatur di server: isi ADMIN_USERNAME, ADMIN_PASSWORD_HASH, dan AUTH_SECRET di Environment Variables, lalu redeploy.";

// Dipakai di setiap route yang menyentuh Sheet, foto, atau AI.
export async function guard(req: NextRequest): Promise<NextResponse | null> {
  if (belumSiap()) return NextResponse.json({ error: SETUP }, { status: 500 });
  try {
    return (await sesi(req)) ? null : NextResponse.json({ error: "login" }, { status: 401 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });
  }
}
// Kunci penyimpanan milik site sesi ini? Kunci tanda tangan: "<site>~0", Checklist: "<site> ckl~0". Admin boleh semua.
export function siteBoleh(s: Sesi, key: string) {
  if (s.admin) return true;
  const k = s.site.id;
  return key === k || key.startsWith(k + "~") || key.startsWith(k + " ckl~");
}
// guard + hanya untuk site sendiri.
export async function guardSite(req: NextRequest, key: string): Promise<NextResponse | null> {
  if (belumSiap()) return NextResponse.json({ error: SETUP }, { status: 500 });
  try {
    const s = await sesi(req);
    if (!s) return NextResponse.json({ error: "login" }, { status: 401 });
    return siteBoleh(s, key) ? null : NextResponse.json({ error: "Bukan site akun ini" }, { status: 403 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Kesalahan server" }, { status: 500 });
  }
}
export { belumSiap, SETUP };

// Pembatas sederhana (per instance server): percobaan PIN dan panggilan AI per hari.
const tries = new Map<string, { n: number; t: number }>();
// Kunci login: "<ip>|<username>" dan hanya percobaan GAGAL yang dihitung, supaya banyak orang yang masuk dari WiFi
// yang sama tidak saling memblokir. Pendaftaran: "reg|<ip>", semua percobaan dihitung.
const live = (k: string) => { const r = tries.get(k); return r && Date.now() - r.t <= 600000 ? r : null; };
export const tooMany = (k: string, max = 10) => (live(k)?.n ?? 0) >= max;
export function noteTry(k: string) { const r = live(k); if (r) r.n++; else tries.set(k, { n: 1, t: Date.now() }); }
let ai = { day: "", n: 0 };
export function aiAllowed() {
  const day = new Date().toISOString().slice(0, 10), max = Number(process.env.AI_DAILY_LIMIT || 100);
  if (ai.day !== day) ai = { day, n: 0 };
  if (ai.n >= max) return false;
  ai.n++;
  return true;
}
// Kembalikan jatah kalau panggilan AI gagal sebelum menghasilkan jawaban (sibuk, kuota, atau belum diatur).
export function aiRefund() {
  if (ai.n > 0) ai.n--;
}
