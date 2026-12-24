-- Implements: FR-OPS-003 — schema khởi tạo (DESIGN §2).
-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('WAITING', 'ACTIVE', 'FINISHED');

-- CreateEnum
CREATE TYPE "RoundStatus" AS ENUM ('BETTING', 'LOCKED', 'SETTLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "BetStatus" AS ENUM ('PLACED', 'CANCELLED', 'WON', 'LOST', 'REFUNDED');

-- CreateEnum
CREATE TYPE "Animal" AS ENUM ('nai', 'bau', 'ga', 'ca', 'cua', 'tom');

-- CreateEnum
CREATE TYPE "LedgerType" AS ENUM ('INITIAL', 'BET', 'BET_CANCEL', 'PAYOUT', 'REFUND');

-- CreateEnum
CREATE TYPE "HostTransferReason" AS ENUM ('CREATE', 'TRANSFER', 'CLAIM');

-- CreateTable
CREATE TABLE "players" (
    "id" UUID NOT NULL,
    "nickname" VARCHAR(20) NOT NULL,
    "nickname_key" VARCHAR(40) NOT NULL,
    "avatar" VARCHAR(16) NOT NULL,
    "pin_hash" TEXT,
    "last_seen_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_sessions" (
    "id" UUID NOT NULL,
    "game_date" DATE NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'WAITING',
    "host_player_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "started_at" TIMESTAMPTZ(3),
    "ended_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_players" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "starting_balance" INTEGER NOT NULL,
    "balance" INTEGER NOT NULL,
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_rounds" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "round_number" INTEGER NOT NULL,
    "status" "RoundStatus" NOT NULL DEFAULT 'BETTING',
    "dice" "Animal"[] DEFAULT ARRAY[]::"Animal"[],
    "started_by_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_at" TIMESTAMPTZ(3),
    "settled_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),

    CONSTRAINT "game_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bets" (
    "id" UUID NOT NULL,
    "round_id" UUID NOT NULL,
    "session_player_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "animal" "Animal" NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" "BetStatus" NOT NULL DEFAULT 'PLACED',
    "match_count" INTEGER,
    "payout" INTEGER,
    "request_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "bets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coin_transactions" (
    "id" BIGSERIAL NOT NULL,
    "session_id" UUID NOT NULL,
    "session_player_id" UUID NOT NULL,
    "player_id" UUID NOT NULL,
    "round_id" UUID,
    "bet_id" UUID,
    "type" "LedgerType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coin_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "host_transfers" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "from_player_id" UUID,
    "to_player_id" UUID NOT NULL,
    "reason" "HostTransferReason" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "host_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rate_limit_buckets" (
    "key" VARCHAR(128) NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "rate_limit_buckets_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "players_nickname_key_key" ON "players"("nickname_key");

-- CreateIndex
CREATE UNIQUE INDEX "game_sessions_game_date_key" ON "game_sessions"("game_date");

-- CreateIndex
CREATE INDEX "game_sessions_status_idx" ON "game_sessions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "session_players_session_id_player_id_key" ON "session_players"("session_id", "player_id");

-- CreateIndex
CREATE UNIQUE INDEX "game_rounds_session_id_round_number_key" ON "game_rounds"("session_id", "round_number");

-- CreateIndex
CREATE INDEX "bets_round_id_status_idx" ON "bets"("round_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "bets_round_id_player_id_request_id_key" ON "bets"("round_id", "player_id", "request_id");

-- CreateIndex
CREATE INDEX "coin_transactions_session_player_id_id_idx" ON "coin_transactions"("session_player_id", "id");

-- CreateIndex
CREATE INDEX "coin_transactions_session_id_idx" ON "coin_transactions"("session_id");

-- CreateIndex
CREATE UNIQUE INDEX "coin_transactions_bet_id_type_key" ON "coin_transactions"("bet_id", "type");

-- CreateIndex
CREATE INDEX "host_transfers_session_id_created_at_idx" ON "host_transfers"("session_id", "created_at");

-- AddForeignKey
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_host_player_id_fkey" FOREIGN KEY ("host_player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_players" ADD CONSTRAINT "session_players_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_players" ADD CONSTRAINT "session_players_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bets" ADD CONSTRAINT "bets_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "game_rounds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bets" ADD CONSTRAINT "bets_session_player_id_fkey" FOREIGN KEY ("session_player_id") REFERENCES "session_players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bets" ADD CONSTRAINT "bets_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_session_player_id_fkey" FOREIGN KEY ("session_player_id") REFERENCES "session_players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "game_rounds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_bet_id_fkey" FOREIGN KEY ("bet_id") REFERENCES "bets"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "host_transfers" ADD CONSTRAINT "host_transfers_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "game_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "host_transfers" ADD CONSTRAINT "host_transfers_from_player_id_fkey" FOREIGN KEY ("from_player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "host_transfers" ADD CONSTRAINT "host_transfers_to_player_id_fkey" FOREIGN KEY ("to_player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- Implements: FR-LEDG-002, FR-LEDG-004, FR-BET-003, FR-SESS-002, FR-ROUND-001 — ràng buộc toàn vẹn
-- ngoài Prisma (DESIGN §2). Đây là lưới cuối: service đã kiểm, DB vẫn chặn nếu code sai.
-- ============================================================================

-- R4: số dư không âm, chip hợp lệ.
ALTER TABLE "session_players" ADD CONSTRAINT "session_players_balance_nonneg" CHECK ("balance" >= 0);
ALTER TABLE "session_players" ADD CONSTRAINT "session_players_starting_pos" CHECK ("starting_balance" > 0);
ALTER TABLE "bets" ADD CONSTRAINT "bets_amount_chip" CHECK ("amount" IN (1, 2, 5, 10));
ALTER TABLE "bets" ADD CONSTRAINT "bets_match_range" CHECK ("match_count" IS NULL OR "match_count" BETWEEN 0 AND 3);
ALTER TABLE "bets" ADD CONSTRAINT "bets_payout_nonneg" CHECK ("payout" IS NULL OR "payout" >= 0);

-- R3: ledger — số dư sau không âm, dấu theo loại giao dịch.
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_balance_nonneg" CHECK ("balance_after" >= 0);
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_sign" CHECK (
  ("type" = 'BET' AND "amount" < 0) OR ("type" <> 'BET' AND "amount" > 0)
);
ALTER TABLE "coin_transactions" ADD CONSTRAINT "coin_transactions_bet_ref" CHECK (
  ("type" = 'INITIAL' AND "bet_id" IS NULL) OR ("type" <> 'INITIAL' AND "bet_id" IS NOT NULL)
);
-- Mỗi session_player đúng một INITIAL.
CREATE UNIQUE INDEX "coin_transactions_one_initial" ON "coin_transactions" ("session_player_id") WHERE "type" = 'INITIAL';

-- R1/R5: xúc xắc 0 hoặc 3 mặt; SETTLED phải có đủ 3 mặt.
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_dice_len" CHECK (cardinality("dice") IN (0, 3));
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_settled_has_dice" CHECK ("status" <> 'SETTLED' OR cardinality("dice") = 3);
ALTER TABLE "game_rounds" ADD CONSTRAINT "game_rounds_number_pos" CHECK ("round_number" > 0);

-- R8: toàn hệ thống tối đa một xới chưa kết thúc; mỗi xới tối đa một lượt đang mở.
CREATE UNIQUE INDEX "game_sessions_one_unfinished" ON "game_sessions" ((true)) WHERE "status" <> 'FINISHED';
CREATE UNIQUE INDEX "game_rounds_one_open" ON "game_rounds" ("session_id") WHERE "status" IN ('BETTING', 'LOCKED');

-- R3: ledger insert-only. TRUNCATE không chặn (test dọn DB); code production không TRUNCATE.
CREATE FUNCTION "coin_transactions_immutable"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'coin_transactions is append-only' USING ERRCODE = 'P0001';
END;
$$;
CREATE TRIGGER "coin_transactions_no_update_delete"
  BEFORE UPDATE OR DELETE ON "coin_transactions"
  FOR EACH ROW EXECUTE FUNCTION "coin_transactions_immutable"();

-- R11: anon key nằm ở client để subscribe realtime → chặn Supabase Data API (PostgREST): bật RLS,
-- không policy, thu hồi quyền anon/authenticated. Prisma kết nối bằng role chủ bảng nên không ảnh hưởng.
ALTER TABLE "players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "game_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session_players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "game_rounds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "coin_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "host_transfers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rate_limit_buckets" ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  api_role text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_class WHERE relname = '_prisma_migrations') THEN
    EXECUTE 'ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY';
  END IF;
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM %I', api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', api_role);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
