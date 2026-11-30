"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Brief, briefingText, daftarMateri, defaultBrief, MATERI_UTAMA, poinTim, sanitizeBrief, timById, TIMS } from "@/lib/briefing";
import { copyText, openWa } from "@/lib/share";
import { dateParts } from "@/lib/text";

const KEY = "tfm2_brief";
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const clean = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 160);

export default function Briefing({ toast }: { toast: (m: string) => void }) {
  const [b, setB] = useState<Brief>(() => defaultBrief());
  const [ready, setReady] = useState(false);
  const [manual, setManual] = useState<string | null>(null);   // teks yang diedit tangan (menimpa hasil susunan)
  const [pick, setPick] = useState(false);                     // panel pilih materi terbuka
  const [q, setQ] = useState("");
  const [own, setOwn] = useState("");
  const [ownA, setOwnA] = useState<Record<string, string>>({});
  const ownRef = useRef<HTMLInputElement>(null);

  useEffect(() => { try { setB(sanitizeBrief(JSON.parse(localStorage.getItem(KEY) || "null"))); } catch { /* pakai bawaan */ } setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* penyimpanan penuh */ } }, [b, ready]);

  const up = (p: Partial<Brief>) => { setB((x) => ({ ...x, ...p })); setManual(null); };
  const text = useMemo(() => briefingText(b), [b]);
  const out = manual ?? text;

  // ---- materi ----
  const semua = daftarMateri(b), sisa = semua.filter((m) => !b.materi.includes(m) && (!q.trim() || norm(m).includes(norm(q))));
  const addMateri = (m: string) => up({ materi: [...b.materi, m] });
  const addOwnMateri = () => {
    const v = clean(own); if (!v) return;
    if (b.materi.some((m) => norm(m) === norm(v))) { toast("Materi itu sudah ada"); return; }
    const known = semua.find((m) => norm(m) === norm(v)) ?? v;
    up({ materi: [...b.materi, known], custom: { ...b.custom, materi: semua.includes(known) ? b.custom.materi : [...b.custom.materi, known] } });
    setOwn(""); ownRef.current?.focus();
  };
  const moveMateri = (i: number, d: -1 | 1) => { const a = b.materi.slice(), j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; up({ materi: a }); };
  const delMateri = (i: number) => up({ materi: b.materi.filter((_, k) => k !== i) });

  // ---- alasan per tim ----
  const toggleTim = (id: string) => {
    if (b.teams.includes(id)) { const rest = { ...b.alasan }; delete rest[id]; up({ teams: b.teams.filter((t) => t !== id), alasan: rest }); }
    else up({ teams: [...b.teams, id], alasan: { ...b.alasan, [id]: poinTim(b, id) } });   // tim baru: semua poinnya terpilih, tinggal dicentang ulang
  };
  const togglePoin = (id: string, p: string) => {
    const cur = b.alasan[id] ?? [], all = poinTim(b, id);
    const next = cur.includes(p) ? cur.filter((x) => x !== p) : all.filter((x) => x === p || cur.includes(x));   // urutan poin mengikuti daftar
    up({ alasan: { ...b.alasan, [id]: next } });
  };
  const setAll = (id: string, on: boolean) => up({ alasan: { ...b.alasan, [id]: on ? poinTim(b, id) : [] } });
  const addOwnPoin = (id: string) => {
    const v = clean(ownA[id] || ""); if (!v) return;
    const all = poinTim(b, id), hit = all.find((x) => norm(x) === norm(v)) ?? v;
    const cu = all.includes(hit) ? b.custom.alasan : { ...b.custom.alasan, [id]: [...(b.custom.alasan[id] ?? []), hit] };
    const cur = b.alasan[id] ?? [];
    up({ custom: { ...b.custom, alasan: cu }, alasan: { ...b.alasan, [id]: cur.includes(hit) ? cur : [...cur, hit] } });
    setOwnA((x) => ({ ...x, [id]: "" }));
  };

  const hari = dateParts(b.date).hari;
  const reset = () => { setB(defaultBrief()); setManual(null); toast("Briefing dikembalikan ke isian awal"); };

  return (
    <section aria-labelledby="hv-br">
      <h2 id="hv-br">Daily Safety Briefing DPS</h2>
      <div className="g2">
        <div><label htmlFor="b-date">Tanggal</label><input id="b-date" type="date" value={b.date} onChange={(e) => up({ date: e.target.value })} /></div>
        <div><label htmlFor="b-hari">Hari</label><input id="b-hari" value={hari} readOnly tabIndex={-1} /></div>
      </div>
      <div className="g2">
        <div><label htmlFor="b-lok">Lokasi</label><input id="b-lok" value={b.lok} onChange={(e) => up({ lok: e.target.value })} /></div>
        <div><label htmlFor="b-fas">Fasilitator</label><input id="b-fas" value={b.fas} onChange={(e) => up({ fas: e.target.value })} /></div>
      </div>
      <div className="g1"><label htmlFor="b-tim">Tim Safety</label><input id="b-tim" value={b.tim} onChange={(e) => up({ tim: e.target.value })} /></div>

      {/* ===== Materi ===== */}
      <div className="hv-head"><h3>Materi Pembahasan</h3><span className="hv-count">{b.materi.length} dipilih</span></div>
      {b.materi.length === 0 && <p className="hint">Belum ada materi. Ketuk “Tambah materi”.</p>}
      <ol className="hv-sel">
        {b.materi.map((m, i) => (
          <li key={m}>
            <span className="hv-t">{m}</span>
            <span className="hv-ctl">
              <button type="button" aria-label={`Naikkan: ${m}`} disabled={i === 0} onClick={() => moveMateri(i, -1)}>▲</button>
              <button type="button" aria-label={`Turunkan: ${m}`} disabled={i === b.materi.length - 1} onClick={() => moveMateri(i, 1)}>▼</button>
              <button type="button" className="x" aria-label={`Hapus: ${m}`} onClick={() => delMateri(i)}>×</button>
            </span>
          </li>
        ))}
      </ol>
      <div className="acts">
        <button type="button" className="hv-add1" aria-expanded={pick} onClick={() => setPick((x) => !x)}>{pick ? "Tutup daftar materi" : "+ Tambah materi"}</button>
        {!MATERI_UTAMA.every((m) => b.materi.includes(m)) && <button type="button" onClick={() => up({ materi: [...MATERI_UTAMA, ...b.materi.filter((m) => !MATERI_UTAMA.includes(m))] })}>Pulihkan 2 materi utama</button>}
      </div>
      {pick && (
        <div className="hv-pick">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari materi…" aria-label="Cari materi" />
          <div className="hv-opts" role="list">
            {sisa.map((m) => <button type="button" role="listitem" key={m} onClick={() => addMateri(m)}><span className="plus" aria-hidden="true">＋</span>{m}</button>)}
            {sisa.length === 0 && <p className="hint">{q.trim() ? "Tidak ada materi yang cocok. Tambahkan sendiri di bawah." : "Semua materi dari daftar sudah dipilih."}</p>}
          </div>
          <div className="inl">
            <input ref={ownRef} value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Materi lain (ketik sendiri)" enterKeyHint="done" maxLength={160}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwnMateri(); } }} aria-label="Materi lain" />
            <button type="button" className="p" onClick={addOwnMateri}>Tambah</button>
          </div>
        </div>
      )}

      <div className="g1" style={{ marginTop: 14 }}><label htmlFor="b-rev">Review kerja</label><input id="b-rev" value={b.rev} onChange={(e) => up({ rev: e.target.value })} /></div>

      {/* ===== Alasan ===== */}
      <div className="hv-head"><h3>Alasan review kerja</h3><span className="hv-count">{b.teams.length} tim</span></div>
      <p className="hint" style={{ marginTop: 0 }}>Pilih tim, lalu centang poin alasan yang berlaku. Poin tiap tim sesuai Rekap Daily.</p>
      <div className="hv-chips" role="group" aria-label="Pilih tim">
        {TIMS.map((t) => (
          <button type="button" key={t.id} className={"hv-chip" + (b.teams.includes(t.id) ? " on" : "")} aria-pressed={b.teams.includes(t.id)} onClick={() => toggleTim(t.id)}>{t.nama}</button>
        ))}
      </div>
      {b.teams.map((id) => {
        const t = timById(id)!, all = poinTim(b, id), on = b.alasan[id] ?? [];
        return (
          <fieldset className="hv-team" key={id}>
            <legend>{t.judul} <span className="hv-count">{on.length}/{all.length}</span></legend>
            <div className="hv-mini">
              <button type="button" className="mini" onClick={() => setAll(id, true)}>Pilih semua</button>
              <button type="button" className="mini" onClick={() => setAll(id, false)}>Kosongkan</button>
            </div>
            {all.map((p) => (
              <label className="hv-ck" key={p}><input type="checkbox" checked={on.includes(p)} onChange={() => togglePoin(id, p)} /><span>{p}</span></label>
            ))}
            <div className="inl" style={{ marginTop: 8 }}>
              <input value={ownA[id] || ""} onChange={(e) => setOwnA((x) => ({ ...x, [id]: e.target.value }))} placeholder="Poin lain (ketik sendiri)" enterKeyHint="done" maxLength={160} aria-label={`Poin lain untuk ${t.judul}`}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwnPoin(id); } }} />
              <button type="button" onClick={() => addOwnPoin(id)}>Tambah</button>
            </div>
          </fieldset>
        );
      })}

      <div className="g1" style={{ marginTop: 14 }}><label htmlFor="b-plan">Plan kerja hari ini</label><input id="b-plan" value={b.plan} onChange={(e) => up({ plan: e.target.value })} /></div>
      <div className="g2">
        <div><label htmlFor="b-jml">Jumlah peserta (orang)</label><input id="b-jml" type="text" inputMode="numeric" pattern="[0-9]*" value={b.jml} placeholder="isi jumlah" onChange={(e) => up({ jml: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></div>
        <div><label htmlFor="b-gr">Golden Rules DPS</label><input id="b-gr" value={b.gr} onChange={(e) => up({ gr: e.target.value })} /></div>
      </div>

      <label htmlFor="b-out" style={{ marginTop: 6 }}>Hasil teks {manual !== null && <button type="button" className="lnkb" onClick={() => setManual(null)}>· diedit manual, susun ulang dari isian</button>}</label>
      <textarea id="b-out" className="hv-out" rows={16} value={out} onChange={(e) => setManual(e.target.value)} />
      <div className="acts">
        <button type="button" className="hv-wa" onClick={() => openWa(out)}>Kirim ke WhatsApp</button>
        <button type="button" onClick={async () => toast((await copyText(out)) ? "Teks disalin" : "Gagal menyalin, salin manual")}>Salin teks</button>
      </div>
      <button type="button" className="lnkb" onClick={reset}>Kembalikan ke isian awal</button>
    </section>
  );
}
