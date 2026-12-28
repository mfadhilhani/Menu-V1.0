"use client";
import { Me } from "./FoodsContext";

// Baris akun di header: siapa yang masuk, tombol Panel admin / Keluar. Pindah site hanya lewat admin.
export default function AkunBar({ me, adm, setAdm, logout }: { me: Me; adm: boolean; setAdm: (v: boolean) => void; logout: () => void }) {
  return (
    <div className="akunbar">
      <span>👤 <b>{me.nama}</b>{me.admin ? " · Admin" : ` · Site ${me.site.nama}`}</span>
      {me.admin && <button type="button" className="mini" aria-pressed={adm} onClick={() => setAdm(!adm)}>{adm ? "Tutup panel admin" : "Panel admin"}</button>}
      <button type="button" className="mini" onClick={logout}>Keluar</button>
    </div>
  );
}
