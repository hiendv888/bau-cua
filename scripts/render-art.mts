// Implements: FR-UI-004 — xem trước bộ minh hoạ components/art (con vật, bát, đĩa) bằng Chromium headless.
// Chạy: npx tsx scripts/render-art.mts [thư-mục-ra]   (mặc định: <os tmp>/bau-cua-art, không ghi vào repo)
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "@playwright/test";
import { AnimalArt } from "../components/art/animals";
import { Bowl, Plate } from "../components/art/bowl";

const ANIMALS = ["nai", "bau", "ga", "ca", "cua", "tom"] as const;
const CREAM = "#fff4dc";
const RED = "#7a0f12";
const outDir = resolve(process.argv[2] ?? join(tmpdir(), "bau-cua-art"));
mkdirSync(outDir, { recursive: true });

const html = (el: ReactElement) => renderToStaticMarkup(el);

function row(size: number, bg: string, gap: number): string {
  const cells = ANIMALS.map(
    (a) =>
      `<div style="width:${size}px;height:${size}px">${html(createElement(AnimalArt, { animal: a, className: "art" }))}</div>`,
  ).join("");
  return `<div class="row" style="background:${bg};gap:${gap}px;padding:${gap}px">${cells}</div>`;
}

function tile(size: number, bg: string): string {
  // ô cược giả lập: nền kem trên chiếu đỏ, giống bàn chơi
  const cells = ANIMALS.map(
    (a) =>
      `<div style="width:${size}px;height:${size}px;background:${CREAM};border:3px solid #e9b949;border-radius:14px;padding:8px;box-sizing:border-box">${html(createElement(AnimalArt, { animal: a, className: "art" }))}</div>`,
  ).join("");
  return `<div class="row" style="background:${bg};gap:10px;padding:10px">${cells}</div>`;
}

function dice(size: number): string {
  const cells = ANIMALS.map(
    (a) =>
      `<div style="width:${size}px;height:${size}px;background:#fffdf7;border:2px solid #3b1d0e;border-radius:8px;padding:3px;box-sizing:border-box">${html(createElement(AnimalArt, { animal: a, className: "art" }))}</div>`,
  ).join("");
  return `<div class="row" style="background:${RED};gap:8px;padding:8px">${cells}</div>`;
}

const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:#444;font-family:sans-serif}
  .row{display:flex;align-items:center;width:max-content}
  .art{width:100%;height:100%;display:block}
  .wrap{display:inline-block}
</style></head><body><div class="wrap" id="shot">${body}</div></body></html>`;

function zoom(list: readonly (typeof ANIMALS)[number][]): string {
  const cells = list
    .map(
      (a) =>
        `<div style="width:320px;height:320px;outline:1px dashed #c9a46a">${html(createElement(AnimalArt, { animal: a, className: "art" }))}</div>`,
    )
    .join("");
  return `<div class="row" style="background:${CREAM};gap:12px;padding:12px">${cells}</div>`;
}

const shots: Record<string, string> = {
  "animals-160": row(160, CREAM, 16) + row(160, RED, 16),
  "zoom-1": zoom(ANIMALS.slice(0, 3)),
  "zoom-2": zoom(ANIMALS.slice(3)),
  "animals-40": row(40, CREAM, 8) + row(40, RED, 8) + dice(36) + tile(72, RED),
  "animals-40-1x": row(40, CREAM, 8) + row(40, RED, 8) + dice(36),
  "bowl-plate": `<div class="row" style="background:${RED};gap:24px;padding:24px;align-items:flex-end">
      <div style="width:400px">${html(createElement(Bowl, { className: "art" }))}</div>
      <div style="width:480px">${html(createElement(Plate, { className: "art" }))}</div>
      <div style="position:relative;width:300px;height:220px">
        <div style="position:absolute;left:0;bottom:0;width:300px">${html(createElement(Plate, { className: "art" }))}</div>
        <div style="position:absolute;left:37px;bottom:38px;width:226px">${html(createElement(Bowl, { className: "art" }))}</div>
      </div>
    </div>
    <div class="row" style="background:${CREAM};gap:24px;padding:24px;align-items:flex-end">
      <div style="width:160px">${html(createElement(Bowl, { className: "art" }))}</div>
      <div style="width:190px">${html(createElement(Plate, { className: "art" }))}</div>
    </div>`,
};

const browser = await chromium.launch();
try {
  // Báo khung bao thực (quét pixel, tính cả nét) theo đơn vị viewBox 100 để canh giữa / tỉ lệ lấp khung.
  const bboxPage = await browser.newPage();
  const markups = ANIMALS.map((a) => html(createElement(AnimalArt, { animal: a })));
  const boxes = await bboxPage.evaluate(async (list: string[]) => {
    const out: number[][] = [];
    for (const svg of list) {
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg", '<svg width="200" height="200"'));
      await img.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 200;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, 200, 200);
      const d = ctx.getImageData(0, 0, 200, 200).data;
      let x0 = 200, y0 = 200, x1 = 0, y1 = 0;
      for (let y = 0; y < 200; y++)
        for (let x = 0; x < 200; x++)
          if (d[(y * 200 + x) * 4 + 3] > 24) {
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
      out.push([x0 / 2, y0 / 2, (x1 + 1) / 2, (y1 + 1) / 2]);
    }
    return out;
  }, markups);
  ANIMALS.forEach((a, i) => {
    const [x0, y0, x1, y1] = boxes[i];
    console.log(`${a.padEnd(4)} x ${x0}..${x1}  y ${y0}..${y1}  tâm (${(x0 + x1) / 2}, ${(y0 + y1) / 2})  ${x1 - x0}×${y1 - y0}`);
  });
  await bboxPage.close();

  for (const [name, body] of Object.entries(shots)) {
    const scale = name === "animals-40" ? 2 : 1;
    const ctx = await browser.newContext({ deviceScaleFactor: scale, viewport: { width: 1400, height: 900 } });
    const p = await ctx.newPage();
    await p.setContent(page(body));
    await p.locator("#shot").screenshot({ path: resolve(outDir, `${name}.png`) });
    await ctx.close();
  }
} finally {
  await browser.close();
}
console.log(`Đã ghi ảnh xem trước vào ${outDir}`);
