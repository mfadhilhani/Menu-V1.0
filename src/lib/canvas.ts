// Penggambar poster, kartu kode warna, dan kolase (semua di canvas, sisi klien).
import { dateParts, fmt } from "./text";

export type Bmp = ImageBitmap | HTMLImageElement;
export type Meal = "Breakfast" | "Dinner";
export type SlotView = { name: string; desc: string; kkal: number | null; img: Bmp | null };
// Identitas site selain BCP. Kalau diisi: tulisan site di poster mengikuti nama ini, logo DH dihilangkan,
// dan logo yang diunggah (kalau ada) dipasang di tempatnya. Kosong (undefined/null) = desain asli BCP.
export type Brand = { site: string; logo: Bmp | null };

const srcCache = new Map<string, Promise<HTMLImageElement>>();
export function loadSrc(src: string) {
  let p = srcCache.get(src);
  if (!p) {
    p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(src)); i.src = src; });
    srcCache.set(src, p);
  }
  return p;
}
export async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load('700 56px Gaegu', "Nama"),
      document.fonts.load('700 24px "Playfair Display SC"', "NAMA"),
      document.fonts.load('400 22px "Hanken Grotesk"', "Deskripsi"),
    ]);
  } catch { /* pakai font cadangan */ }
}

type Ctx = CanvasRenderingContext2D;
const ctx2d = (c: HTMLCanvasElement) => c.getContext("2d") as Ctx;
function wrap(X: Ctx, t: string, mw: number) {
  const L: string[] = [];
  let c = "";
  t.split(" ").forEach((w) => {
    const n = c ? c + " " + w : w;
    if (X.measureText(n).width > mw && c) { L.push(c); c = w; } else c = n;
  });
  if (c) L.push(c);
  return L;
}
function rrect(X: Ctx, x: number, y: number, w: number, h: number, r: number) {
  X.beginPath(); X.moveTo(x + r, y);
  X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r);
  X.closePath();
}
const fit = (X: Ctx, t: string, font: (fs: number) => string, fs: number, max: number, min: number, step: number) => {
  X.font = font(fs);
  while (X.measureText(t).width > max && fs > min) { fs -= step; X.font = font(fs); }
};
const wOf = (b: Bmp) => ("naturalWidth" in b ? b.naturalWidth : b.width);
const hOf = (b: Bmp) => ("naturalHeight" in b ? b.naturalHeight : b.height);
export const blobOf = (c: HTMLCanvasElement, type = "image/png", q?: number) => new Promise<Blob>((r) => c.toBlob((b) => r(b as Blob), type, q));

