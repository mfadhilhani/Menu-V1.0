"use client";
import { InputHTMLAttributes, useState } from "react";

// Input password dengan tombol mata untuk menampilkan/menyembunyikan isian.
export default function PwInput(p: InputHTMLAttributes<HTMLInputElement>) {
  const [lihat, setLihat] = useState(false);
  const label = lihat ? "Sembunyikan password" : "Tampilkan password";
  return (
    <div className="pw">
      <input {...p} type={lihat ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      <button type="button" onClick={() => setLihat(!lihat)} aria-label={label} aria-pressed={lihat} title={label}>{lihat ? "🙈" : "👁️"}</button>
    </div>
  );
}
