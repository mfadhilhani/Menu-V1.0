export function saveBlob(b: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const saveFile = (f: File) => saveBlob(f, f.name);
// Buka berkas lewat menu bagikan HP (Simpan ke File, PowerPoint, WPS, Drive, WhatsApp). Tanpa menu bagikan: diunduh.
export async function shareFile(f: File, toast: (m: string) => void) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f] }); return; }
  } catch (e) { if ((e as Error).name === "AbortError") return; }
  saveFile(f);
  toast("Berkas diunduh. Buka dari folder Unduhan.");
}
export async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true; } catch { return false; }
}
export function openWa(text: string) {
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}
// Kirim gambar + teks lewat menu bagikan HP; kalau tidak didukung, gambar disimpan dan teks disalin.
export async function shareFiles(files: File[], text: string, toast: (m: string) => void) {
  // Salin tidak ditunggu: menu bagikan harus dibuka langsung dari ketukan, jeda sebelum share() bisa membuatnya ditolak HP.
  const copying = copyText(text);
  try {
    if (navigator.canShare && navigator.canShare({ files })) {
      await navigator.share({ files, text });
      toast("Dibuka. Kalau teks tidak muncul sebagai keterangan, tempel saja" + ((await copying) ? " (teks sudah disalin)." : "."));
      return;
    }
  } catch (e) { if ((e as Error).name === "AbortError") return; }
  const copied = await copying;
  files.forEach((f) => saveBlob(f, f.name));
  toast("Gambar disimpan" + (copied ? " dan teks disalin" : "") + ". Di WhatsApp: lampirkan gambar, lalu tempel teks di keterangan.");
}
// Kirim satu gambar + keterangan. true = dikirim atau dialihkan ke WhatsApp, false = dibatalkan pengguna.
export async function sendImage(blob: Blob, name: string, text: string, toast: (m: string) => void) {
  const file = new File([blob], name, { type: blob.type || "image/jpeg" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return true; }
  } catch (e) { if ((e as Error).name === "AbortError") return false; }
  saveBlob(blob, name);
  await copyText(text);
  toast("Gambar diunduh dan keterangan disalin. Buka WhatsApp, lampirkan gambar, lalu tempel keterangan.");
  openWa(text);
  return true;
}