// ---------- identitas site (selain BCP) ----------
// Posisi kotak logo DH di tiap gambar template (piksel gambar asli) dan warna latar di sekitarnya.
type Box = { x: number; y: number; w: number; h: number; bg: string; pad: number };
const LOGO_BOX: Record<"breakfast" | "dinner" | "kartu" | "video", Box> = {
  breakfast: { x: 1060, y: 26, w: 276, h: 278, bg: "#FFFFFF", pad: 16 },
  dinner: { x: 1256, y: 25, w: 125, h: 129, bg: "#FEECE0", pad: 8 },
  kartu: { x: 1434, y: 43, w: 254, h: 263, bg: "#FFFFF3", pad: 16 },
  video: { x: 1642, y: 50, w: 219, h: 226, bg: "#FFFFF3", pad: 14 },
};
function contain(X: Ctx, img: Bmp, x: number, y: number, w: number, h: number) {
  const k = Math.min(w / wOf(img), h / hOf(img)), dw = wOf(img) * k, dh = hOf(img) * k;
  X.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
// Tutup logo DH. Tanpa logo pengganti kotaknya diwarnai seperti latar; dengan logo, kotak putih + logo di tengah.
function swapLogo(X: Ctx, b: Brand, box: Box) {
  X.save();
  X.fillStyle = b.logo ? "#FFFFFF" : box.bg;
  X.fillRect(box.x, box.y, box.w, box.h);
  if (b.logo) { X.imageSmoothingQuality = "high"; contain(X, b.logo, box.x + box.pad, box.y + box.pad, box.w - box.pad * 2, box.h - box.pad * 2); }
  X.restore();
}
const siteLabel = (b: Brand) => b.site.trim() || "-";
// Poster Breakfast: "Kantin BCP" di bawah tulisan Menu diganti "Site <nama>".
function brandBreakfast(X: Ctx, b: Brand) {
  swapLogo(X, b, LOGO_BOX.breakfast);
  X.save();
  X.fillStyle = "#FFFFFF"; X.fillRect(236, 528, 388, 86);
  const t = "Site " + siteLabel(b);
  X.fillStyle = "#000"; X.textAlign = "center"; X.textBaseline = "middle";
  fit(X, t, (fs) => `700 ${fs}px ${PFONT}`, 88, 520, 36, 2);
  X.fillText(t, 415, 572);
  X.restore();
}
// Poster Dinner: hiasan "Site BCP" di kiri atas diganti hiasan serupa dengan nama site.
function brandDinner(X: Ctx, b: Brand) {
  swapLogo(X, b, LOGO_BOX.dinner);
  X.save();
  X.fillStyle = "#FEECE0"; X.fillRect(151, 98, 345, 206);
  X.fillStyle = "#F7941D";
  [[-48, -42, 52], [46, -46, 50], [-42, 46, 50], [48, 42, 52], [0, 0, 50]].forEach(([dx, dy, r]) => { X.beginPath(); X.arc(258 + dx, 195 + dy, r, 0, Math.PI * 2); X.fill(); });
  X.translate(352, 204); X.rotate((-9 * Math.PI) / 180);
  X.fillStyle = IND; X.textAlign = "center"; X.textBaseline = "middle";
  X.font = `700 46px ${TF}`; X.fillText("Site", 0, -36);
  const nm = siteLabel(b);
  fit(X, nm, (fs) => `700 ${fs}px ${TF}`, 66, 280, 22, 2);
  X.fillText(nm, 0, 24);
  X.restore();
}

// ---------- poster ----------
const SL4 = [{ cx: 992, cy: 650.5, tx: 999, ty: 891.5 }, { cx: 415, cy: 935, tx: 425.5, ty: 1166.5 }, { cx: 1082.5, cy: 1309, tx: 1035, ty: 1553.5 }, { cx: 425.5, cy: 1499, tx: 429.5, ty: 1762.5 }];
const SL6 = [
  { x: 193, y: 637, w: 323, h: 457, nx: 353.5, ny: 466.5, dx: 353.5, dy: 533 },
  { x: 549, y: 493, w: 322, h: 456, nx: 705.5, ny: 1089.5, dx: 706.5, dy: 982 },
  { x: 914, y: 629, w: 322, h: 457, nx: 1061.5, ny: 466.5, dx: 1069.5, dy: 527 },
  { x: 190, y: 1371, w: 322, h: 456, nx: 361, ny: 1191.5, dx: 352, dy: 1241 },
  { x: 549, y: 1191, w: 322, h: 457, nx: 714, ny: 1818.5, dx: 710.5, dy: 1682 },
  { x: 902, y: 1374, w: 322, h: 457, nx: 1068, ny: 1187.5, dx: 1067.5, dy: 1254 },
];
export const SLOT_COUNT: Record<Meal, number> = { Breakfast: SL4.length, Dinner: SL6.length };
export const EXTRA_MAX = 2;

// ---------- menu extra: poster memanjang ke bawah ----------
// Menu di luar SLOT_COUNT (maksimal EXTRA_MAX) ditaruh di bagian tambahan di bawah poster.
// Breakfast: gambar dipotong di y=1800 (di bawah lingkaran 4). Tepi kiri/kanan (pusaran dan gelombang kuning) diperpanjang
// dengan memantulkan baris-baris tepat di atas potongan, bagian tengah putih, lalu lingkaran 3-4 disalin ke bawah sebagai lingkaran 5-6.
const BF_CUT = 1800, BF_EDGE_L = 150, BF_EDGE_R = 1180;
const BF_BAND = [0, 620, 800];                 // tinggi tambahan menurut jumlah menu extra (kelipatan 4 supaya pantulan rapi)
const BF_EXTRA = [                              // src = bagian template yang disalin; dx, dy = geseran
  { src: { x: 780, y: 1015, w: 560, h: 510 }, dx: -80, dy: 800, cx: 1082.5, cy: 1309, tx: 1035, ty: 1553.5 },
  { src: { x: 190, y: 1280, w: 610, h: 465 }, dx: 0, dy: 800, cx: 425.5, cy: 1499, tx: 429.5, ty: 1762.5 },
];
// Dinner: dua garis potong bersih (y=1145 dan y=1860, tanpa gambar apa pun) mengapit baris menu bawah; barisnya disalin
// ke bawah sebagai baris ketiga. Menu 7 = ujung kiri, 8 = ujung kanan, tengahnya tulisan "Selamat menikmati".
// Kotak yang tidak dipakai ditutup warna latar.
const DN_TOP = 1145, DN_END = 1860, DN_SHIFT = DN_END - DN_TOP, DN_BG = "#FEECE0";
function composeBreakfast(X: Ctx, bg: HTMLImageElement, n: number) {
  const W = bg.naturalWidth, H = bg.naturalHeight, D = BF_BAND[n];
  X.drawImage(bg, 0, 0, W, BF_CUT, 0, 0, W, BF_CUT);
  X.drawImage(bg, 0, BF_CUT, W, H - BF_CUT, 0, BF_CUT + D, W, H - BF_CUT);
  X.fillStyle = "#FFFFFF"; X.fillRect(0, BF_CUT, W, D);
  const S = D / 4;
  for (let k = 0; k < D; k++) {
    const p = k % (2 * S), src = BF_CUT - 1 - (p < S ? p : 2 * S - 1 - p);
    X.drawImage(bg, 0, src, BF_EDGE_L, 1, 0, BF_CUT + k, BF_EDGE_L, 1);
    X.drawImage(bg, BF_EDGE_R, src, W - BF_EDGE_R, 1, BF_EDGE_R, BF_CUT + k, W - BF_EDGE_R, 1);
  }
  BF_EXTRA.slice(0, n).forEach((e) => X.drawImage(bg, e.src.x, e.src.y, e.src.w, e.src.h, e.src.x + e.dx, e.src.y + e.dy, e.src.w, e.src.h));
}
function composeDinner(X: Ctx, bg: HTMLImageElement, n: number) {
  const W = bg.naturalWidth, H = bg.naturalHeight;
  X.drawImage(bg, 0, 0, W, DN_END, 0, 0, W, DN_END);
  X.drawImage(bg, 0, DN_TOP, W, DN_SHIFT, 0, DN_END, W, DN_SHIFT);
  X.drawImage(bg, 0, DN_END, W, H - DN_END, 0, DN_END + DN_SHIFT, W, H - DN_END);
  X.fillStyle = DN_BG;
  X.fillRect(535, DN_END, 350, DN_SHIFT);                      // kolom tengah diganti tulisan
  if (n < 2) X.fillRect(890, DN_END, 370, DN_SHIFT);           // kolom kanan dipakai hanya kalau ada menu 8
}
const PFONT = '"Gaegu", "Comic Sans MS", "Chalkboard SE", cursive';
const TF = '"Playfair Display SC", Georgia, "Times New Roman", serif';
const DF = '"Hanken Grotesk", Arial, sans-serif';
const IND = "#3A3AA0";

// Tanggal di poster, mis. "Sabtu, 27 Desember 2026" (dt = YYYY-MM-DD dari Info umum).
export const posterDate = (dt: string) => { const d = dateParts(dt); return `${d.hari}, ${d.d} ${d.m} ${d.y}`; };

// label = pengganti tulisan nama waktu makan di template tema (desain asli tidak punya tulisan itu).
export async function drawPoster(cv: HTMLCanvasElement, meal: Meal, slots: SlotView[], brand?: Brand | null, tpl = 0, date = "", label = "") {
  if (meal === "Dinner" && tpl === TEMPLATE_NAMES.length) { await loadFonts(); return drawGaleri(cv, slots, brand, date, label); }
  const th = THEMES[tpl - 1];
  if (th) { await Promise.all([loadFonts(), document.fonts.load(`400 120px "Archivo Black"`, "MENU").catch(() => {})]); return drawThemed(cv, meal, slots, th, brand, date, label); }
  const [bg] = await Promise.all([loadSrc(meal === "Breakfast" ? "/assets/poster-breakfast.png" : "/assets/poster-dinner.jpg"), loadFonts()]);
  const n = Math.max(0, Math.min(EXTRA_MAX, slots.length - SLOT_COUNT[meal]));
  cv.width = bg.naturalWidth; cv.height = bg.naturalHeight + (n ? (meal === "Breakfast" ? BF_BAND[n] : DN_SHIFT) : 0);
  const X = ctx2d(cv);
  if (!n) X.drawImage(bg, 0, 0); else if (meal === "Breakfast") composeBreakfast(X, bg, n); else composeDinner(X, bg, n);
  X.imageSmoothingQuality = "high";
  if (brand) { if (meal === "Breakfast") brandBreakfast(X, brand); else brandDinner(X, brand); }
  if (date) {
    // Breakfast: di bawah "Kantin BCP". Dinner: di bawah "KANTIN", di atas garis pemisah.
    X.textAlign = "center"; X.textBaseline = "middle";
    if (meal === "Breakfast") { X.fillStyle = "#000"; fit(X, date, (fs) => `700 ${fs}px ${PFONT}`, 46, 500, 26, 2); X.fillText(date, 415, 660); }
    else { X.fillStyle = IND; fit(X, date, (fs) => `italic 700 ${fs}px ${DF}`, 34, 520, 20, 2); X.fillText(date, 965, 350); }
  }
  if (meal === "Breakfast") {
    [...SL4, ...BF_EXTRA.slice(0, n).map((e) => ({ cx: e.cx + e.dx, cy: e.cy + e.dy, tx: e.tx + e.dx, ty: e.ty + e.dy }))].forEach((s, i) => {
      const p = slots[i]; if (!p) return;
      if (p.img) {
        const d = 384, k = Math.max(d / wOf(p.img), d / hOf(p.img)), w = wOf(p.img) * k, h = hOf(p.img) * k;
        X.save(); X.beginPath(); X.arc(s.cx, s.cy, 192, 0, Math.PI * 2); X.clip();
        X.drawImage(p.img, s.cx - w / 2, s.cy - h / 2, w, h); X.restore();
      }
      const nm = p.name.trim();
      if (nm) {
        let fs = 58; X.font = `700 ${fs}px ${PFONT}`;
        while (X.measureText(nm).width > 480 && fs > 28) { fs -= 2; X.font = `700 ${fs}px ${PFONT}`; }
        X.fillStyle = "#000"; X.textAlign = "center"; X.textBaseline = "middle"; X.fillText(nm, s.tx, s.ty);
      }
    });
  } else {
    [...SL6, ...[SL6[3], SL6[5]].slice(0, n).map((s) => ({ ...s, y: s.y + DN_SHIFT, ny: s.ny + DN_SHIFT, dy: s.dy + DN_SHIFT }))].forEach((s, i) => {
      const p = slots[i]; if (!p) return;
      if (p.img) {
        const k = Math.max(s.w / wOf(p.img), s.h / hOf(p.img)), w = wOf(p.img) * k, h = hOf(p.img) * k;
        X.save(); X.beginPath(); X.rect(s.x - 3, s.y - 3, s.w + 6, s.h + 6); X.clip();
        X.drawImage(p.img, s.x + s.w / 2 - w / 2, s.y + s.h / 2 - h / 2, w, h); X.restore();
      }
      X.fillStyle = IND; X.textAlign = "center"; X.textBaseline = "middle";
      const nm = p.name.trim().toUpperCase();
      if (nm) {
        let fs = 25; X.font = `700 ${fs}px ${TF}`;
        while (X.measureText(nm).width > 290 && fs > 14) { fs--; X.font = `700 ${fs}px ${TF}`; }
        X.fillText(nm, s.nx, s.ny);
      }
      const ds = p.desc.trim();
      if (ds) {
        let fs = 22, L: string[];
        for (;;) { X.font = `400 ${fs}px ${DF}`; L = wrap(X, ds, 290); if (L.length <= 3 || fs <= 14) break; fs -= 2; }
        const lh = Math.round(fs * 1.1);
        L.slice(0, 3).forEach((t, k) => X.fillText(t, s.dx, s.dy + k * lh));
      }
    });
    if (n) {
      X.fillStyle = IND; X.textAlign = "center"; X.textBaseline = "middle";
      X.font = `italic 700 44px ${TF}`; X.fillText("Selamat", 707, 2284);
      X.fillText("menikmati", 707, 2344);
    }
  }
}

// ---------- template poster tambahan (digambar di kode) ----------
// 0 = desain asli dari desainer (bawaan). 1-3 = template grid: semua menu (termasuk extra) disusun otomatis.
type Theme = { name: string; bg: [string, string]; deco: string; accent: string; ink: string; card: string; pill: string; pillInk: string; pattern: "dots" | "waves" | "stripes" };
const THEMES: Theme[] = [
  { name: "Segar Hijau", bg: ["#EEF8EE", "#C8E6C9"], deco: "#66BB6A", accent: "#2E7D32", ink: "#1B4D20", card: "#FFFFFF", pill: "#2E7D32", pillInk: "#FFFFFF", pattern: "dots" },
  { name: "Senja Oranye", bg: ["#FFF6E9", "#FFCC80"], deco: "#FB8C00", accent: "#D84315", ink: "#4E2600", card: "#FFFFFF", pill: "#D84315", pillInk: "#FFFFFF", pattern: "waves" },
  { name: "Biru Elegan", bg: ["#0D1B3E", "#1E3A70"], deco: "#F5C542", accent: "#F5C542", ink: "#FFFFFF", card: "#172C5E", pill: "#F5C542", pillInk: "#0D1B3E", pattern: "stripes" },
];
export const TEMPLATE_NAMES = ["Desain asli (bawaan)", ...THEMES.map((t) => t.name)];
// Poster Dinner punya satu desain tambahan (hanya poster biasa, bukan kolase/video): Galeri Malam.
export const DINNER_TEMPLATES = [...TEMPLATE_NAMES, "Galeri Malam (foto & nama)"];

// ---------- Galeri Malam (Dinner) ----------
// Latar gelap hangat dengan bingkai emas, foto berbingkai lengkung, nama di bawah foto. Tanpa deskripsi dan kalori.
const GOLD = "#D9B26A", CREAM = "#F6E7C8";
function arch(X: Ctx, x: number, y: number, w: number, h: number) {
  const r = w / 2;
  X.beginPath(); X.moveTo(x, y + h); X.lineTo(x, y + r); X.arc(x + r, y + r, r, Math.PI, 0); X.lineTo(x + w, y + h); X.closePath();
}
function diamond(X: Ctx, x: number, y: number, s: number) {
  X.beginPath(); X.moveTo(x, y - s); X.lineTo(x + s, y); X.lineTo(x, y + s); X.lineTo(x - s, y); X.closePath(); X.fill();
}
const spaced = (t: string) => t.split("").join(" ");
async function drawGaleri(cv: HTMLCanvasElement, slots: SlotView[], brand: Brand | null | undefined, date: string, label: string) {
  const W = 1414, M = 86, G = 36, cols = 3, n = Math.max(slots.length, 1), rows = Math.ceil(n / cols);
  const cw = (W - 2 * M - (cols - 1) * G) / cols, ph = 470, RH = ph + 140, HEAD = date ? 600 : 550, FOOT = 220;
  cv.width = W; cv.height = HEAD + rows * RH + FOOT;
  const X = ctx2d(cv), H = cv.height;
  X.imageSmoothingQuality = "high";
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1C1411"); g.addColorStop(1, "#301C15");
  X.fillStyle = g; X.fillRect(0, 0, W, H);
  const glow = X.createRadialGradient(W / 2, 340, 30, W / 2, 340, 760);
  glow.addColorStop(0, "rgba(217,178,106,.24)"); glow.addColorStop(1, "rgba(217,178,106,0)");
  X.fillStyle = glow; X.fillRect(0, 0, W, H);
  // bingkai ganda + hiasan sudut
  X.strokeStyle = GOLD; X.fillStyle = GOLD; X.lineWidth = 3; X.strokeRect(28, 28, W - 56, H - 56);
  X.globalAlpha = 0.5; X.lineWidth = 1.5; X.strokeRect(42, 42, W - 84, H - 84); X.globalAlpha = 1;
  [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]].forEach(([x, y]) => diamond(X, x, y, 14));
  await drawLogos(X, W, brand, M, 64, 100);
  // judul
  const site = brand?.site?.trim() || "BCP", st = (/^site\b/i.test(site) ? site : `Site ${site}`).toUpperCase(), lb = (label.trim() || "Dinner").toUpperCase();
  X.textAlign = "center"; X.textBaseline = "middle";
  X.fillStyle = GOLD; X.font = `700 38px ${DF}`; X.fillText(spaced("MENU"), W / 2, 240);
  X.fillStyle = CREAM; fit(X, lb, (fs) => `700 ${fs}px ${TF}`, 136, W - 2 * M - 40, 50, 4); X.fillText(lb, W / 2, 350);
  X.fillStyle = GOLD; X.fillRect(W / 2 - 280, 437, 240, 2); X.fillRect(W / 2 + 40, 437, 240, 2); diamond(X, W / 2, 438, 11);
  fit(X, spaced(st), (fs) => `400 ${fs}px ${DF}`, 32, W - 2 * M, 18, 2); X.fillText(spaced(st), W / 2, 492);
  if (date) { X.fillStyle = CREAM; X.globalAlpha = 0.85; fit(X, date, (fs) => `italic 400 ${fs}px ${DF}`, 34, W - 2 * M, 20, 2); X.fillText(date, W / 2, 544); X.globalAlpha = 1; }
  // foto + nama
  slots.forEach((p, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), off = ((cols - inRow) * (cw + G)) / 2;
    const x = M + off + (i % cols) * (cw + G), y = HEAD + row * RH, nm = p.name.trim().toUpperCase();
    X.save(); arch(X, x, y, cw, ph); X.shadowColor = "rgba(0,0,0,.5)"; X.shadowBlur = 26; X.shadowOffsetY = 12; X.fillStyle = "#3A2A22"; X.fill(); X.restore();
    X.save(); arch(X, x, y, cw, ph); X.clip();
    if (p.img) { const k = Math.max(cw / wOf(p.img), ph / hOf(p.img)), iw = wOf(p.img) * k, ih = hOf(p.img) * k; X.drawImage(p.img, x + cw / 2 - iw / 2, y + ph / 2 - ih / 2, iw, ih); }
    else { X.fillStyle = "rgba(217,178,106,.12)"; X.fillRect(x, y, cw, ph); }
    X.restore();
    X.strokeStyle = GOLD; X.lineWidth = 4; arch(X, x, y, cw, ph); X.stroke();
    X.globalAlpha = 0.6; X.lineWidth = 2; arch(X, x - 10, y - 10, cw + 20, ph + 20); X.stroke(); X.globalAlpha = 1;
    if (!nm) return;
    X.fillStyle = CREAM; X.textAlign = "center"; X.textBaseline = "middle";
    fit(X, nm, (fs) => `700 ${fs}px ${TF}`, 36, cw, 26, 1);
    const L = X.measureText(nm).width > cw ? wrap(X, nm, cw).slice(0, 2) : [nm], ty = y + ph + (L.length > 1 ? 44 : 58);
    L.forEach((t, k) => X.fillText(t, x + cw / 2, ty + k * 36));
    X.fillStyle = GOLD; X.fillRect(x + cw / 2 - 30, ty + (L.length - 1) * 36 + 38, 60, 3);
  });
  X.fillStyle = GOLD; X.textAlign = "center"; X.textBaseline = "middle";
  X.font = `italic 700 66px ${TF}`; X.fillText("Selamat Menikmati", W / 2, H - FOOT / 2 - 14);
  const fw = X.measureText("Selamat Menikmati").width / 2 + 40;
  diamond(X, W / 2 - fw, H - FOOT / 2 - 14, 9); diamond(X, W / 2 + fw, H - FOOT / 2 - 14, 9);
}

