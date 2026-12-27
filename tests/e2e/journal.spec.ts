import { test, expect } from "@playwright/test";
test("create habits, blend historical records, persist notes, edit and clear", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "学びを重ねる、毎日。" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "習慣を追加", exact: true })
    .last()
    .click();
  await page.getByLabel("習慣の名前").fill("英語");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "習慣を追加", exact: true })
    .click();
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page.getByRole("button", { name: "新しい習慣を追加" }).click();
  await page.getByLabel("習慣の名前").fill("読書");
  await page.getByRole("button", { name: "色 #65C6CC", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "習慣を追加", exact: true })
    .click();
  await page.getByLabel("日付へ移動").fill("2024-02-29");
  await page.getByRole("checkbox", { name: "英語", exact: true }).check();
  await page
    .getByLabel("英語のメモ")
    .fill("過去の記録 <script>alert(1)</script>");
  await page.getByRole("checkbox", { name: "読書", exact: true }).check();
  await page.getByRole("button", { name: "記録を保存", exact: true }).click();
  const day = page.getByRole("button", {
    name: "2024-02-29 2件達成",
    exact: true,
  });
  await expect(day).toHaveCSS("background-image", /linear-gradient/);
  await page.reload();
  await page.getByLabel("日付へ移動").fill("2024-02-29");
  await expect(page.getByLabel("英語のメモ")).toHaveValue(
    "過去の記録 <script>alert(1)</script>",
  );
  await page.getByLabel("英語のメモ").fill("編集途中");
  await page.getByRole("button", { name: "前の日", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "編集を続ける" }).click();
  await expect(page.getByLabel("英語のメモ")).toHaveValue("編集途中");
  await page.getByRole("checkbox", { name: "英語", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "読書", exact: true }).uncheck();
  await page.getByRole("button", { name: "記録を保存", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "2024-02-29", exact: true }),
  ).not.toHaveClass(/filled/);
});
test("sample, filtering, archive, infinite scroll and responsive layout", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "サンプルを試す" }).click();
  await expect(page.locator(".month")).toHaveCount(3);
  await page.locator(".calendar-scroll").evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect.poll(() => page.locator(".month").count()).toBeGreaterThan(3);
  await page.locator(".calendar-scroll").evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await page
    .getByRole("button", { name: "英語を学ぶ", exact: true })
    .last()
    .click();
  await page.getByLabel("習慣の名前").fill("英語を読む");
  await page.getByRole("button", { name: "変更を保存" }).click();
  await expect(
    page.getByRole("checkbox", { name: "英語を読む", exact: true }),
  ).toBeVisible();
  await page.locator('.filter-row').getByRole('button',{name:'英語を読む',exact:true}).click();
  await expect(page.locator('.day-cell.filled').first()).toHaveCSS('background-image','none');
  await page.locator('.filter-row').getByRole('button',{name:'すべて',exact:true}).click();
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'英語を読む',exact:true}).click();
  await page.getByRole('checkbox',{name:'この習慣を休止する（記録は残ります）'}).check();
  await page.getByRole('button',{name:'変更を保存',exact:true}).click();
  await expect(page.getByRole('checkbox',{name:'英語を読む',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'設定',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'英語を読む（休止中）',exact:true}).click();
  await page.getByRole('checkbox',{name:'この習慣を休止する（記録は残ります）'}).uncheck();
  await page.getByRole('button',{name:'変更を保存',exact:true}).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${testInfo.project.name}-calendar.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "ふりかえり", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "学びの足あと" }),
  ).toBeVisible();
});
