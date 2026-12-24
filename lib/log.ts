// Implements: FR-OPS-005, NFR-OPS-001 — logger JSON một dòng. Chỉ field trong allowlist được ghi:
// không có cách nào log mật khẩu, PIN, cookie hay header Authorization qua module này (R10, R12).
type Scalar = string | number | boolean | null | undefined;

const ALLOWED_FIELDS = [
  "requestId",
  "sessionId",
  "roundId",
  "playerId",
  "result",
  "code",
  "errorName",
  "durationMs",
  "count",
  "route",
  "method",
  "status",
  "version",
  "reason",
] as const;

export type LogFields = Partial<Record<(typeof ALLOWED_FIELDS)[number], Scalar>>;
type Level = "info" | "warn" | "error";
const allowed = new Set<string>(ALLOWED_FIELDS);

export function formatLogLine(level: Level, event: string, fields: LogFields = {}, now = new Date()): string {
  const entry: Record<string, Scalar> = { ts: now.toISOString(), level, event };
  for (const [key, value] of Object.entries(fields)) {
    if (allowed.has(key) && (value === null || ["string", "number", "boolean"].includes(typeof value))) {
      entry[key] = value;
    }
  }
  return JSON.stringify(entry);
}

function write(level: Level, event: string, fields?: LogFields): void {
  if (process.env.LOG_SILENT === "1") return;
  const line = formatLogLine(level, event, fields);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}

export const log = {
  info: (event: string, fields?: LogFields) => write("info", event, fields),
  warn: (event: string, fields?: LogFields) => write("warn", event, fields),
  error: (event: string, fields?: LogFields) => write("error", event, fields),
};
