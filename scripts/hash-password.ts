// Implements: FR-OPS-006 — sinh hash scrypt cho mật khẩu chung để đặt vào env SHARED_LOGIN_PASSWORD_HASH.
// Dùng: npm run hash-password -- '<mật khẩu>'. Chỉ in hash, không in lại mật khẩu.
import { hashSecret } from "../modules/auth/password";

const secret = process.argv[2];
if (!secret || secret.length < 6) {
  console.error("Cách dùng: npm run hash-password -- '<mật khẩu ≥ 6 ký tự>'");
  process.exit(1);
}
hashSecret(secret).then((h) => process.stdout.write(`${h}\n`));
