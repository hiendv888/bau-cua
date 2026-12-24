// Implements: FR-PLAY-001, FR-UI-002 — avatar chọn từ danh sách có sẵn (emoji, không tải ảnh).
export const AVATARS = [
  "😎", "🥲", "🤓", "🤑", "🐛", "🦈", "🐯", "🐲", "🦊", "🐼", "🐵", "🐸",
  "🐷", "🐔", "🦀", "🦐", "🐟", "🦌", "🧧", "🧨", "🍀", "👑", "🤖", "👻",
] as const;

const avatarSet = new Set<string>(AVATARS);

export function isAvatar(value: unknown): value is string {
  return typeof value === "string" && avatarSet.has(value);
}
