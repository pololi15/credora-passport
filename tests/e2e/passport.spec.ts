import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { hexToString, type Hex } from "viem";

async function capture(page: Page, id: string, info: TestInfo) {
  if (process.env.CREDORA_CAPTURE_EVIDENCE !== "1") return;
  await mkdir("docs/evidence/screens", { recursive: true });
  await page.screenshot({
    path: "docs/evidence/screens/" + info.project.name + "-" + id + ".png",
    fullPage: true,
    animations: "disabled",
  });
}

async function fitsViewport(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
}

test("demo, report, recipient access, revocation, deletion and logout", async ({
  page,
  browser,
}, info) => {
  const scriptErrors: string[] = [];
  page.on("pageerror", (e) => scriptErrors.push(e.name));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Tu actividad",
  );
  await fitsViewport(page);
  await capture(page, "inicio", info);
  await page.getByRole("button", { name: "Probar demo" }).click();
  await expect(
    page.getByText("Demo · Datos sintéticos", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Panel de actividad" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Generar reporte" }),
  ).toBeEnabled();
  await expect(page.getByRole("table")).toBeVisible();
  await fitsViewport(page);
  await capture(page, "panel", info);
  await page.getByRole("button", { name: "Generar reporte" }).click();
  await expect(
    page.getByRole("heading", { name: "Reporte de actividad" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByText("Huella del reporte · SHA-256")).toBeVisible();
  await capture(page, "reporte", info);
  const create = page.getByRole("button", { name: "Crear enlace" });
  await expect(create).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByLabel("Duración del acceso").selectOption("6");
  await create.click();
  const issued = page.getByLabel("Enlace temporal de acceso");
  await expect(issued).toBeVisible();
  const token = new URL(await issued.inputValue()).hash.slice(1);
  const recipient = await browser.newContext({
    viewport: page.viewportSize() ?? undefined,
    locale: "es-BO",
    timezoneId: "UTC",
  });
  try {
    const read = await recipient.newPage();
    // Inject only the fragment before document scripts to exercise a fresh recipient without logging the URL.
    await read.addInitScript((value) => {
      if (location.pathname === "/verify")
        history.replaceState(null, "", "#" + value);
    }, token);
    await read.goto("http://127.0.0.1:4173/verify");
    await expect(
      read.getByRole("heading", { name: "Reporte compartido" }),
    ).toBeVisible();
    expect(await read.evaluate(() => location.hash.length)).toBe(0);
    await expect(read.getByText("Integridad comprobada")).toBeVisible();
    await expect(read.getByText("Demo · Datos sintéticos")).toBeVisible();
    await expect(read.getByRole("table")).toHaveCount(0);
    await fitsViewport(read);
    await capture(read, "verificacion", info);
    await page.getByRole("button", { name: "Revocar", exact: true }).click();
    await expect(page.getByText("Enlace 1 · Revocado")).toBeVisible();
    await read.getByRole("button", { name: "Volver a verificar" }).click();
    await expect(read.getByRole("alert")).toContainText(
      "El enlace no está disponible",
    );
    await expect(read.getByText("Integridad comprobada")).toHaveCount(0);
    // Opening another fragment in the same tab keeps the verifier mounted.
    await read.evaluate(() => {
      location.hash = "entrada-invalida";
    });
    await expect.poll(() => read.evaluate(() => location.hash.length)).toBe(0);
    await expect(read.getByRole("alert")).toContainText(
      "El enlace no está disponible",
    );
  } finally {
    await recipient.close();
  }
  await page
    .getByRole("button", { name: "Borrar reporte", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirmar borrado" }).click();
  await expect(
    page.getByText("Tus reportes aparecerán aquí", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).click();
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Inicia una sesión" }),
  ).toBeVisible();
  expect(scriptErrors).toEqual([]);
});

test("keyboard access, missing wallet and invalid recipient input", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "ethereum", {
      value: undefined,
      configurable: true,
    });
  });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Ir al contenido" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const wallet = page.getByRole("button", { name: "Conectar wallet" });
  await wallet.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText(
    "No encontramos una wallet",
  );
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Verificar reporte" })
    .click();
  await page.getByLabel("Enlace o token de acceso").fill("entrada-invalida");
  await page.getByRole("button", { name: "Verificar reporte" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "El enlace no está disponible",
  );
  await fitsViewport(page);
});

test("ephemeral wallet signs a login message without transferring funds", async ({
  page,
}) => {
  const account = privateKeyToAccount(generatePrivateKey());
  const methods: string[] = [];
  await page.exposeBinding(
    "walletRequest",
    async (_source, request: { method: string; params?: string[] }) => {
      methods.push(request.method);
      if (request.method === "eth_requestAccounts") return [account.address];
      if (request.method === "eth_chainId") return "0x1";
      if (
        request.method === "personal_sign" &&
        request.params?.[1] === account.address
      ) {
        const message = hexToString(request.params[0] as Hex);
        expect(message.includes("127.0.0.1:4173")).toBe(true);
        return account.signMessage({ message });
      }
      throw new Error("Unexpected wallet request");
    },
  );
  await page.addInitScript(() => {
    const host = window as unknown as {
      walletRequest: (r: {
        method: string;
        params?: unknown[];
      }) => Promise<unknown>;
    };
    Object.defineProperty(window, "ethereum", {
      value: {
        request: (request: { method: string; params?: unknown[] }) =>
          host.walletRequest(request),
      },
      configurable: true,
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Conectar wallet" }).click();
  await expect(page.getByText("Modo real · Ethereum")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sincronizar" })).toBeEnabled();
  await expect(page.getByText("Demo · Datos sintéticos")).toHaveCount(0);
  expect(methods).toEqual([
    "eth_requestAccounts",
    "eth_chainId",
    "personal_sign",
  ]);
});

test("replacing the browser session clears private screens in other tabs", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Probar demo" }).click();
  await expect(page.getByRole("table")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await other.getByRole("button", { name: "Probar demo" }).click();
  await expect(
    other.getByRole("heading", { name: "Panel de actividad" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tu actividad, bajo tu control." }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await other.close();
});
