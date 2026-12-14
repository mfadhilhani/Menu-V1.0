import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { get, put } from "@vercel/blob";
import { guard } from "@/lib/auth";

export const runtime = "nodejs";

// Gambar yang disinkronkan antar perangkat (foto poster, kolase, gambar Laporan Harian) disimpan di Vercel Blob (private).
// Nama file = hash isinya, jadi foto yang sama tidak diunggah dua kali. Dihapus otomatis TTL_DAYS hari setelah diunggah.
// Daftar "foto ini milik kotak mana" ada di draf Sheet (state.img), bukan di sini.
const H = /^[a-f0-9]{32}$/, MAX = 4_000_000, TTL_DAYS = 15;  // foto poster disimpan 7 hari setelah tanggalnya, dan tanggal bisa diisi sampai 7 hari lebih dulu
const enabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const sniff = (d: Buffer) =>
  d[0] === 0xff && d[1] === 0xd8 ? "image/jpeg"
  : d.subarray(0, 4).toString("hex") === "89504e47" ? "image/png"
  : d.subarray(0, 4).toString() === "RIFF" && d.subarray(8, 12).toString() === "WEBP" ? "image/webp" : null;
const hashOf = (d: Buffer) => createHash("sha256").update(d).digest("hex").slice(0, 32);

// GET ?info=1 -> { enabled }. GET ?h=<hash> -> gambar, atau 404 (belum ada / sudah lewat TTL).
export async function GET(req: NextRequest) {
  const d = guard(req);
  if (d) return d;
  if (req.nextUrl.searchParams.get("info")) return NextResponse.json({ enabled: enabled() });
  const h = req.nextUrl.searchParams.get("h") || "";
  if (!H.test(h)) return NextResponse.json({ error: "Kunci tidak valid" }, { status: 400 });
  if (!enabled()) return NextResponse.json({ error: "Tidak ada" }, { status: 404 });
  try {
    const r = await get(`img/${h}`, { access: "private" });
    if (!r || r.statusCode !== 200) return NextResponse.json({ error: "Tidak ada" }, { status: 404 });
    // Isi tidak pernah berubah untuk hash yang sama, jadi boleh disimpan lama di browser (hemat operasi Blob).
    return new NextResponse(r.stream, { headers: { "Content-Type": r.blob.contentType, "Cache-Control": "private, max-age=86400, immutable" } });
  } catch (e) {
    console.error("[img]", e);
    return NextResponse.json({ error: "Gagal membaca gambar" }, { status: 500 });
  }
}

// PUT ?h=<hash>, isi = file gambar (JPEG/PNG/WebP). Hash harus cocok dengan isinya.
export async function PUT(req: NextRequest) {
  const d = guard(req);
  if (d) return d;
  if (!enabled()) return NextResponse.json({ error: "Simpanan gambar di server belum diaktifkan (BLOB_READ_WRITE_TOKEN)" }, { status: 501 });
  const h = req.nextUrl.searchParams.get("h") || "";
  if (!H.test(h)) return NextResponse.json({ error: "Kunci tidak valid" }, { status: 400 });
  try {
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length > MAX) return NextResponse.json({ error: "Gambar terlalu besar" }, { status: 413 });
    const type = sniff(data);
    if (!type) return NextResponse.json({ error: "Gambar harus JPEG, PNG, atau WebP" }, { status: 400 });
    if (hashOf(data) !== h) return NextResponse.json({ error: "Isi tidak cocok dengan kunci" }, { status: 400 });
    await put(`img/${h}`, data, { access: "private", allowOverwrite: true, addRandomSuffix: false, ttlDays: TTL_DAYS, contentType: type });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[img]", e);
    return NextResponse.json({ error: "Gambar gagal disimpan di server" }, { status: 500 });
  }
}