async function drawThemed(cv: HTMLCanvasElement, meal: Meal, slots: SlotView[], th: Theme, brand?: Brand | null, date = "", label = "") {
  const bf = meal === "Breakfast", W = 1414, n = Math.max(slots.length, 1), cols = bf ? 2 : 3, rows = Math.ceil(n / cols);
  const HEAD = date ? 530 : 480, FOOT = 190, M = 60, cw = (W - 2 * M) / cols, ch = bf ? 570 : 610;
  cv.width = W; cv.height = HEAD + rows * ch + FOOT;
  const X = ctx2d(cv), H = cv.height;
  X.imageSmoothingQuality = "high";
  await themeBg(X, W, H, th, brand, M, 40, 120);
  // judul
  const site = brand?.site?.trim() || "BCP", st = /^site\b/i.test(site) ? site : `Site ${site}`;
  X.textAlign = "center"; X.textBaseline = "middle";
  X.fillStyle = th.accent; fit(X, "MENU", (fs) => `400 ${fs}px ${HEAVY}`, 180, W - 2 * M, 80, 6); X.fillText("MENU", W / 2, 250);
  const lb = (label.trim() || meal).toUpperCase();
  X.fillStyle = th.ink; fit(X, lb, (fs) => `700 ${fs}px ${TF}`, 66, W - 2 * M, 30, 2); X.fillText(lb, W / 2, 372);
  X.font = `400 40px ${DF}`; fit(X, st, (fs) => `400 ${fs}px ${DF}`, 40, W - 2 * M, 24, 2); X.fillText(st, W / 2, 432);
  if (date) { X.font = `700 38px ${DF}`; X.fillText(date, W / 2, 486); }

  slots.forEach((p, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), off = ((cols - inRow) * cw) / 2;
    const cx = M + off + (i % cols) * cw + cw / 2, top = HEAD + row * ch, nm = p.name.trim();
    if (bf) {
      const cy = top + 245, r = 205;
      X.fillStyle = th.card; X.beginPath(); X.arc(cx, cy, r + 14, 0, Math.PI * 2); X.fill();
      X.lineWidth = 8; X.strokeStyle = th.accent; X.stroke();
      X.save(); X.beginPath(); X.arc(cx, cy, r, 0, Math.PI * 2); X.clip();
      if (p.img) { const k = Math.max((2 * r) / wOf(p.img), (2 * r) / hOf(p.img)), w = wOf(p.img) * k, h = hOf(p.img) * k; X.drawImage(p.img, cx - w / 2, cy - h / 2, w, h); }
      else { X.globalAlpha = 0.2; X.fillStyle = th.deco; X.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
      X.restore();
      badge(X, cx + 150, cy - 160, i + 1, th);
      if (nm) {
        fit(X, nm, (fs) => `700 ${fs}px ${PFONT}`, 50, cw - 90, 26, 2);
        const tw = Math.min(cw - 40, X.measureText(nm).width + 70);
        X.fillStyle = th.pill; rrect(X, cx - tw / 2, top + 470, tw, 74, 37); X.fill();
        X.fillStyle = th.pillInk; X.fillText(nm, cx, top + 509);
      }
    } else {
      const w = cw - 30, x = cx - w / 2, y = top + 10, h = ch - 30;
      X.save(); X.shadowColor = "rgba(0,0,0,.18)"; X.shadowBlur = 18; X.shadowOffsetY = 6;
      X.fillStyle = th.card; rrect(X, x, y, w, h, 26); X.fill(); X.restore();
      const px = x + 16, py = y + 16, pw = w - 32, ph = 330;
      X.save(); rrect(X, px, py, pw, ph, 18); X.clip();
      if (p.img) { const k = Math.max(pw / wOf(p.img), ph / hOf(p.img)), iw = wOf(p.img) * k, ih = hOf(p.img) * k; X.drawImage(p.img, px + pw / 2 - iw / 2, py + ph / 2 - ih / 2, iw, ih); }
      else { X.globalAlpha = 0.2; X.fillStyle = th.deco; X.fillRect(px, py, pw, ph); }
      X.restore();
      badge(X, px + 44, py + 44, i + 1, th);
      X.fillStyle = th.ink; X.textAlign = "center"; X.textBaseline = "middle";
      if (nm) { const u = nm.toUpperCase(); fit(X, u, (fs) => `700 ${fs}px ${TF}`, 32, pw, 16, 1); X.fillText(u, cx, py + ph + 44); }
      const ds = p.desc.trim();
      if (ds) {
        X.font = `400 23px ${DF}`; X.globalAlpha = 0.85;
        wrap(X, ds, pw).slice(0, 4).forEach((t, k) => X.fillText(t, cx, py + ph + 96 + k * 30));
        X.globalAlpha = 1;
      }
    }
  });
  X.fillStyle = th.accent; X.textAlign = "center"; X.textBaseline = "middle";
  X.font = `italic 700 70px ${TF}`; X.fillText("Selamat Menikmati", W / 2, H - FOOT / 2 - 10);
}
// Latar tema (gradasi + pola tipis) dan logo: kiri = logo unggahan (site lain) atau logo DPS, kanan = logo DH (Site BCP).
// m = jarak tepi, top dan h = posisi dan tinggi logo.
async function themeBg(X: Ctx, W: number, H: number, th: Theme, brand: Brand | null | undefined, m: number, top: number, lh: number) {
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, th.bg[0]); g.addColorStop(1, th.bg[1]);
  X.fillStyle = g; X.fillRect(0, 0, W, H);
  X.save(); X.globalAlpha = 0.16; X.fillStyle = th.deco; X.strokeStyle = th.deco;
  if (th.pattern === "dots") { for (let y = 40; y < H; y += 90) for (let x = (y / 90) % 2 ? 85 : 40; x < W; x += 90) { X.beginPath(); X.arc(x, y, 9, 0, Math.PI * 2); X.fill(); } }
  else if (th.pattern === "waves") { X.lineWidth = 7; for (let y = 60; y < H; y += 150) { X.beginPath(); for (let x = 0; x <= W; x += 10) X.lineTo(x, y + Math.sin(x / 70) * 22); X.stroke(); } }
  else { X.lineWidth = 16; for (let x = -H; x < W; x += 130) { X.beginPath(); X.moveTo(x, 0); X.lineTo(x + H, H); X.stroke(); } }
  X.restore();
  await drawLogos(X, W, brand, m, top, lh);
}
// Logo kiri = logo unggahan (site lain) atau logo DPS, kanan = logo DH (Site BCP), masing-masing di kotak putih.
async function drawLogos(X: Ctx, W: number, brand: Brand | null | undefined, m: number, top: number, lh: number) {
  const p = lh * 0.12, r = lh * 0.15;
  const logo = brand?.logo ?? (await loadSrc("/assets/logo.jpg").catch(() => null));
  if (logo) {
    const k = Math.min((lh * 1.9) / wOf(logo), lh / hOf(logo)), w = wOf(logo) * k, h = hOf(logo) * k;
    X.fillStyle = "#FFFFFF"; rrect(X, m - p, top, w + 2 * p, h + 2 * p, r); X.fill();
    X.drawImage(logo, m, top + p, w, h);
  }
  // Site BCP: logo DH dipotong dari template Breakfast asli (bagian logonya saja).
  if (!brand) {
    const src = await loadSrc("/assets/poster-breakfast.png").catch(() => null);
    if (src) {
      const sw = 264, sh = 109, w = (sw * lh) / sh, x = W - m - w;
      X.fillStyle = "#FFFFFF"; rrect(X, x - p, top, w + 2 * p, lh + 2 * p, r); X.fill();
      X.drawImage(src, 1065, 107, sw, sh, x, top + p, w, lh);
    }
  }
}
function badge(X: Ctx, x: number, y: number, k: number, th: Theme) {
  X.fillStyle = th.accent; X.beginPath(); X.arc(x, y, 40, 0, Math.PI * 2); X.fill();
  X.fillStyle = th.pillInk; // pill dan badge memakai warna aksen yang sama
  X.font = `700 40px ${DF}`; X.textAlign = "center"; X.textBaseline = "middle"; X.fillText(String(k), x, y + 2);
}

