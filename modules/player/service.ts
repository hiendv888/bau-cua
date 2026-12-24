// Implements: FR-PLAY-001, FR-PLAY-002, FR-PLAY-003 — người chơi định danh bằng tên đăng nhập (INPUT 2026-12-24): mỗi
// người tự đặt tên khi đăng nhập; tên đã có = đăng nhập lại đúng nhân vật đó (giữ số dư, lịch sử qua các ngày).
import "server-only";
import type { Db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/http/errors";
import { cryptoRandom, type RandomSource } from "@/modules/game/random";
import { AVATARS, isAvatar } from "./avatars";
import { cleanNickname, isValidNickname, nicknameKey } from "./nickname";

export type PublicPlayer = { id: string; nickname: string; avatar: string };

const PLAYER_SELECT = { id: true, nickname: true, avatar: true } as const;

/**
 * Đăng nhập bằng tên: tên chưa có → tạo người chơi mới (avatar ngẫu nhiên); tên đã có (không phân biệt hoa thường,
 * khoảng trắng thừa) → trả người chơi đó. Caller đã kiểm mật khẩu chung.
 */
export async function loginByName(
  db: Db,
  rawName: string,
  rng: RandomSource = cryptoRandom,
): Promise<{ player: PublicPlayer; created: boolean }> {
  if (!isValidNickname(rawName)) throw new AppError("INVALID_NICKNAME");
  const key = nicknameKey(rawName);
  const existing = await db.player.findUnique({ where: { nicknameKey: key }, select: PLAYER_SELECT });
  if (existing) return { player: existing, created: false };
  try {
    const player = await db.player.create({
      data: { nickname: cleanNickname(rawName), nicknameKey: key, avatar: AVATARS[rng.int(AVATARS.length)] },
      select: PLAYER_SELECT,
    });
    return { player, created: true };
  } catch (err) {
    // Hai máy cùng đăng nhập một tên mới cùng lúc: máy thua nhận bản ghi vừa tạo.
    if (isUniqueViolation(err)) {
      const again = await db.player.findUnique({ where: { nicknameKey: key }, select: PLAYER_SELECT });
      if (again) return { player: again, created: false };
    }
    throw err;
  }
}

export async function updateAvatar(db: Db, playerId: string, avatar: string): Promise<PublicPlayer> {
  if (!isAvatar(avatar)) throw new AppError("INVALID_AVATAR");
  return db.player.update({ where: { id: playerId }, data: { avatar }, select: PLAYER_SELECT });
}
