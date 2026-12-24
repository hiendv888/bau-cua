-- Implements: FR-LEDG-007, FR-SESS-010, FR-SESS-011, FR-BET-008 — chủ xới là nhà cái thật (INPUT 2026-12-24):
-- ăn cược thua, trả thưởng bằng xu của mình; tự chuyển chủ xới khi hết xu hoặc 2 phút không thao tác.

-- Ledger của chủ xới: HOST_COLLECT (+ cược thua), HOST_PAYOUT (− phần thưởng trả người thắng).
ALTER TYPE "LedgerType" ADD VALUE IF NOT EXISTS 'HOST_COLLECT';
ALTER TYPE "LedgerType" ADD VALUE IF NOT EXISTS 'HOST_PAYOUT';
-- Dấu theo loại; so bằng text vì giá trị enum mới chưa dùng được trong cùng transaction.
ALTER TABLE "coin_transactions" DROP CONSTRAINT "coin_transactions_sign";
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_sign" CHECK (
  (("type")::text IN ('BET', 'HOST_PAYOUT') AND "amount" < 0) OR (("type")::text NOT IN ('BET', 'HOST_PAYOUT') AND "amount" > 0)
);

-- Lý do chuyển chủ xới tự động.
ALTER TYPE "HostTransferReason" ADD VALUE IF NOT EXISTS 'IDLE';
ALTER TYPE "HostTransferReason" ADD VALUE IF NOT EXISTS 'ZERO_BALANCE';

-- Nhà cái của từng lượt (= chủ xới lúc mở lượt; không đổi trong lượt).
ALTER TABLE "game_rounds" ADD COLUMN "banker_player_id" UUID;
UPDATE "game_rounds" SET "banker_player_id" = "started_by_id" WHERE "banker_player_id" IS NULL;
ALTER TABLE "game_rounds" ALTER COLUMN "banker_player_id" SET NOT NULL;
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_banker_player_id_fkey"
  FOREIGN KEY ("banker_player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Mốc thao tác gần nhất của chủ xới (hạn 2 phút tính từ đây).
ALTER TABLE "game_sessions" ADD COLUMN "host_action_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
