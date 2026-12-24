-- Implements: FR-SESS-012 — chủ xới mời thành viên hết xu ra khỏi xới (INPUT 2026-12-24). Không xoá dòng (ledger,
-- tổng kết vẫn cần); đánh dấu thời điểm bị mời ra.
ALTER TABLE "session_players" ADD COLUMN "kicked_at" TIMESTAMPTZ(3);
-- Chỉ người 0 xu mới bị mời ra được.
ALTER TABLE "session_players" ADD CONSTRAINT "session_players_kicked_broke" CHECK ("kicked_at" IS NULL OR "balance" = 0);
