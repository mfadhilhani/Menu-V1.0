// Penulis PDF minimal: satu gambar JPEG penuh per halaman. Murni (tanpa DOM) supaya bisa diuji.
export type PdfPage = { jpg: Uint8Array; w: number; h: number };

const enc = new TextEncoder();
const cat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// pw x ph = ukuran halaman dalam poin (960 x 540 = slide 16:9). Gambar diregangkan memenuhi halaman.
export function makePdf(pages: PdfPage[], pw = 960, ph = 540): Uint8Array {
  const n = pages.length, objs: Uint8Array[] = [];   // objs[i] = isi objek nomor i+1
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  objs.push(enc.encode("<< /Type /Catalog /Pages 2 0 R >>"));
  objs.push(enc.encode(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  pages.forEach((p, i) => {
    const page = 3 + i * 3, content = page + 1, img = page + 2;
    objs.push(enc.encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${img} 0 R >> >> /Contents ${content} 0 R >>`));
    const stream = `q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q`;
    objs.push(enc.encode(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`));
    objs.push(cat([
      enc.encode(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`),
      p.jpg, enc.encode("\nendstream"),
    ]));
  });
  const chunks: Uint8Array[] = [enc.encode("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n")], offs: number[] = [];
  let pos = chunks[0].length;
  objs.forEach((body, i) => {
    offs.push(pos);
    const c = cat([enc.encode(`${i + 1} 0 obj\n`), body, enc.encode("\nendobj\n")]);
    chunks.push(c); pos += c.length;
  });
  const xref = ["xref", `0 ${objs.length + 1}`, "0000000000 65535 f "];
  offs.forEach((o) => xref.push(`${String(o).padStart(10, "0")} 00000 n `));
  chunks.push(enc.encode(`${xref.join("\n")}\ntrailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${pos}\n%%EOF\n`));
  return cat(chunks);
}