// ---------- kartu kode warna ----------
export const level = (k: number) => (k < 100 ? "g" : k < 200 ? "y" : "r") as "g" | "y" | "r";
const COL = { g: "#00AF50", y: "#FFFF00", r: "#EE0000" };
const LBL = { g: "Makan lebih Banyak", y: "Makanlah Secukupnya", r: "Makanlah Sedikit" };
const AF = 'Arial, "Helvetica Neue", "Liberation Sans", sans-serif';
export async function colorCard(name: string, kk: number) {
  const [logo, face] = await Promise.all([loadSrc("/assets/logo.jpg"), loadSrc(`/assets/face-${level(kk)}.png`)]);
  const W = 552, H = 940, c = document.createElement("canvas"); c.width = W; c.height = H;
  const X = ctx2d(c), l = level(kk);
  X.fillStyle = COL[l]; rrect(X, 0, 0, W, H, 110); X.fill();
  X.imageSmoothingQuality = "high";
  X.drawImage(logo, (W - 124) / 2, 14, 124, 61);
  X.drawImage(face, (W - 240) / 2, 96, 240, 368);
  X.fillStyle = "#fff"; X.fillRect(8, 486, W - 16, 122);
  X.fillStyle = "#000"; X.textAlign = "center"; X.textBaseline = "middle";
  X.font = `bold 42px ${AF}`;
  const lb = wrap(X, LBL[l], W - 40);
  lb.forEach((t, i) => X.fillText(t, W / 2, 547 + (i - (lb.length - 1) / 2) * 50));
  X.fillStyle = "#fff"; X.fillRect(40, 634, W - 80, 258);
  X.fillStyle = "#000";
  X.font = `bold 42px ${AF}`; X.fillText("Nama Menu", W / 2, 676);
  X.font = `bold 40px ${AF}`;
  const nl = wrap(X, name, W - 120).slice(0, 3);
  nl.forEach((t, i) => X.fillText(t, W / 2, 740 + i * 46));
  X.fillText("100G/ " + fmt(kk) + " kkal", W / 2, 740 + nl.length * 46 + 4);
  return c;
}
export function gridSheet(cards: HTMLCanvasElement[], perRow: number, gap: number) {
  const per = Math.min(perRow, cards.length), rows = Math.ceil(cards.length / per);
  const w = cards[0].width, h = cards[0].height;
  const s = document.createElement("canvas"); s.width = gap + per * (w + gap); s.height = gap + rows * (h + gap);
  const X = ctx2d(s); X.fillStyle = "#fff"; X.fillRect(0, 0, s.width, s.height);
  cards.forEach((c, i) => X.drawImage(c, gap + (i % per) * (w + gap), gap + Math.floor(i / per) * (h + gap)));
  return s;
}

