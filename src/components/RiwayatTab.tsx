"use client";
import { useRef, useState } from "react";
import { norm, num } from "@/lib/text";
import type { Ask } from "./Confirm";
import { Food, useFoods } from "./FoodsContext";

// Satu makanan: ringkas (nama, kkal, status) dan dibuka dengan ketukan untuk diubah, supaya daftar tidak panjang di HP.
function HRow({ f, confirm }: { f: Food; confirm: (a: Ask) => void }) {
  const { patchFood, removeFood } = useFoods();
  const [k, setK] = useState(f.kkal != null ? String(f.kkal).replace(".", ",") : "");
  const [d, setD] = useState(f.deskripsi);
  const [ik, setIk] = useState(f.ikon);
  const ok = f.status === "sudah dicek", id = "h-" + f.key.replace(/\W+/g, "-");
  return (
    <details className="hr">
      <summary>
        <span className="hn">{f.ikon ? f.ikon + " " : ""}{f.nama}</span>
        <span className="hkv">{f.kkal != null ? `${String(f.kkal).replace(".", ",")} kkal` : "– kkal"}</span>
        <span className={"hb" + (ok ? " ok" : "")}>{ok ? "✓ dicek" : "belum dicek"}</span>
      </summary>
      <div className="hed">
        <div className="g2">
          <div><label htmlFor={id + "-k"}>Kalori per 100 g</label>
            <input id={id + "-k"} inputMode="decimal" placeholder="kkal" value={k} onChange={(e) => setK(e.target.value)}
              onBlur={() => { const v = num(k); if (v !== f.kkal) patchFood(f.key, { kkal: v, status: "sudah dicek" }); }} /></div>
          <div><label htmlFor={id + "-s"}>Status</label>
            <select id={id + "-s"} value={f.status || "belum dicek"} onChange={(e) => patchFood(f.key, { status: e.target.value })}>
              <option value="belum dicek">belum dicek</option>
              <option value="sudah dicek">sudah dicek</option>
            </select></div>
        </div>
        <label htmlFor={id + "-d"}>Deskripsi (maks. 14 kata)</label>
        <input id={id + "-d"} maxLength={120} placeholder="Deskripsi singkat" value={d} onChange={(e) => setD(e.target.value)}
          onBlur={() => { if (d.trim() !== f.deskripsi) patchFood(f.key, { deskripsi: d }); }} />
        <div className="g2">
          <div><label htmlFor={id + "-i"}>Ikon (emoji)</label>
            <input id={id + "-i"} maxLength={8} placeholder="mis. 🍗" value={ik} onChange={(e) => setIk(e.target.value)} onBlur={() => { if (ik.trim() !== f.ikon) patchFood(f.key, { ikon: ik.trim() }); }} /></div>
          <div className="hm">Sumber: {f.sumber || "-"}</div>
        </div>
        <div className="acts">
          <button type="button" className="d" onClick={() => confirm({
            title: `Hapus ${f.nama}?`,
            body: <p>Makanan ini dihapus dari Sheet, jadi tidak muncul lagi di saran nama menu.</p>,
            actions: [{ label: "Ya, hapus", kind: "d", run: () => { removeFood(f.key); } }],
          })}>Hapus dari Sheet</button>
        </div>
      </div>
    </details>
  );
}

export default function RiwayatTab({ toast, confirm }: { toast: (m: string) => void; confirm: (a: Ask) => void }) {
  const { foods, reload, mock } = useFoods();
  const [q, setQ] = useState("");
  const [pg, setPg] = useState(0);
  const [todo, setTodo] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const nq = norm(q);
  const list = foods.filter((f) => (!nq || f.key.includes(nq)) && (!todo || f.status !== "sudah dicek"));
  const unchecked = foods.filter((f) => f.status !== "sudah dicek").length;
  // 10 per halaman supaya tidak panjang di-scroll di HP.
  const PER = 10, pages = Math.max(1, Math.ceil(list.length / PER)), at = Math.min(pg, pages - 1);
  const go = (n: number) => { setPg(n); document.getElementById("riwayat-h")?.scrollIntoView({ block: "start" }); };

  async function importOld(f: File) {
    try {
      const o = JSON.parse(await f.text()) as Record<string, { n?: string; k?: number; d?: string; i?: string }>;
      const items = Object.values(o).filter((v) => v && typeof v.n === "string").map((v) => ({ n: v.n, k: v.k, d: v.d, i: v.i }));
      const r = await fetch("/api/foods/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      await reload();
      toast(`${j.added} makanan ditambahkan, ${j.skipped} sudah ada`);
    } catch { toast("File cadangan tidak bisa dibaca"); }
  }
  return (
    <section>
      <h2 id="riwayat-h" style={{ scrollMarginTop: 12 }}>Riwayat makanan (Google Sheets)</h2>
      {mock && <p className="hint">Mode coba: data hanya sementara di memori server dan AI berupa contoh.</p>}
      <input placeholder="Cari makanan…" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} />
      <label className="chk"><input type="checkbox" checked={todo} onChange={(e) => { setTodo(e.target.checked); setPg(0); }} /> Tampilkan yang belum dicek saja ({unchecked})</label>
      <div className="note">{foods.length} makanan{nq || todo ? `, ${list.length} ditampilkan` : ""}. Ketuk nama makanan untuk mengubah kalori, deskripsi, atau ikon.</div>
      {!list.length && <p className="hint">Tidak ada makanan yang cocok.</p>}
      <div>{list.slice(at * PER, at * PER + PER).map((f) => <HRow key={f.key + f.diubah} f={f} confirm={confirm} />)}</div>
      {pages > 1 && (
        <div className="acts" style={{ alignItems: "center", justifyContent: "space-between" }}>
          <button type="button" disabled={at === 0} onClick={() => go(at - 1)}>‹ Sebelumnya</button>
          <span aria-live="polite">Halaman {at + 1} dari {pages}</span>
          <button type="button" disabled={at >= pages - 1} onClick={() => go(at + 1)}>Berikutnya ›</button>
        </div>
      )}
      <div className="acts">
        <button type="button" onClick={() => reload().then(() => toast("Data dimuat ulang dari Sheet"))}>Muat ulang dari Sheet</button>
        <button type="button" onClick={() => file.current?.click()}>Impor cadangan lama</button>
        <input ref={file} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importOld(f); }} />
      </div>
      <p className="hint">Makanan baru dari AI masuk dengan status “belum dicek”. Ubah kalori atau deskripsi di sini (atau langsung di Sheet), lalu tandai “sudah dicek”.</p>
    </section>
  );
}
