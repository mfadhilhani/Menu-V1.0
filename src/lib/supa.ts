// Supabase, hanya di server: Storage untuk foto (/api/img) dan tabel akun & site (lib/akun.ts).
// Kunci rahasia tidak pernah dikirim ke browser.
const base = () => (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const key = () => process.env.SUPABASE_SECRET_KEY || "";
export const supaOn = () => !!(base() && key());
// Kunci baru (sb_secret_...) cukup di header apikey; kunci lama service_role (JWT "eyJ...") juga butuh Authorization.
export function supa(path: string, init: RequestInit = {}) {
  const k = key();
  return fetch(`${base()}/${path}`, {
    ...init,
    headers: { apikey: k, ...(k.startsWith("eyJ") ? { Authorization: `Bearer ${k}` } : {}), ...(init.headers || {}) },
    cache: "no-store",
  });
}
