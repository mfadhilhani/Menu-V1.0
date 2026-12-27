// Membuat hash password untuk ADMIN_PASSWORD_HASH: npm run hash-password, ketik password, Enter.
// Formatnya harus sama dengan hashPw di src/lib/akun.ts ("s1$<garam>$<hasil>", scrypt 32 byte).
import { randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline";

const rl = createInterface({ input: process.stdin, output: process.stderr });
rl.question("Password: ", (pw) => {
  rl.close();
  if (pw.length < 6) { console.error("Password minimal 6 karakter"); process.exit(1); }
  const salt = randomBytes(16);
  scrypt(pw.normalize("NFKC"), salt, 32, (e, k) => {
    if (e) throw e;
    console.log(`s1$${salt.toString("base64url")}$${k.toString("base64url")}`);
  });
});