// ---------- kartu landscape + kolase ----------
const CB = { cx: 514, cy: 733.5, r: 367.5, dx: 905.5, dy: 588, dr: 153.5, bx: 162, by: 1011, bw: 719, bh: 151, rx: 1173, ry: 447, rw: 359, rh: 640 };
// tpl 0 = kartu asli dari desainer; 1-3 = tema yang sama dengan template poster (posisi isi tidak berubah).
// wide (hanya tema) = kartu 16:9 untuk video TV: latar dan logo memenuhi layar, isi kartu tetap di tengah.
export async function landscapeCard(p: SlotView, brand?: Brand | null, tpl = 0, wide = false) {
  const th = THEMES[tpl - 1], LW = th && wide ? (1240 * 16) / 9 : 1748;
  const sc = 1200 / 1748, c = document.createElement("canvas"); c.width = Math.round(LW * sc); c.height = Math.round(1240 * sc);
  const X = ctx2d(c); X.scale(sc, sc); X.imageSmoothingQuality = "high";
  if (th) {
    await themeBg(X, LW, 1240, th, brand, 60, 40, 170);
    X.translate((LW - 1748) / 2, 0);
    X.fillStyle = th.card; X.beginPath(); X.arc(CB.cx, CB.cy, CB.r + 16, 0, Math.PI * 2); X.fill();
    X.lineWidth = 10; X.strokeStyle = th.accent; X.stroke();
    if (!p.img) { X.save(); X.globalAlpha = 0.2; X.fillStyle = th.deco; X.beginPath(); X.arc(CB.cx, CB.cy, CB.r, 0, Math.PI * 2); X.fill(); X.restore(); }
  } else {
    X.drawImage(await loadSrc("/assets/kartu-landscape.jpg"), 0, 0, 1748, 1240);
    if (brand) swapLogo(X, brand, LOGO_BOX.kartu);
  }
  if (p.img) {
    const d = CB.r * 2, k = Math.max(d / wOf(p.img), d / hOf(p.img)), w = wOf(p.img) * k, h = hOf(p.img) * k;
    X.save(); X.beginPath(); X.arc(CB.cx, CB.cy, CB.r + 1.5, 0, Math.PI * 2); X.clip();
    X.drawImage(p.img, CB.cx - w / 2, CB.cy - h / 2, w, h); X.restore();
  }
  if (!th) { X.fillStyle = "#CEDEEB"; X.fillRect(CB.rx - 3, CB.ry - 3, CB.rw + 6, CB.rh + 6); }
  if (p.kkal != null) X.drawImage(await colorCard(p.name.trim() || "Nama menu", p.kkal), CB.rx, CB.ry, CB.rw, CB.rh);
  X.fillStyle = th ? th.accent : "#40421A";
  X.beginPath(); X.arc(CB.dx, CB.dy, CB.dr + 1.5, 0, Math.PI * 2); X.fill();
  if (th) X.fillStyle = th.pill;
  rrect(X, CB.bx - 1, CB.by - 1, CB.bw + 2, CB.bh + 2, 14); X.fill();
  X.fillStyle = th ? th.pillInk : "#fff"; X.textAlign = "center"; X.textBaseline = "middle";
  const kv = p.kkal != null ? fmt(p.kkal) : "-";
  let fs = 88; X.font = `bold ${fs}px ${AF}`;
  while (X.measureText(kv).width > 230 && fs > 40) { fs -= 4; X.font = `bold ${fs}px ${AF}`; }
  X.fillText(kv, CB.dx, CB.dy - 24);
  X.font = `bold 48px ${AF}`; X.fillText("kkal", CB.dx, CB.dy + 56);
  const nm = p.name.trim().toUpperCase();
  if (nm) {
    fs = 80; X.font = `bold ${fs}px ${AF}`;
    while (X.measureText(nm).width > 650 && fs > 34) { fs -= 2; X.font = `bold ${fs}px ${AF}`; }
    X.fillText(nm, CB.bx + CB.bw / 2, CB.by + CB.bh / 2 + 4);
  }
  return c;
}
// Kolase kode warna: dua kartu ke samping, sisanya ke bawah. Mengembalikan false kalau tidak ada isi.
export async function drawKolase(cv: HTMLCanvasElement, items: SlotView[], brand?: Brand | null, tpl = 0, date = "") {
  const act = items.filter((p) => p.name.trim() || p.img);
  if (!act.length) return false;
  const cards: HTMLCanvasElement[] = [];
  for (const p of act) cards.push(await landscapeCard(p, brand, tpl));
  const s = gridSheet(cards, 2, 24), top = date ? 96 : 0;   // tanggal di pita putih paling atas
  cv.width = s.width; cv.height = s.height + top;
  const X = ctx2d(cv);
  X.fillStyle = "#fff"; X.fillRect(0, 0, cv.width, top);
  X.drawImage(s, 0, top);
  if (date) { X.fillStyle = "#40421A"; X.textAlign = "center"; X.textBaseline = "middle"; fit(X, date, (fs) => `bold ${fs}px ${AF}`, 54, cv.width - 48, 24, 2); X.fillText(date, cv.width / 2, top / 2 + 12); }
  return true;
}

