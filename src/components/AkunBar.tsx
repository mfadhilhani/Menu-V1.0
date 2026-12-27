"use client";
import { useState } from "react";
import { Me, SiteInfo } from "./FoodsContext";

// Baris akun di header: siapa yang masuk, tombol Panel admin / Minta pindah site / Keluar.
export default function AkunBar({ me, adm, setAdm, logout, refreshMe, toast }: {
  me: Me; adm: boolean; setAdm: (v: boolean) => void; logout: () => void; refreshMe: () => Promise<void>; toast: (m: string) => void;
}) {
  const [sites, setSites] = useState<SiteInfo[] | null>(null);
  const [pick, setPick] = useState("");
  const minta = async (site: string) => {
    const r = await fetch("/api/auth/pindah", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ site }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(j.error || "Gagal"); return; }
    toast(site ? "Permintaan pindah dikirim ke admin" : "Permintaan pindah dibatalkan");
    setSites(null); await refreshMe();
  };
  const buka = async () => {
    const j = await fetch("/api/auth/register").then((r) => r.json()).catch(() => ({}));
    setSites(((j.sites || []) as SiteInfo[]).filter((s) => s.id !== me.site.id)); setPick("");
  };
  return (
    <div className="akunbar">
      <span>👤 <b>{me.nama}</b>{me.admin ? " · Admin" : ` · Site ${me.site.nama}`}</span>
      {me.admin && <button type="button" className="mini" aria-pressed={adm} onClick={() => setAdm(!adm)}>{adm ? "Tutup panel admin" : "Panel admin"}</button>}
      {!me.admin && !me.pindah && sites === null && <button type="button" className="mini" onClick={buka}>Pindah site</button>}
      {!me.admin && me.pindah && <span className="hint">Menunggu persetujuan pindah site · <button type="button" className="lnkb" onClick={() => minta("")}>batalkan</button></span>}
      <button type="button" className="mini" onClick={logout}>Keluar</button>
      {sites && (
        <div className="inl" style={{ width: "100%" }}>
          <select aria-label="Site tujuan" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Pilih site tujuan…</option>
            {sites.map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
          </select>
          <button type="button" className="p" disabled={!pick} onClick={() => minta(pick)}>Kirim</button>
          <button type="button" onClick={() => setSites(null)}>Batal</button>
        </div>
      )}
    </div>
  );
}
