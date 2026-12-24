// Implements: FR-PLAY-001, FR-SEC-005 — chuẩn hoá và kiểm nickname.
import { describe, expect, it } from "vitest";
import { cleanNickname, isValidNickname, nicknameKey } from "@/modules/player/nickname";

describe("nickname", () => {
  it("gộp khoảng trắng, NFC, khoá không phân biệt hoa thường", () => {
    expect(cleanNickname("  Bố   Già ")).toBe("Bố Già");
    expect(nicknameKey("BỐ GIÀ")).toBe(nicknameKey("bố già"));
    expect(nicknameKey("Bó Già".normalize("NFD"))).toBe(nicknameKey("Bó Già"));
  });
  it("độ dài 2–20, chỉ chữ/số/khoảng trắng/.-_'", () => {
    expect(isValidNickname("Dev Ế")).toBe(true);
    expect(isValidNickname("A")).toBe(false);
    expect(isValidNickname("x".repeat(21))).toBe(false);
    expect(isValidNickname("<script>")).toBe(false);
    expect(isValidNickname("Cá Mập 🦈")).toBe(false);
    expect(isValidNickname("...")).toBe(false);
    expect(isValidNickname("Bố Già\u034F")).toBe(false); // ký tự vô hình
    expect(isValidNickname("Bố Gіà")).toBe(false); // і Cyrillic
    expect(isValidNickname("Đại Ca Đường Phố")).toBe(true);
  });
});