// ---------- frame video TV ----------
// Satu kartu landscape di tengah layar 1920x1080. Sisi kiri/kanan diisi dengan meregangkan kolom
// piksel paling tepi kartu, jadi latar menyatu dengan desain kartu (tanpa bilah hitam/putih).
export const TV_W = 1920, TV_H = 1080;
export function tvFrame(card: HTMLCanvasElement) {
  const c = document.createElement("canvas"); c.width = TV_W; c.height = TV_H;
  const X = ctx2d(c); X.imageSmoothingQuality = "high";
  const k = Math.min(TV_W / card.width, TV_H / card.height), w = Math.round(card.width * k), h = Math.round(card.height * k);
  const x = Math.round((TV_W - w) / 2), y = Math.round((TV_H - h) / 2);
  X.fillStyle = "#CEDEEB"; X.fillRect(0, 0, TV_W, TV_H);
  if (x > 0) {
    X.drawImage(card, 0, 0, 1, card.height, 0, y, x + 1, h);
    X.drawImage(card, card.width - 1, 0, 1, card.height, x + w - 1, y, TV_W - x - w + 1, h);
  }
  X.drawImage(card, x, y, w, h);
  return c;
}
// Sampul video: template "Menu" + jenis menu (tulisan tangan) + "SITE <nama>" dari Info umum.
// Penutup: gambar "Selamat Menikmati" apa adanya. Ganti file di public/assets untuk mengubah desain.
const SCRIPT = '"Ms Madi", "Snell Roundhand", "Brush Script MT", "Segoe Script", "Apple Chancery", cursive';
const HEAVY = '"Archivo Black", "Arial Black", "Helvetica Neue", Arial, sans-serif';
export async function tvCover(jenis: string, site: string, brand?: Brand | null, date = "") {
  const [bg] = await Promise.all([
    loadSrc("/assets/video-sampul.jpg"),
    document.fonts.load(`400 200px "Ms Madi"`, jenis || "Menu").catch(() => {}),
    document.fonts.load(`400 120px "Archivo Black"`, "SITE").catch(() => {}),
  ]);
  const c = document.createElement("canvas"); c.width = TV_W; c.height = TV_H;
  const X = ctx2d(c); X.imageSmoothingQuality = "high";
  X.drawImage(bg, 0, 0, TV_W, TV_H);
  if (brand) swapLogo(X, brand, LOGO_BOX.video);
  X.textAlign = "center"; X.textBaseline = "middle";
  const j = jenis.trim();
  if (j) {
    X.fillStyle = "#2A4744";
    fit(X, j, (fs) => `400 ${fs}px ${SCRIPT}`, 300, 1560, 110, 10);
    X.fillText(j, TV_W / 2, 640);
  }
  const st = ("Site " + site.trim()).toUpperCase();
  X.fillStyle = "#40421A";
  fit(X, st, (fs) => `400 ${fs}px ${HEAVY}`, 150, 1700, 60, 6);
  X.fillText(st, TV_W / 2, 955);
  if (date) { X.fillStyle = "#2A4744"; fit(X, date, (fs) => `700 ${fs}px ${AF}`, 58, 1500, 30, 2); X.fillText(date, TV_W / 2, 846); }
  return c;
}
export async function tvEnd(brand?: Brand | null) {
  const bg = await loadSrc("/assets/video-penutup.jpg");
  const c = document.createElement("canvas"); c.width = TV_W; c.height = TV_H;
  const X = ctx2d(c);
  X.drawImage(bg, 0, 0, TV_W, TV_H);
  if (brand) swapLogo(X, brand, LOGO_BOX.video);
  return c;
}
// Urutan video: sampul, kartu tiap menu (yang punya nama atau foto, sama seperti kolase), penutup.
// tpl = desain poster kode warna yang dipilih (0 = asli, 1-3 = tema): kartu, sampul dan penutup ikut desain itu.
export async function tvFrames(items: SlotView[], info: { jenis: string; site: string; date?: string; label?: string }, brand?: Brand | null, tpl = 0) {
  const th = THEMES[tpl - 1], cards: HTMLCanvasElement[] = [];
  for (const p of items.filter((p) => p.name.trim() || p.img)) cards.push(tvFrame(await landscapeCard(p, brand, tpl, !!th)));
  if (!cards.length) return [];
  if (!th) return [await tvCover(info.jenis, info.site, brand, info.date), ...cards, await tvEnd(brand)];
  return [await themedTv(th, brand, info), ...cards, await themedTv(th, brand)];
}
// Sampul (info diisi) atau penutup (info kosong) bertema: latar dan logo sama dengan kartu, tulisan memakai warna tema.
async function themedTv(th: Theme, brand: Brand | null | undefined, info?: { jenis: string; site: string; date?: string; label?: string }) {
  await document.fonts.load(`400 120px "Archivo Black"`, "MENU").catch(() => {});
  const c = document.createElement("canvas"); c.width = TV_W; c.height = TV_H;
  const X = ctx2d(c); X.imageSmoothingQuality = "high";
  await themeBg(X, TV_W, TV_H, th, brand, 80, 50, 150);
  X.textAlign = "center"; X.textBaseline = "middle";
  if (!info) {
    X.fillStyle = th.accent; fit(X, "Selamat Menikmati", (fs) => `italic 700 ${fs}px ${TF}`, 170, TV_W - 200, 60, 4);
    X.fillText("Selamat Menikmati", TV_W / 2, TV_H / 2 + 60);
    return c;
  }
  X.fillStyle = th.accent; fit(X, "MENU", (fs) => `400 ${fs}px ${HEAVY}`, 240, TV_W - 200, 80, 6); X.fillText("MENU", TV_W / 2, 360);
  X.fillStyle = th.ink;
  const lb = (info.label ?? "").trim().toUpperCase(), j = info.jenis.trim();
  if (lb) { fit(X, lb, (fs) => `700 ${fs}px ${TF}`, 110, TV_W - 200, 40, 4); X.fillText(lb, TV_W / 2, 545); }
  if (j) { fit(X, j, (fs) => `400 ${fs}px ${DF}`, 60, TV_W - 200, 28, 2); X.fillText(j, TV_W / 2, 655); }
  const st = ("Site " + info.site.trim()).toUpperCase();
  fit(X, st, (fs) => `400 ${fs}px ${DF}`, 56, TV_W - 200, 28, 2); X.fillText(st, TV_W / 2, 745);
  if (info.date) { fit(X, info.date, (fs) => `700 ${fs}px ${DF}`, 52, TV_W - 200, 24, 2); X.fillText(info.date, TV_W / 2, 835); }
  return c;
}

