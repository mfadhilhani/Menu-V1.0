// Akun dan site (hanya di server). Disimpan di tabel Supabase "akun" dan "site" (lihat supabase/akun.sql);
// MOCK_BACKEND tanpa Supabase memakai memori server. Admin tidak ada di tabel: datang dari environment
// (ADMIN_USERNAME, ADMIN_NAME, ADMIN_PASSWORD_HASH), jadi admin tetap bisa masuk walau Supabase bermasalah
// dan tidak bisa terhapus dari panel.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { supa, supaOn } from "./supa";
import { siteKeyOf } from "./text";

export type Status = "menunggu" | "aktif";
export type SiteStatus = Status | "nonaktif";   // nonaktif: akun site itu tidak bisa masuk, data tetap ada
export type SiteRow = { id: string; nama: string; status: SiteStatus };
export type Akun = { username: string; nama: string; hash: string; site: string; status: Status; pindah: string | null };
export const BCP: SiteRow = { id: "bcp", nama: "BCP", status: "aktif" };

// ---------- password: scrypt dengan garam acak, disimpan "s1$<garam>$<hasil>" ----------
const run = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(pw.normalize("NFKC"), salt, 32, (e, k) => (e ? no(e) : ok(k))));
export async function hashPw(pw: string) {
  const salt = randomBytes(16);
  return `s1$${salt.toString("base64url")}$${(await run(pw, salt)).toString("base64url")}`;
}
export async function cekPw(pw: string, stored: string) {
  const [v, s, h] = stored.split("$");
  if (v !== "s1" || !s || !h) { await run(pw, Buffer.alloc(16)); return false; }  // tetap menghitung: lama jawaban sama
  const want = Buffer.from(h, "base64url"), got = await run(pw, Buffer.from(s, "base64url"));
  return want.length === got.length && timingSafeEqual(want, got);
}

// ---------- aturan isian ----------
export const cleanUser = (u: unknown) => String(u ?? "").trim().toLowerCase();
export function cekIsian(nama: string, username: string, password: string): string | null {
  if (nama.length < 2 || nama.length > 60) return "Nama 2-60 huruf";
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) return "Username 3-30 huruf kecil, angka, titik, garis bawah, atau tanda hubung (tanpa spasi)";
  if (password.length < 6 || password.length > 100) return "Password minimal 6 karakter";
  return null;
}
export const cleanSite = (n: unknown) => String(n ?? "").replace(/\s+/g, " ").trim().replace(/^site\s+/i, "").slice(0, 40);

export const admin = () => ({ username: cleanUser(process.env.ADMIN_USERNAME), nama: process.env.ADMIN_NAME?.trim() || "Admin", hash: process.env.ADMIN_PASSWORD_HASH || "" });
export const adminOn = () => !!(admin().username && admin().hash);

// ---------- penyimpanan ----------
const mem = globalThis as unknown as { __akun?: Akun[]; __site?: SiteRow[] };
const useMem = () => !supaOn() && process.env.MOCK_BACKEND === "1";
async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supaOn()) throw new Error("Supabase belum diatur (SUPABASE_URL / SUPABASE_SECRET_KEY)");
  const r = await supa(`rest/v1/${path}`, { ...init, headers: { "Content-Type": "application/json", Prefer: "return=minimal", ...(init.headers || {}) } });
  if (r.status === 409) throw new Error("Data sudah ada");
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const write = !!init.method && init.method !== "GET";
  return (write ? null : await r.json()) as T;
}
const enc = encodeURIComponent;
const cut = <T,>(l: T[], f: (x: T) => boolean) => { const i = l.findIndex(f); if (i >= 0) l.splice(i, 1); };

// Dibaca ulang paling lambat tiap 30 detik per instance server: akun yang dihapus/dipindah ikut berlaku dalam waktu itu.
let cache: { at: number; akun: Akun[]; site: SiteRow[] } | null = null;
const drop = () => { cache = null; };
export async function data(fresh = false): Promise<{ akun: Akun[]; site: SiteRow[] }> {
  if (useMem()) { mem.__akun ??= []; mem.__site ??= [{ ...BCP }]; return { akun: mem.__akun, site: mem.__site }; }
  if (!fresh && cache && Date.now() - cache.at < 30000) return cache;
  const [akun, site] = await Promise.all([
    rest<Akun[]>("akun?select=username,nama,hash,site,status,pindah&order=dibuat.asc"),
    rest<SiteRow[]>("site?select=id,nama,status&order=dibuat.asc"),
  ]);
  if (!site.some((x) => x.id === BCP.id)) site.unshift({ ...BCP });   // BCP selalu ada walau barisnya terhapus
  cache = { at: Date.now(), akun, site };
  return cache;
}

export async function addSite(s: SiteRow) {
  if (useMem()) { (await data()).site.push(s); return; }
  await rest("site", { method: "POST", body: JSON.stringify(s) }); drop();
}
export async function setSite(id: string, p: Partial<SiteRow>) {
  if (useMem()) { Object.assign((await data()).site.find((x) => x.id === id) ?? {}, p); return; }
  await rest(`site?id=eq.${enc(id)}`, { method: "PATCH", body: JSON.stringify(p) }); drop();
}
export async function delSite(id: string) {
  if (useMem()) { cut((await data()).site, (x) => x.id === id); return; }
  await rest(`site?id=eq.${enc(id)}`, { method: "DELETE" }); drop();
}
export async function addAkun(a: Akun) {
  if (useMem()) { (await data()).akun.push(a); return; }
  await rest("akun", { method: "POST", body: JSON.stringify(a) }); drop();
}
export async function setAkun(username: string, p: Partial<Akun>) {
  if (useMem()) { Object.assign((await data()).akun.find((x) => x.username === username) ?? {}, p); return; }
  await rest(`akun?username=eq.${enc(username)}`, { method: "PATCH", body: JSON.stringify(p) }); drop();
}
export async function delAkun(username: string) {
  if (useMem()) { cut((await data()).akun, (x) => x.username === username); return; }
  await rest(`akun?username=eq.${enc(username)}`, { method: "DELETE" }); drop();
}

// Site untuk pendaftaran: yang sudah ada (aktif atau menunggu) dipakai, nama baru jadi site "menunggu".
export async function siteUntuk(nama: string): Promise<SiteRow | string> {
  const n = cleanSite(nama), id = siteKeyOf(n);
  if (n.length < 2 || !id) return "Nama site minimal 2 huruf";
  const ada = (await data(true)).site.find((x) => x.id === id);
  if (ada?.status === "nonaktif") return "Site ini sedang dinonaktifkan admin";
  if (ada) return ada;
  const s: SiteRow = { id, nama: n, status: "menunggu" };
  await addSite(s);
  return s;
}
