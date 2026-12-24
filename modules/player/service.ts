// Implements: FR-PLAY-001, FR-PLAY-002, FR-PLAY-003, FR-PLAY-004, FR-PLAY-005 — nhân vật toàn cục, giữ qua các ngày.
import "server-only";
import type { Db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db-errors";
import { AppError } from "@/lib/http/errors";
import { hashSecret, verifySecret } from "@/modules/auth/password";
import { cryptoRandom, type RandomSource } from "@/modules/game/random";
import { PIN_RULE, clearAttempts, consumeAttempt } from "@/modules/security/rate-limit";
import { isAvatar } from "./avatars";
import { NICKNAME_SUGGESTIONS, cleanNickname, isValidNickname, nicknameKey } from "./nickname";

export type PublicPlayer = {
  id: string;
  nickname: string;
  avatar: string;
  hasPin: boolean;
  lastSeenAt: string | null;
};

const PIN_FORMAT = /^\d{4}$/;

type PlayerRow = { id: string; nickname: string; avatar: string; pinHash: string | null; lastSeenAt: Date | null };

function toPublic(p: PlayerRow): PublicPlayer {
  return {
    id: p.id,
    nickname: p.nickname,
    avatar: p.avatar,
    hasPin: p.pinHash !== null,
    lastSeenAt: p.lastSeenAt ? p.lastSeenAt.toISOString() : null,
  };
}

const PLAYER_SELECT = { id: true, nickname: true, avatar: true, pinHash: true, lastSeenAt: true } as const;

/** Mốc PIN tính theo giây (cookie `iat` là giây) — cookie phát trước mốc này hết hiệu lực. */
function pinEpoch(now = new Date()): Date {
  return new Date(Math.floor(now.getTime() / 1000) * 1000);
}

/** Kiểm PIN có rate limit theo nhân vật (5 lần sai/15 phút). */
async function checkPin(db: Db, player: PlayerRow, pin: string | undefined): Promise<void> {
  if (!player.pinHash) return;
  if (!pin) throw new AppError("PIN_REQUIRED");
  const key = `pin:${player.id}`;
  const attempt = await consumeAttempt(db, key, PIN_RULE);
  if (!attempt.allowed) throw new AppError("RATE_LIMITED", { retryAfterSec: attempt.retryAfterSec });
  if (!(await verifySecret(pin, player.pinHash))) throw new AppError("PIN_INVALID");
  await clearAttempts(db, key);
}

export async function listPlayers(db: Db): Promise<PublicPlayer[]> {
  const rows = await db.player.findMany({
    select: PLAYER_SELECT,
    orderBy: [{ lastSeenAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
    take: 200,
  });
  return rows.map(toPublic);
}

/** Tối đa `count` gợi ý chưa có người dùng, thứ tự ngẫu nhiên. */
export async function suggestNicknames(db: Db, count = 6, rng: RandomSource = cryptoRandom): Promise<string[]> {
  const taken = new Set(
    (await db.player.findMany({ select: { nicknameKey: true } })).map((p) => p.nicknameKey),
  );
  const free = NICKNAME_SUGGESTIONS.filter((n) => !taken.has(nicknameKey(n)));
  for (let i = free.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [free[i], free[j]] = [free[j], free[i]];
  }
  return free.slice(0, count);
}

/** `create`: form tạo mới — nickname đã có thì báo trùng, không nhận lại ngầm (review #5). `claim`: chọn nhân vật có sẵn. */
export type CreateOrClaimInput = { nickname: string; avatar: string; pin?: string; mode?: "create" | "claim" };

/** Tạo nhân vật mới, hoặc nhận lại nhân vật cùng nickname (cần PIN nếu có) — A7. */
export async function createOrClaimPlayer(
  db: Db,
  input: CreateOrClaimInput,
): Promise<{ player: PublicPlayer; created: boolean }> {
  if (!isValidNickname(input.nickname)) throw new AppError("INVALID_NICKNAME");
  if (input.pin !== undefined && !PIN_FORMAT.test(input.pin)) throw new AppError("INVALID_PIN");
  const key = nicknameKey(input.nickname);

  const claim = async (): Promise<{ player: PublicPlayer; created: boolean } | null> => {
    const existing = await db.player.findUnique({ where: { nicknameKey: key }, select: PLAYER_SELECT });
    if (!existing) return null;
    if (input.mode === "create") throw new AppError("NICKNAME_TAKEN");
    await checkPin(db, existing, input.pin);
    return { player: toPublic(existing), created: false };
  };

  const claimed = await claim();
  if (claimed) return claimed;

  if (!isAvatar(input.avatar)) throw new AppError("INVALID_AVATAR");
  try {
    const created = await db.player.create({
      data: {
        nickname: cleanNickname(input.nickname),
        nicknameKey: key,
        avatar: input.avatar,
        pinHash: input.pin ? await hashSecret(input.pin) : null,
      },
      select: PLAYER_SELECT,
    });
    return { player: toPublic(created), created: true };
  } catch (err) {
    // Hai máy tạo cùng nickname đồng thời: máy thua đi nhánh nhận lại.
    if (isUniqueViolation(err)) {
      const again = await claim();
      if (again) return again;
    }
    throw err;
  }
}

export type UpdateMeInput = { avatar?: string; pin?: string; currentPin?: string; removePin?: boolean };

export async function updatePlayer(db: Db, playerId: string, input: UpdateMeInput): Promise<PublicPlayer> {
  const player = await db.player.findUnique({ where: { id: playerId }, select: PLAYER_SELECT });
  if (!player) throw new AppError("PLAYER_NOT_FOUND");
  const data: { avatar?: string; pinHash?: string | null; pinChangedAt?: Date } = {};
  if (input.avatar !== undefined) {
    if (!isAvatar(input.avatar)) throw new AppError("INVALID_AVATAR");
    data.avatar = input.avatar;
  }
  if (input.pin !== undefined || input.removePin) {
    if (input.pin !== undefined && !PIN_FORMAT.test(input.pin)) throw new AppError("INVALID_PIN");
    // Đổi hoặc xoá PIN đã có phải nhập PIN hiện tại.
    await checkPin(db, player, input.currentPin);
    data.pinHash = input.removePin ? null : await hashSecret(input.pin as string);
    data.pinChangedAt = pinEpoch();
  }
  if (Object.keys(data).length === 0) return toPublic(player);
  const updated = await db.player.update({ where: { id: playerId }, data, select: PLAYER_SELECT });
  return toPublic(updated);
}