// ---------- kolase foto ----------
// Pengaturan satu foto di dalam kotaknya: x, y = geseran (-1..1, 0 = tengah; 1 = mentok), r = putaran (kelipatan 90°,
// 0..3 searah jarum jam), z = perbesaran (1 = pas menutup kotak, maks. 3).
export type Adj = { x: number; y: number; r: number; z: number };
export const ADJ0: Adj = { x: 0, y: 0, r: 0, z: 1 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const fixAdj = (a?: Partial<Adj> | null): Adj => ({
  x: clamp(Number(a?.x) || 0, -1, 1), y: clamp(Number(a?.y) || 0, -1, 1),
  r: (((Math.round(Number(a?.r) || 0) % 4) + 4) % 4), z: clamp(Number(a?.z) || 1, 1, 3),
});
// Skala gambar dan sisa gambar di luar kotak (ox, oy) pada tiap sisi: itulah jarak yang bisa digeser.
export function adjFit(im: Bmp, w: number, h: number, adj: Adj) {
  const odd = adj.r % 2 === 1, ew = odd ? hOf(im) : wOf(im), eh = odd ? wOf(im) : hOf(im);
  const s = Math.max(w / ew, h / eh) * adj.z;
  return { s, ox: Math.max(0, (ew * s - w) / 2), oy: Math.max(0, (eh * s - h) / 2) };
}
// Gambar foto ke kotak (x, y, w, h) dengan pengaturan geser/putar/perbesar; bagian di luar kotak dipotong.
export function drawAdj(c: Ctx, im: Bmp, x: number, y: number, w: number, h: number, a?: Adj | null) {
  const adj = fixAdj(a), { s, ox, oy } = adjFit(im, w, h, adj);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.translate(x + w / 2 + adj.x * ox, y + h / 2 + adj.y * oy);
  c.rotate((adj.r * Math.PI) / 2);
  c.imageSmoothingQuality = "high";
  c.drawImage(im, (-wOf(im) * s) / 2, (-hOf(im) * s) / 2, wOf(im) * s, hOf(im) * s);
  c.restore();
}
// Susunan kotak kolase Test Food (grid rapat, lebar 1080 px) untuk n foto.
export function tfCells(n: number) {
  const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), W = 1080, g = 4;
  const cw = (W - g * (cols - 1)) / cols;
  const h = n <= 3 ? 470 : cols === 2 ? Math.round(cw * 0.75) : Math.round((cw * 4) / 3);
  const cells: { x: number; y: number; w: number; h: number }[] = [];
  for (let r = 0, k = 0; r < rows; r++) {
    const cnt = Math.min(cols, n - k), w = (W - g * (cnt - 1)) / cnt;
    for (let j = 0; j < cnt; j++, k++) cells.push({ x: j * (w + g), y: r * (h + g), w, h });
  }
  return { W, H: rows * h + (rows - 1) * g, cells };
}
// Kolase Test Food. adjs[i] = pengaturan foto ke-i (boleh kosong).
export function drawTfCollage(cv: HTMLCanvasElement, imgs: Bmp[], adjs: (Adj | undefined)[] = []) {
  const n = imgs.length;
  if (!n) return false;
  const L = tfCells(n);
  cv.width = L.W; cv.height = L.H;
  const c = ctx2d(cv); c.fillStyle = "#111"; c.fillRect(0, 0, cv.width, cv.height);
  L.cells.forEach((b, k) => drawAdj(c, imgs[k], b.x, b.y, b.w, b.h, adjs[k]));
  return true;
}
// Kolase satu baris (laporan kalori): tinggi sama, lebar menyesuaikan.
export function drawRowCollage(cv: HTMLCanvasElement, imgs: Bmp[]) {
  if (!imgs.length) return false;
  let H = 900;
  const raw = imgs.reduce((s, b) => s + (wOf(b) * H) / hOf(b), 0);
  if (raw > 2400) H = Math.floor((H * 2400) / raw);
  const ws = imgs.map((b) => Math.round((wOf(b) * H) / hOf(b)));
  cv.width = ws.reduce((a, b) => a + b, 0); cv.height = H;
  const X = ctx2d(cv); let off = 0;
  imgs.forEach((b, i) => { X.drawImage(b, off, 0, ws[i], H); off += ws[i]; });
  return true;
}

