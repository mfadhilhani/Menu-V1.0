"use client";
import { FormEvent, useEffect, useState } from "react";
import { SiteInfo, useFoods } from "./FoodsContext";
import PwInput from "./PwInput";

// Masuk dengan username + password, atau daftar akun baru (menunggu persetujuan admin).
export default function Login() {
  const { login } = useFoods();
  const [daftar, setDaftar] = useState(false);
  const [f, setF] = useState({ nama: "", username: "", password: "", site: "", siteBaru: "" });
  const [sites, setSites] = useState<SiteInfo[]>([]);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  useEffect(() => {
    if (!daftar || sites.length) return;
    fetch("/api/auth/register").then((r) => r.json()).then((j) => setSites(j.sites || [])).catch(() => {});
  }, [daftar, sites.length]);

  async function go(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(""); setDone("");
    if (!daftar) setErr((await login(f.username, f.password)) || "");
    else {
      const baru = f.site === "__new";
      const r = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: f.nama, username: f.username, password: f.password, ...(baru ? { siteBaru: f.siteBaru } : { site: f.site }) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(j.error || "Gagal mendaftar");
      else { setDone(`Pendaftaran terkirim${baru ? ` (site baru ${f.siteBaru.trim()})` : ""}. Tunggu persetujuan admin, lalu masuk dengan username dan password tadi.`); setDaftar(false); setF((x) => ({ ...x, password: "" })); }
    }
    setBusy(false);
  }
  const ok = daftar ? f.nama.trim() && f.username.trim() && f.password && f.site && (f.site !== "__new" || f.siteBaru.trim()) : f.username.trim() && f.password;
  return (
    <section>
      <div className="subnav" role="tablist" aria-label="Masuk atau daftar">
        <button type="button" role="tab" aria-selected={!daftar} className={!daftar ? "on" : ""} onClick={() => { setDaftar(false); setErr(""); }}>Masuk</button>
        <button type="button" role="tab" aria-selected={daftar} className={daftar ? "on" : ""} onClick={() => { setDaftar(true); setErr(""); setDone(""); }}>Daftar</button>
      </div>
      <h2>{daftar ? "Daftar akun baru" : "Masuk"}</h2>
      {done && <p className="hint" role="status">{done}</p>}
      <form onSubmit={go}>
        {daftar && <><label htmlFor="l-nama">Nama</label><input id="l-nama" autoComplete="name" value={f.nama} maxLength={60} onChange={set("nama")} /></>}
        <label htmlFor="l-user">Username</label>
        <input id="l-user" autoComplete="username" autoCapitalize="none" spellCheck={false} value={f.username} maxLength={30} onChange={set("username")} />
        <label htmlFor="l-pw">Password</label>
        <PwInput id="l-pw" autoComplete={daftar ? "new-password" : "current-password"} value={f.password} maxLength={100} onChange={set("password")} />
        {daftar && (
          <>
            <label htmlFor="l-site">Site</label>
            <select id="l-site" value={f.site} onChange={set("site")}>
              <option value="">Pilih site…</option>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
              <option value="__new">Site baru… (ketik namanya)</option>
            </select>
            {f.site === "__new" && <><label htmlFor="l-sbaru">Nama site baru</label><input id="l-sbaru" value={f.siteBaru} maxLength={40} placeholder="mis. KM 35" onChange={set("siteBaru")} /></>}
            <p className="note">Username huruf kecil tanpa spasi; password minimal 6 karakter. Akun bisa dipakai setelah disetujui admin.</p>
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <div className="acts"><button className="p" type="submit" disabled={busy || !ok}>{busy ? "Memeriksa…" : daftar ? "Kirim pendaftaran" : "Masuk"}</button></div>
      </form>
    </section>
  );
}
