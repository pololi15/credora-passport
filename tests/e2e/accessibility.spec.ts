import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("WCAG A/AA checks on the landing, dashboard, report and verifier", async ({
  page,
}) => {
  async function inspect() {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      violations.map((v) => ({
        rule: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
    ).toEqual([]);
  }
  await page.goto("/");
  await inspect();
  await page.getByRole("button", { name: "Probar demo" }).click();
  const generate = page.getByRole("button", { name: "Generar reporte" });
  await expect(generate).toBeEnabled();
  await inspect();
  await generate.click();
  await expect(page.getByText("Huella del reporte · SHA-256")).toBeVisible();
  await inspect();
  await page.goto("/verify");
  await expect(page.getByLabel("Enlace o token de acceso")).toBeVisible();
  await inspect();
});
