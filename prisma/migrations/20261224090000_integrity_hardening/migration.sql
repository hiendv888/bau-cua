-- Implements: FR-LEDG-004, FR-SESS-008, FR-SEC-001, R3, R5, R8 — gia cố toàn vẹn ở tầng DB sau review 2026-12-24.

-- Review spec #7: CHECK "SETTLED phải có 3 mặt" cho qua khi dice NULL.
UPDATE "game_rounds" SET "dice" = ARRAY[]::"Animal"[] WHERE "dice" IS NULL;
ALTER TABLE "game_rounds" ALTER COLUMN "dice" SET NOT NULL;

-- Review bảo mật #3: thu hồi cookie khi PIN đổi.
ALTER TABLE "players" ADD COLUMN "pin_changed_at" TIMESTAMPTZ(3);

-- Review bảo mật #8 (R8): xới FINISHED không nhận thêm lượt/cược/giao dịch.
CREATE FUNCTION "reject_write_on_finished_session"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  sid uuid;
  st text;
BEGIN
  IF TG_TABLE_NAME = 'bets' THEN
    SELECT r."session_id" INTO sid FROM "game_rounds" r WHERE r."id" = NEW."round_id";
  ELSE
    sid := NEW."session_id";
  END IF;
  SELECT s."status"::text INTO st FROM "game_sessions" s WHERE s."id" = sid;
  IF st = 'FINISHED' THEN
    RAISE EXCEPTION 'session % is FINISHED', sid USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "game_rounds_session_open" BEFORE INSERT OR UPDATE ON "game_rounds"
  FOR EACH ROW EXECUTE FUNCTION "reject_write_on_finished_session"();
CREATE TRIGGER "bets_session_open" BEFORE INSERT OR UPDATE ON "bets"
  FOR EACH ROW EXECUTE FUNCTION "reject_write_on_finished_session"();
CREATE TRIGGER "coin_transactions_session_open" BEFORE INSERT ON "coin_transactions"
  FOR EACH ROW EXECUTE FUNCTION "reject_write_on_finished_session"();

-- Review bảo mật #8 (R3): balance = tổng ledger, kiểm lúc COMMIT (deferred) để applyEntries cập nhật số dư và chèn
-- ledger trong cùng transaction theo thứ tự bất kỳ.
CREATE FUNCTION "assert_balance_matches_ledger"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  spid uuid;
  bal integer;
  total bigint;
BEGIN
  IF TG_TABLE_NAME = 'session_players' THEN
    spid := NEW."id";
  ELSE
    spid := NEW."session_player_id";
  END IF;
  SELECT sp."balance" INTO bal FROM "session_players" sp WHERE sp."id" = spid;
  SELECT COALESCE(SUM(ct."amount"), 0) INTO total FROM "coin_transactions" ct WHERE ct."session_player_id" = spid;
  IF bal IS DISTINCT FROM total THEN
    RAISE EXCEPTION 'balance % != ledger % for session_player %', bal, total, spid USING ERRCODE = 'P0001';
  END IF;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER "coin_transactions_balance_matches" AFTER INSERT ON "coin_transactions"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "assert_balance_matches_ledger"();
CREATE CONSTRAINT TRIGGER "session_players_balance_matches" AFTER UPDATE OF "balance" ON "session_players"
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION "assert_balance_matches_ledger"();
