// Implements: FR-OPS-001, FR-UI-001..011, FR-RT-003, FR-RT-005, NFR-REL-001, NFR-UX-001, NFR-A11Y-001 — luồng chính
// trên trình duyệt thật: hai người chơi, một lượt đầy đủ, reload giữ số dư, mobile không cuộn ngang, axe.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { login, myDisplayedBalance, newPlayer, noHorizontalScroll, resetDb, serverBalance } from "./helpers";

test.beforeEach(async () => {
  await resetDb();
});

async function axe(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.html.slice(0, 140)} ${page.url()}`).join(" | ")}`)).toEqual([]);
}

test("chưa đăng nhập → về trang đăng nhập; sai mật khẩu báo lỗi", async ({ page }) => {
  await page.goto("/xoi");
  await expect(page).toHaveURL(/\/dang-nhap$/);
  await page.getByLabel("Tên của bạn").fill("Bố Già");
  await page.getByLabel("Mật khẩu chung của team").fill("sai-mat-khau");
  await page.getByRole("button", { name: "Vào xới ngay" }).click();
  await expect(page.getByText("Sai mật khẩu chung của team.")).toBeVisible();
  await axe(page);
});

test("hai người chơi một lượt: cược → khoá → lắc → cả hai thấy cùng kết quả, số dư khớp server, reload giữ nguyên", async ({ browser }, info) => {
  const device = info.project.use;
  const host = await newPlayer(browser, "Sếp Tổng", "🤑", device);
  await host.page.getByRole("button", { name: "Mở xới hôm nay" }).click();
  await expect(host.page).toHaveURL(/\/xoi$/);
  await host.page.getByRole("button", { name: "Bắt đầu xới" }).click();
  await host.page.getByRole("button", { name: /Mở lượt/ }).click();
  await expect(host.page.getByText(/Bạn đang làm cái \(100 xu\)/)).toBeVisible();

  const guest = await newPlayer(browser, "Bố Già", "😎", device);
  await guest.page.getByRole("button", { name: /Vào xới \(nhận 100 xu\)/ }).click();
  await expect(guest.page).toHaveURL(/\/xoi$/);
  await expect(guest.page.getByText("Đặt cược đi nào! Nhà cái: Sếp Tổng")).toBeVisible();
  await axe(guest.page);
  await noHorizontalScroll(guest.page);

  // Chủ xới làm cái: không đặt cược được; khách cược 5 Cá + 10 Gà.
  await expect(host.page.getByRole("button", { name: /^Đặt 5 xu vào Cá/ })).toBeDisabled();
  await guest.page.getByRole("button", { name: /^Đặt 5 xu vào Cá/ }).click();
  await guest.page.getByRole("radio", { name: "Mức 10 xu" }).click();
  await guest.page.getByRole("button", { name: /^Đặt 10 xu vào Gà/ }).click();
  await expect.poll(() => myDisplayedBalance(guest.page)).toBe(85);
  // Host thấy cược của khách qua polling.
  await expect(host.page.getByRole("button", { name: /vào Cá.*cả bàn 5 xu/ })).toBeVisible();

  await host.page.getByRole("button", { name: "Khoá cược" }).click();
  await expect(guest.page.getByText("Đã khoá cược — chờ chủ xới lắc")).toBeVisible();
  await expect(guest.page.getByRole("button", { name: /^Đặt 10 xu vào Nai/ })).toBeDisabled();
  await host.page.getByRole("button", { name: "🎲 Lắc!" }).click();

  // Cả hai đọc cùng một kết quả (aria-live) sau trình diễn.
  const result = host.page.getByText(/^Kết quả: /);
  await expect(result).toHaveText(/^Kết quả: \S+, \S+, \S+$/, { timeout: 15_000 });
  const text = await result.innerText();
  await expect(guest.page.getByText(/^Kết quả: /)).toHaveText(text, { timeout: 15_000 });

  // Bản tin trêu: cả bàn thấy cùng câu khi có người thua.
  const cur = await (await guest.page.request.get("/api/sessions/current")).json();
  if (cur.snapshot.round.taunts.length > 0) {
    const line = cur.snapshot.round.taunts[0].text as string;
    await expect(guest.page.getByText(line).first()).toBeVisible();
    await expect(host.page.getByText(line).first()).toBeVisible();
  }
  // Tổng xu bảo toàn: chủ xới + khách = 200.
  expect(cur.snapshot.players.reduce((s: number, p: { balance: number }) => s + p.balance, 0)).toBe(200);

  // Số dư hiển thị = server; reload không đổi.
  const g = await serverBalance(guest.page);
  await expect.poll(() => myDisplayedBalance(guest.page)).toBe(g);
  await expect.poll(() => myDisplayedBalance(host.page)).toBe(await serverBalance(host.page));
  await guest.page.reload();
  await expect.poll(() => myDisplayedBalance(guest.page)).toBe(g);

  // Kết thúc xới → tổng kết.
  await host.page.getByRole("button", { name: "Kết thúc xới" }).click();
  await host.page.getByRole("dialog").getByRole("button", { name: "Kết thúc xới" }).click();
  await expect(host.page).toHaveURL(/\/tong-ket\//);
  await expect(host.page.getByRole("heading", { name: /Tổng kết xới/ })).toBeVisible();
  await expect(host.page.getByRole("cell", { name: /Bố Già/ })).toBeVisible();
  await noHorizontalScroll(host.page);
  await axe(host.page);

  await guest.page.goto("/lich-su");
  await expect(guest.page.getByText(/Đã kết thúc · 2 người · 1 lượt/)).toBeVisible();
  await noHorizontalScroll(guest.page);
  await host.ctx.close();
  await guest.ctx.close();
});

test("tên là tài khoản: đăng xuất rồi gõ lại đúng tên → về đúng người chơi; đổi avatar; lobby không cuộn ngang", async ({ browser }, info) => {
  const a = await newPlayer(browser, "Cá Mập", undefined, info.project.use);
  await noHorizontalScroll(a.page);
  await axe(a.page);
  await a.page.getByRole("button", { name: "Đổi avatar" }).last().click();
  await a.page.getByRole("button", { name: "Chọn avatar 🦈" }).click();
  await expect(a.page.getByTitle("Đổi avatar")).toContainText("🦈");
  await a.page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(a.page).toHaveURL(/\/dang-nhap$/);
  // Tên lần trước được điền sẵn.
  await expect(a.page.getByLabel("Tên của bạn")).toHaveValue("Cá Mập");
  await login(a.page, "cá mập");
  await expect(a.page).toHaveURL(/\/$/);
  await expect(a.page.getByTitle("Đổi avatar")).toContainText("🦈");
  await a.ctx.close();
});
