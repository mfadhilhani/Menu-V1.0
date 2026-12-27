// Login akun: hash password, aturan isian, token cookie, dan batas akses per site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cekIsian, cekPw, cleanSite, hashPw } from "@/lib/akun";
import { makeToken, siteBoleh, tokenUser, type Sesi } from "@/lib/auth";

test("password: hash acak, cocok hanya dengan password yang sama", async () => {
  const a = await hashPw("Rahasia#1"), b = await hashPw("Rahasia#1");
  assert.notEqual(a, b);                              // garam berbeda
  assert.ok(await cekPw("Rahasia#1", a));
  assert.ok(!(await cekPw("rahasia#1", a)));
  assert.ok(!(await cekPw("Rahasia#1", "")));         // akun tidak ada / hash kosong
  assert.ok(!(await cekPw("x", "rusak")));
});

test("script hash-password menghasilkan hash yang diterima login", async () => {
  const h = execFileSync(process.execPath, ["scripts/hash-password.mjs"], { input: "Coba-123\n", stdio: ["pipe", "pipe", "ignore"] }).toString().trim();
  assert.match(h, /^s1\$/);
  assert.ok(await cekPw("Coba-123", h));
});

test("aturan isian pendaftaran", () => {
  assert.equal(cekIsian("Budi", "budi.s", "123456"), null);
  assert.ok(cekIsian("B", "budi", "123456"));          // nama terlalu pendek
  assert.ok(cekIsian("Budi", "budi s", "123456"));     // spasi
  assert.ok(cekIsian("Budi", "budi", "12345"));        // password pendek
  assert.equal(cleanSite("  Site  KM   35 "), "KM 35");
});

test("token: username terbaca, tanda tangan rusak atau kedaluwarsa ditolak", () => {
  process.env.AUTH_SECRET = "t".repeat(40);
  const t = makeToken("budi");
  assert.equal(tokenUser(t), "budi");
  const [e, , s] = t.split(".");
  assert.equal(tokenUser(`${e}.${Buffer.from("fadhil").toString("base64url")}.${s}`), null);  // ganti username
  assert.equal(tokenUser(makeToken("budi", -1)), null);
  assert.equal(tokenUser(""), null);
});

test("akses per site: hanya site sendiri, admin semua", () => {
  const s: Sesi = { username: "budi", nama: "Budi", admin: false, site: { id: "km 35", nama: "KM 35", status: "aktif" }, pindah: null };
  assert.ok(siteBoleh(s, "km 35"));
  assert.ok(siteBoleh(s, "km 35~1"));          // tanda tangan Organoleptic
  assert.ok(siteBoleh(s, "km 35 ckl~0"));      // tanda tangan Checklist
  assert.ok(!siteBoleh(s, "bcp"));
  assert.ok(!siteBoleh(s, "km 350"));
  assert.ok(!siteBoleh(s, "bcp~0"));
  assert.ok(siteBoleh({ ...s, admin: true }, "bcp"));
});
