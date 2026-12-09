"use client";
// Ketuk foto bertanda data-zoom di mana pun untuk melihatnya besar; ketuk lagi atau Esc untuk menutup.
import { useEffect, useState } from "react";

export default function Zoom() {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const click = (e: MouseEvent) => { const t = e.target; if (t instanceof HTMLImageElement && t.hasAttribute("data-zoom")) setSrc(t.src); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setSrc(null); };
    document.addEventListener("click", click); window.addEventListener("keydown", key);
    return () => { document.removeEventListener("click", click); window.removeEventListener("keydown", key); };
  }, []);
  if (!src) return null;
  return (
    <div className="zoom" role="dialog" aria-modal="true" aria-label="Foto diperbesar" onClick={() => setSrc(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Foto diperbesar" />
      <button type="button" aria-label="Tutup foto">✕</button>
    </div>
  );
}
