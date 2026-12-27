"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { Ask } from "./Confirm";
import PwInput from "./PwInput";

type Akun = { username: string; nama: string; site: string; status: "menunggu" | "aktif"; pindah: string | null };
type Site = { id: string; nama: string; status: "menunggu" | "aktif" | "nonaktif" };
const STATUS: Record<Site["status"], string> = { menunggu: "Menunggu", aktif: "Aktif", nonaktif: "Nonaktif" };

// Panel admin: setujui/tolak pendaftaran, tambah/pindah/hapus akun, reset password, kelola site.
export default function AdminPanel({ toast, confirm, onChange }: { toast: (m: string) => void; confirm: (a: Ask) => void; onChange: () => void }) {
  const [akun, setAkun] = useState<Akun[]>([]);
  const [site, setSite] = useState<Site[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [baru, setBaru] = useState({ nama: "", username: "", password: "", site: "bcp" });
  const [siteBaru, setSiteBaru] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/admin", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error || "Gagal memuat"); return; }
    setErr(""); setAkun(j.akun || []); setSite(j.site || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const act = async (body: Record<string, string>, ok: string) => {
    setBusy(true);
    const r = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { toast(j.error || "Gagal"); return false; }
    toast(ok); await load(); onChange();
    return true;
  };
  const nm = (id: string) => site.find((s) => s.id === id)?.nama ?? id;
  const aktif = site.filter((s) => s.status === "aktif");
  const tunggu = akun.filter((a) => a.status === "menunggu"), minta = akun.filter((a) => a.status === "aktif" && a.pindah);
  const hapus = (a: Akun, tolak = false) => confirm({
    title: tolak ? `Tolak pendaftaran ${a.nama}?` : `Hapus akun ${a.nama}?`,
    body: <p>Akun <b>{a.username}</b> dihapus dan tidak bisa masuk lagi. Isian site {nm(a.site)} tidak ikut terhapus.</p>,
    actions: [{ label: tolak ? "Ya, tolak" : "Ya, hapus", kind: "d", run: () => act({ aksi: "hapus", username: a.username }, tolak ? "Pendaftaran ditolak" : "Akun dihapus") }],
  });
  const sandi = (a: Akun) => {
    const pw = window.prompt(`Password baru untuk ${a.username} (minimal 6 karakter):`);
    if (pw) act({ aksi: "sandi", username: a.username, password: pw }, "Password diganti");
  };
  const siteHapus = (s: Site) => confirm({
    title: `Hapus site ${s.nama}?`,
    body: <p>Site hilang dari daftar. Hanya bisa kalau sudah tidak ada akun di site ini. Kalau hanya ingin menghentikan sementara, pakai <b>Nonaktifkan</b>.</p>,
    actions: [{ label: "Ya, hapus site", kind: "d", run: () => act({ aksi: "siteHapus", id: s.id }, "Site dihapus") }],
  });
  const tambah = async (e: FormEvent) => {
    e.preventDefault();
    if (await act({ aksi: "tambah", ...baru }, "Akun ditambahkan")) setBaru({ nama: "", username: "", password: "", site: baru.site });
  };
  const tambahSite = async (e: FormEvent) => {
    e.preventDefault();
    if (await act({ aksi: "siteTambah", nama: siteBaru }, "Site ditambahkan")) setSiteBaru("");
  };

  return (
    <>
      <section>
        <div className="acts" style={{ marginTop: 0, justifyContent: "space-between" }}>
          <h2 style={{ margin: 0 }}>Panel admin</h2>
          <button type="button" className="mini" onClick={load} disabled={busy}>Muat ulang</button>
        </div>
        {err && <p className="err">{err}</p>}
        <h3>Menunggu persetujuan ({tunggu.length})</h3>
        {!tunggu.length && <p className="hint">Tidak ada pendaftaran baru.</p>}
        {tunggu.map((a) => {
          const st = site.find((s) => s.id === a.site);
          return (
            <div key={a.username} className="adm-row">
              <div><b>{a.nama}</b> · {a.username}<br /><span className="hint">Site {st?.nama ?? a.site}{st?.status === "menunggu" ? " (site baru, ikut disetujui)" : st?.status === "nonaktif" ? " (site nonaktif)" : ""}</span></div>
              <div className="adm-acts">
                <button type="button" className="p" disabled={busy} onClick={() => act({ aksi: "setujui", username: a.username }, `${a.nama} disetujui`)}>Setujui</button>
                <button type="button" disabled={busy} onClick={() => hapus(a, true)}>Tolak</button>
              </div>
            </div>
          );
        })}
        {!!minta.length && <h3>Minta pindah site ({minta.length})</h3>}
        {minta.map((a) => (
          <div key={a.username} className="adm-row">
            <div><b>{a.nama}</b> · {a.username}<br /><span className="hint">{nm(a.site)} → {nm(a.pindah!)}</span></div>
            <div className="adm-acts">
              <button type="button" className="p" disabled={busy} onClick={() => act({ aksi: "pindah", username: a.username, site: a.pindah! }, `${a.nama} dipindah ke ${nm(a.pindah!)}`)}>Setujui</button>
              <button type="button" disabled={busy} onClick={() => act({ aksi: "tolakPindah", username: a.username }, "Permintaan pindah ditolak")}>Tolak</button>
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2>Akun ({akun.filter((a) => a.status === "aktif").length})</h2>
        {akun.filter((a) => a.status === "aktif").map((a) => (
          <div key={a.username} className="adm-row">
            <div><b>{a.nama}</b> · {a.username}</div>
            <div className="adm-acts">
              <select aria-label={`Site ${a.username}`} value={a.site} disabled={busy} onChange={(e) => act({ aksi: "pindah", username: a.username, site: e.target.value }, `${a.nama} dipindah ke ${nm(e.target.value)}`)}>
                {site.filter((s) => s.status === "aktif" || s.id === a.site).map((s) => <option key={s.id} value={s.id}>{s.nama}{s.status !== "aktif" ? ` (${STATUS[s.status]})` : ""}</option>)}
              </select>
              <button type="button" className="mini" disabled={busy} onClick={() => sandi(a)}>Ganti password</button>
              <button type="button" className="mini" disabled={busy} onClick={() => hapus(a)}>Hapus</button>
            </div>
          </div>
        ))}
        <h3>Tambah akun</h3>
        <form onSubmit={tambah}>
          <div className="g2">
            <div><label htmlFor="ad-nama">Nama</label><input id="ad-nama" value={baru.nama} maxLength={60} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></div>
            <div><label htmlFor="ad-user">Username</label><input id="ad-user" autoCapitalize="none" spellCheck={false} value={baru.username} maxLength={30} onChange={(e) => setBaru({ ...baru, username: e.target.value })} /></div>
            <div><label htmlFor="ad-pw">Password</label><PwInput id="ad-pw" autoComplete="new-password" value={baru.password} maxLength={100} onChange={(e) => setBaru({ ...baru, password: e.target.value })} /></div>
            <div><label htmlFor="ad-site">Site</label>
              <select id="ad-site" value={baru.site} onChange={(e) => setBaru({ ...baru, site: e.target.value })}>{aktif.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}</select>
            </div>
          </div>
          <div className="acts"><button className="p" type="submit" disabled={busy || !baru.nama.trim() || !baru.username.trim() || !baru.password}>Tambah akun</button></div>
        </form>
      </section>

      <section>
        <h2>Site ({site.length})</h2>
        {site.map((s) => {
          const n = akun.filter((a) => a.site === s.id).length;
          return (
            <div key={s.id} className="adm-row">
              <div><b>{s.nama}</b> · {STATUS[s.status]}<br /><span className="hint">{n} akun{s.id === "bcp" ? " · semua menu" : " · Test Food saja"}</span></div>
              {s.id !== "bcp" && (
                <div className="adm-acts">
                  {s.status !== "aktif" && <button type="button" className="p" disabled={busy} onClick={() => act({ aksi: "siteAktif", id: s.id }, `Site ${s.nama} aktif`)}>{s.status === "menunggu" ? "Setujui" : "Aktifkan"}</button>}
                  {s.status === "aktif" && <button type="button" disabled={busy} onClick={() => act({ aksi: "siteNonaktif", id: s.id }, `Site ${s.nama} dinonaktifkan`)}>Nonaktifkan</button>}
                  <button type="button" className="mini" disabled={busy} onClick={() => siteHapus(s)}>Hapus</button>
                </div>
              )}
            </div>
          );
        })}
        <p className="hint">Site nonaktif: akunnya tidak bisa masuk, tapi akun dan isiannya tetap tersimpan sampai diaktifkan lagi.</p>
        <form onSubmit={tambahSite} className="inl">
          <input aria-label="Nama site baru" value={siteBaru} maxLength={40} placeholder="Nama site baru, mis. KM 35" onChange={(e) => setSiteBaru(e.target.value)} />
          <button type="submit" className="p" disabled={busy || siteBaru.trim().length < 2}>Tambah site</button>
        </form>
      </section>
    </>
  );
}
