import { createHash } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/auth";
import { supa, supaOn } from "@/lib/supa";

export const runtime = "nodejs";

// Gambar yang disinkronkan antar perangkat (foto poster, kolase, gambar Laporan Harian) disimpan di Supabase Storage
// (bucket private). Nama file = hash isinya, jadi foto yang sama tidak menambah isi. Foto yang lebih tua dari TTL_DAYS
// dihapus server sendiri (paling sering sekali per 6 jam, setelah ada unggahan). Daftar "foto ini milik kotak mana"
// ada di draf Sheet (state.img), bukan di sini.
const H = /^[a-f0-9]{32}$/, MAX = 4_000_000, TTL_DAYS = 15;  // foto poster disimpan 7 hari setelah tanggalnya, dan tanggal bisa diisi sampai 7 hari lebih dulu
const BUCKET = () => process.env.SUPABASE_BUCKET || "foto";
const enabled = supaOn;
const sb = (path: string, init: RequestInit = {}) => supa(`storage/v1/${path}`, init);
const sniff = (d: Buffer) =>
  d[0] === 0xff && d[1] === 0xd8 ? "image/jpeg"
  : d.subarray(0, 4).toString("hex") === "89504e47" ? "image/png"
  : d.subarray(0, 4).toString() === "RIFF" && d.subarray(8, 12).toString() === "WEBP" ? "image/webp" : null;
const hashOf = (d: Buffer) => createHash("sha256").update(d).digest("hex").slice(0, 32);

// Hapus foto lama. shortcut: dicek per instance server (bukan jadwal tetap), cukup karena ada unggahan tiap hari.
let lastClean = 0;
async function clean() {
  if (Date.now() - lastClean < 6 * 3600_000) return;
  lastClean = Date.now();
  const cut = Date.now() - TTL_DAYS * 86400_000;
  for (let i = 0; i < 5; i++) {
    const r = await sb(`object/list/${BUCKET()}`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix: "img", limit: 1000, offset: 0, sortBy: { column: "created_at", order: "asc" } }) });
    if (!r.ok) { console.error("[img] list", r.status, (await r.text()).slice(0, 200)); return; }
    const items = (await r.json()) as { name: string; created_at?: string }[];
    const old = items.filter((x) => x.created_at && Date.parse(x.created_at) < cut).map((x) => `img/${x.name}`);
    if (!old.length) return;
    const d = await sb(`object/${BUCKET()}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: old }) });
    if (!d.ok) { console.error("[img] hapus", d.status, (await d.text()).slice(0, 200)); return; }
    if (old.length < items.length) return;
  }
}

// GET ?info=1 -> { enabled }. GET ?h=<hash> -> gambar, atau 404 (belum ada / sudah lewat TTL).
export async function GET(req: NextRequest) {
  const d = await guard(req);
  if (d) return d;
  if (req.nextUrl.searchParams.get("info")) return NextResponse.json({ enabled: enabled() });
  const h = req.nextUrl.searchParams.get("h") || "";
  if (!H.test(h)) return NextResponse.json({ error: "Kunci tidak valid" }, { status: 400 });
  if (!enabled()) return NextResponse.json({ error: "Tidak ada" }, { status: 404 });
  try {
    const r = await sb(`object/authenticated/${BUCKET()}/img/${h}`);
    if (!r.ok || !r.body) {
      if (r.status >= 500 || r.status === 401 || r.status === 403) console.error("[img] baca", r.status, (await r.text()).slice(0, 200));
      return NextResponse.json({ error: "Tidak ada" }, { status: 404 });
    }
    // Isi tidak pernah berubah untuk hash yang sama, jadi boleh disimpan lama di browser.
    return new NextResponse(r.body, { headers: { "Content-Type": r.headers.get("content-type") || "image/jpeg", "Cache-Control": "private, max-age=86400, immutable" } });
  } catch (e) {
    console.error("[img]", e);
    return NextResponse.json({ error: "Gagal membaca gambar" }, { status: 500 });
  }
}

// PUT ?h=<hash>, isi = file gambar (JPEG/PNG/WebP). Hash harus cocok dengan isinya.
export async function PUT(req: NextRequest) {
  const d = await guard(req);
  if (d) return d;
  if (!enabled()) return NextResponse.json({ error: "Simpanan gambar di server belum diaktifkan (SUPABASE_URL / SUPABASE_SECRET_KEY)" }, { status: 501 });
  const h = req.nextUrl.searchParams.get("h") || "";
  if (!H.test(h)) return NextResponse.json({ error: "Kunci tidak valid" }, { status: 400 });
  try {
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length > MAX) return NextResponse.json({ error: "Gambar terlalu besar" }, { status: 413 });
    const type = sniff(data);
    if (!type) return NextResponse.json({ error: "Gambar harus JPEG, PNG, atau WebP" }, { status: 400 });
    if (hashOf(data) !== h) return NextResponse.json({ error: "Isi tidak cocok dengan kunci" }, { status: 400 });
    const r = await sb(`object/${BUCKET()}/img/${h}`, { method: "POST", headers: { "Content-Type": type, "x-upsert": "true", "cache-control": "max-age=86400" }, body: new Uint8Array(data) });
    if (!r.ok) {
      console.error("[img] simpan", r.status, (await r.text()).slice(0, 200));
      return NextResponse.json({ error: "Gambar gagal disimpan di server" }, { status: 500 });
    }
    after(() => clean().catch((e) => console.error("[img] bersih", e)));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[img]", e);
    return NextResponse.json({ error: "Gambar gagal disimpan di server" }, { status: 500 });
  }
}