// Kolase Gramasi Packmeal: 2 kolom x 4 baris, urutan kiri ke kanan lalu ke bawah (sama dengan urutan di teks).
// Tiap kotak: foto menutup kotak + label di bawahnya ("2 · Ayam Goreng Kremes · 77 gr"). Kotak tanpa foto abu-abu.
export function drawGramCollage(cv: HTMLCanvasElement, imgs: (Bmp | null)[], labels: string[]) {
  const n = imgs.length, cols = 2, rows = Math.ceil(n / cols), g = 4, W = 1080, cw = (W - g * (cols - 1)) / cols, ch = 540, bar = 64;
  cv.width = W; cv.height = rows * ch + (rows - 1) * g;
  const c = ctx2d(cv); c.fillStyle = "#111"; c.fillRect(0, 0, cv.width, cv.height);
  imgs.forEach((im, k) => {
    const x = (k % cols) * (cw + g), y = Math.floor(k / cols) * (ch + g);
    if (im) drawAdj(c, im, x, y, cw, ch); else { c.fillStyle = "#3a3a3a"; c.fillRect(x, y, cw, ch); }
    c.fillStyle = "rgba(0,0,0,.62)"; c.fillRect(x, y + ch - bar, cw, bar);
    c.fillStyle = "#fff"; c.font = "bold 28px system-ui, sans-serif"; c.textBaseline = "middle"; c.textAlign = "left";
    let t = labels[k] ?? "";
    while (t.length > 3 && c.measureText(t).width > cw - 28) t = t.slice(0, -2) + "…";
    c.fillText(t, x + 14, y + ch - bar / 2);
  });
  return true;
}
