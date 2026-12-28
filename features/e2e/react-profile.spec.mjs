import { expect, test } from "@playwright/test";
import { createWorkspace, launchIde, openProject } from "./ide-app.mjs";

/**
 * O dev script é um servidor Node determinístico e offline, que imprime
 * marcadores no formato do Vite e permanece vivo até o core encerrá-lo. Assim
 * o ciclo Play/Stop/restart é exercitado sem depender de rede nem de Vite real.
 */
const DEV_SERVER = `import { createServer } from "node:http";

const server = createServer((_request, response) => {
  response.end("react e2e fixture");
});
server.listen(0, "127.0.0.1", () => {
  const { port } = server.address();
  console.log("VITE v7.0.0  ready in 123 ms");
  console.log("  Local: http://localhost:" + port + "/");
  console.log("REACT_E2E_DEV_READY");
});
`;

test.describe("integração do plugin React", () => {
  /** @type {Awaited<ReturnType<typeof createWorkspace>>} */
  let workspace;
  /** @type {Awaited<ReturnType<typeof launchIde>>} */
  let ide;
  /** @type {string[]} */
  let consoleErrors = [];
  /** @type {string[]} */
  let pageErrors = [];

  test.beforeAll(async () => {
    workspace = await createWorkspace({
      "package.json": `${JSON.stringify({
        name: "react-e2e-fixture",
        private: true,
        type: "module",
        dependencies: { react: "^19.0.0" },
        scripts: {
          dev: "node dev-server.mjs",
          build: "node -e \"console.log('REACT_E2E_BUILD_OK')\"",
          preview: "node -e \"console.log('REACT_E2E_PREVIEW_OK')\"",
        },
      }, undefined, 2)}\n`,
      "dev-server.mjs": DEV_SERVER,
      "src/App.jsx": "export default function App() { return <h1>Ola React JSX</h1>; }\n",
      "src/App.tsx": "export default function App(): JSX.Element { return <h1>Ola React TSX</h1>; }\n",
    });
    ide = await launchIde(workspace.root);
    consoleErrors = [];
    pageErrors = [];
    ide.window.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    ide.window.on("pageerror", (error) => pageErrors.push(error.message));
    await openProject(ide.window);
  });

  test.afterAll(async () => {
    await ide?.close();
    await workspace?.dispose();
  });

  test("Explorer mostra ícones JSX/TSX e não existe tool window REACT legada", async () => {
    const { window } = ide;
    await expect(window.locator('[data-explorer-path="package.json"]')).toBeVisible({ timeout: 30_000 });
    await window.locator('[data-explorer-path="src"]').click();
    const jsxIcon = window.locator('[data-explorer-path="src/App.jsx"] .resource-icon');
    const tsxIcon = window.locator('[data-explorer-path="src/App.tsx"] .resource-icon');
    await expect(jsxIcon).toHaveText("JSX", { timeout: 30_000 });
    await expect(tsxIcon).toHaveText("TSX");
    await expect(jsxIcon).toHaveAttribute("title", "Componente React (JSX)");
    await expect(tsxIcon).toHaveAttribute("title", "Componente React (TSX)");

    const colors = await jsxIcon.evaluate((element) => ({
      color: getComputedStyle(element).color,
      background: getComputedStyle(element).backgroundColor,
    }));
    expect(colors).toEqual({ color: "rgb(97, 218, 251)", background: "rgb(32, 35, 42)" });

    // Nenhuma atividade / tool window dedicada ao React: execução é só pelo core.
    await expect(window.locator('button[aria-label*="REACT"]')).toHaveCount(0);
    await expect(window.locator(".activity-bar").getByText("REACT", { exact: true })).toHaveCount(0);
  });

  test("menu Projeto > Criar projeto lista React e mostra sua descrição", async () => {
    const { window } = ide;
    await window.locator(".titlebar").getByRole("button", { name: "Projeto" }).click();
    await window.getByRole("menuitem", { name: /Criar projeto/ }).click();
    await expect(window.getByRole("menuitem", { name: "React", exact: true })).toBeVisible({ timeout: 15_000 });
    await window.getByRole("menuitem", { name: "React", exact: true }).click();
    const dialog = window.getByRole("dialog", { name: "Criar projeto" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("React", { exact: true })).toBeVisible();
    await expect(dialog.getByText(/create-vite/)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("preset React cria perfil executável por Play/Stop e reinicia pelo painel oficial", async () => {
    const { window } = ide;
    await window.getByLabel("Gerenciar perfis").first().click();
    const presetSelect = window.getByLabel("Adicionar perfil a partir de um preset");
    await expect(presetSelect).toBeVisible({ timeout: 30_000 });
    const options = await presetSelect.locator("option").allTextContents();
    expect(options).toContain("React: servidor de desenvolvimento");
    expect(options).toContain("React: build de produção");
    expect(options).toContain("React: pré-visualização");

    await presetSelect.selectOption({ label: "React: servidor de desenvolvimento" });
    await expect(window.locator(".profile-card__select", { hasText: "React: servidor de desenvolvimento" })).toBeVisible();
    // O preset materializa npm run dev na raiz do workspace, sem depender de contexto.
    await expect(window.getByLabel("Parâmetros")).toHaveValue(/run dev/);
    await expect(window.getByLabel("Diretório de trabalho")).toHaveValue("${workspaceRoot}");
    await window.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(window.getByRole("dialog", { name: "Perfis de execução" })).toHaveCount(0);

    const profileSelector = window.getByLabel("Perfil de execução").first();
    await expect(profileSelector).toContainText("React: servidor de desenvolvimento", { timeout: 30_000 });
    await window.getByLabel("Executar perfil").first().click();

    // Saída ao vivo no painel de execução do core.
    await expect(window.getByText("REACT_E2E_DEV_READY")).toBeVisible({ timeout: 45_000 });
    await expect(window.getByText(/VITE v7\.0\.0/)).toBeVisible();

    const stop = window.getByLabel("Parar execução").first();
    await expect(stop).toBeEnabled({ timeout: 20_000 });
    await stop.click();
    await expect(stop).toBeDisabled({ timeout: 20_000 });
    await expect(window.getByText(/\[interrompido pelo usuário\]/).first()).toBeVisible({ timeout: 20_000 });

    // Play novamente (ou Reexecutar) inicia um novo processo com a mesma saída ao vivo.
    await window.getByLabel("Executar perfil").first().click();
    await expect(window.getByText("REACT_E2E_DEV_READY").last()).toBeVisible({ timeout: 45_000 });
    await expect(window.getByLabel("Parar execução").first()).toBeEnabled({ timeout: 20_000 });
    await window.getByLabel("Parar execução").first().click();
    await expect(window.getByLabel("Parar execução").first()).toBeDisabled({ timeout: 20_000 });
  });

  test("sem erros de console causados pelo plugin", () => {
    const pluginErrors = consoleErrors.filter((message) => /tinyide\.react|plugin-api|\/project|\/scaffold/i.test(message));
    expect(pageErrors, `erros de página: ${pageErrors.join(" | ")}`).toEqual([]);
    expect(pluginErrors, `erros de console do plugin: ${pluginErrors.join(" | ")}`).toEqual([]);
  });
});
