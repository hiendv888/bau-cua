// Implements: FR-OPS-001, FR-UI-001..011, FR-RT-003, FR-RT-005, NFR-REL-001, NFR-UX-001, NFR-A11Y-001 — luồng chính
// trên trình duyệt thật: hai người chơi, một lượt đầy đủ, reload giữ số dư, mobile không cuộn ngang, axe.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { myDisplayedBalance, newPlayer, noHorizontalScroll, resetDb, serverBalance } from "./helpers";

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
  await page.getByLabel("Tên đăng nhập chung").fill("team");
  await page.getByLabel("Mật khẩu chung").fill("sai-mat-khau");
  await page.getByRole("button", { name: "Vào xới ngay" }).click();
  await expect(page.getByText("Sai tên đăng nhập hoặc mật khẩu chung.")).toBeVisible();
  await axe(page);
});

test("hai người chơi một lượt: cược → khoá → lắc → cả hai thấy cùng kết quả, số dư khớp server, reload giữ nguyên", async ({ browser }, info) => {
  const device = info.project.use;
  const host = await newPlayer(browser, "Sếp Tổng", "🤑", device);
  await host.page.getByRole("button", { name: "Mở xới hôm nay" }).click();
  await expect(host.page).toHaveURL(/\/xoi$/);
  await host.page.getByRole("button", { name: "Bắt đầu xới" }).click();
  await host.page.getByRole("button", { name: /Mở lượt/ }).click();
  await expect(host.page.getByText("Đặt cược đi nào!")).toBeVisible();

  const guest = await newPlayer(browser, "Bố Già", "😎", device);
  await guest.page.getByRole("button", { name: /Vào xới \(nhận 100 xu\)/ }).click();
  await expect(guest.page).toHaveURL(/\/xoi$/);
  await axe(guest.page);
  await noHorizontalScroll(guest.page);

  // Khách cược 5 Cá + 10 Gà; host cược 2 Bầu.
  await guest.page.getByRole("button", { name: /^Đặt 5 xu vào Cá/ }).click();
  await guest.page.getByRole("radio", { name: "Mức 10 xu" }).click();
  await guest.page.getByRole("button", { name: /^Đặt 10 xu vào Gà/ }).click();
  await expect.poll(() => myDisplayedBalance(guest.page)).toBe(85);
  await host.page.getByRole("radio", { name: "Mức 2 xu" }).click();
  await host.page.getByRole("button", { name: /^Đặt 2 xu vào Bầu/ }).click();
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

test("chọn nhân vật có PIN cần đúng PIN; lobby không cuộn ngang", async ({ browser }, info) => {
  const a = await newPlayer(browser, "Cá Mập", "🦈", info.project.use);
  await noHorizontalScroll(a.page);
  await axe(a.page);
  await a.page.request.patch("/api/players/me", { data: { pin: "2468" }, headers: { origin: new URL(a.page.url()).origin } });
  await a.page.getByRole("button", { name: "Đổi nhân vật" }).first().click();
  await expect(a.page).toHaveURL(/\/chon-nhan-vat$/);
  await axe(a.page);
  await a.page.getByRole("button", { name: /Cá Mập/ }).click();
  const pinBox = a.page.getByRole("dialog").getByRole("textbox", { name: "Mã PIN", exact: true });
  await pinBox.fill("1111");
  await a.page.getByRole("dialog").getByRole("button", { name: "Vào" }).click();
  await expect(a.page.getByRole("dialog")).toContainText("Sai mã PIN");
  await pinBox.fill("2468");
  await a.page.getByRole("dialog").getByRole("button", { name: "Vào" }).click();
  await expect(a.page).toHaveURL(/\/$/);
  await a.ctx.close();
});
