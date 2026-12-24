// Implements: FR-OPS-001 — tiện ích e2e: dọn DB, đăng nhập + tạo nhân vật qua UI.
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Client } from "pg";
import { E2E_LOGIN } from "../../playwright.config";

const DB = process.env.E2E_DATABASE_URL ?? "postgresql://bau_cua:bau_cua@localhost:54330/bau_cua_e2e";

export async function resetDb(): Promise<void> {
  const c = new Client({ connectionString: DB });
  await c.connect();
  await c.query(
    `TRUNCATE "coin_transactions", "bets", "game_rounds", "host_transfers", "session_players", "game_sessions", "players", "rate_limit_buckets" RESTART IDENTITY CASCADE`,
  );
  await c.end();
}

export async function login(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await page.getByLabel("Tên đăng nhập chung").fill(E2E_LOGIN.username);
  await page.getByLabel("Mật khẩu chung").fill(E2E_LOGIN.password);
  await page.getByRole("button", { name: "Vào xới ngay" }).click();
  await expect(page).toHaveURL(/\/chon-nhan-vat$/);
}

export async function createPlayer(page: Page, nickname: string, avatar = "😎"): Promise<void> {
  await page.getByLabel("Nickname").fill(nickname);
  await page.getByRole("button", { name: `Chọn avatar ${avatar}` }).click();
  await page.getByRole("button", { name: /Vào chơi với tên này/ }).click();
  await expect(page).toHaveURL(/\/$/);
}

export async function newPlayer(browser: Browser, nickname: string, avatar?: string, opts = {}): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await login(page);
  await createPlayer(page, nickname, avatar);
  return { ctx, page };
}

/** Số dư của chính người chơi theo server (đối chiếu với số hiển thị). */
export async function serverBalance(page: Page): Promise<number> {
  const r = await page.request.get("/api/sessions/current");
  const body = (await r.json()) as { snapshot: { players: { playerId: string; balance: number }[] }; me: { playerId: string } };
  return body.snapshot.players.find((p) => p.playerId === body.me.playerId)!.balance;
}

export async function myDisplayedBalance(page: Page): Promise<number> {
  return Number(await page.getByText("Xu của bạn").locator("xpath=following-sibling::p").innerText());
}

export async function noHorizontalScroll(page: Page): Promise<void> {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(sw).toBeLessThanOrEqual(cw);
}
