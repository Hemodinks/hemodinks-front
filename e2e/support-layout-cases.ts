import { expect, test, type Page } from '@playwright/test';

type Helpers = { setup: (page: Page) => Promise<unknown>; login: (page: Page, path?: string) => Promise<void> };
const shotDir = process.env.LAYOUT_SHOTS_DIR;

async function noHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
}

async function shot(page: Page, name: string) {
  if (shotDir) await page.screenshot({ path: `${shotDir}/${name}.png` });
}

async function expectSupportPanel(page: Page, screenName: string) {
  const panel = page.getByRole('group', { name: 'Suporte' });
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Atendimento em horário comercial')).toBeVisible();
  const href = decodeURIComponent(await panel.getByRole('link', { name: /^Escrever email/ }).getAttribute('href') ?? '');
  expect(href).toContain(`Tela: ${screenName}`);
  // O painel inteiro cabe na janela (depois de o conteúdo carregar e o painel ser reposicionado).
  await expect(panel.getByRole('link', { name: /^Escrever email/ })).toBeVisible();
  await page.waitForTimeout(100);
  const box = (await panel.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  return panel;
}

// No desktop o painel abre ao lado do menu, sem cobrir os itens.
async function expectBesideSidebar(page: Page) {
  const panel = (await page.getByRole('group', { name: 'Suporte' }).boundingBox())!;
  const sidebar = (await page.locator('.app-navigation-slot .sidebar-card').boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(sidebar.x + sidebar.width - 1);
}

// Painel "Falar com o suporte": login, menu lateral (aberto e recolhido) e gaveta do celular.
export function registerSupportLayoutCases(helpers: Helpers) {
  for (const width of [390, 1440]) {
    test(`painel de suporte no login em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await helpers.setup(page);
      await page.goto('/');
      // Crédito da GM Tech abaixo do cartão, sem sobrepor nada; "Entrar" preenchido (fundo opaco).
      const card = (await page.locator('.login-panel').boundingBox())!;
      const credit = page.locator('.tech-credit');
      await expect(credit).toContainText('Desenvolvido por');
      await expect(credit).toContainText('GM Tech Solutions');
      expect((await credit.boundingBox())!.y).toBeGreaterThanOrEqual(card.y + card.height);
      const entrar = page.getByRole('button', { name: 'Entrar', exact: true });
      await expect(entrar).toBeEnabled();
      expect(await entrar.evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/^rgb\(/);
      await noHorizontalOverflow(page);
      await shot(page, `login-${width}`);
      for (const [name, apply] of [
        ['light', () => document.documentElement.removeAttribute('data-theme')],
        ['light-neutral', () => { document.documentElement.dataset.colorStyle = 'neutral'; }],
        ['dark-neutral', () => { document.documentElement.dataset.theme = 'dark'; }],
      ] as const) {
        await page.evaluate(apply);
        await page.waitForTimeout(300); // transição de cor dos botões
        await shot(page, `login-${width}-${name}`);
      }
      await page.evaluate(() => { document.documentElement.removeAttribute('data-color-style'); document.documentElement.dataset.theme = 'dark'; });
      // No login o acionador é carregado sob demanda; o provisório fica com aria-busy.
      const trigger = page.getByRole('button', { name: 'Falar com o suporte' });
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await trigger.click();
      const panel = await expectSupportPanel(page, 'Login');
      await expect(panel.getByRole('button', { name: /^Ver tutoriais/ })).toHaveCount(0);
      await noHorizontalOverflow(page);
      await shot(page, `support-login-${width}`);
      await page.keyboard.press('Escape');
      await expect(panel).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Falar com o suporte' })).toBeFocused();
    });

    test(`painel de suporte no menu em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await helpers.setup(page);
      await helpers.login(page, '/relatorios');
      if (width < 1000) await page.getByRole('button', { name: 'Abrir menu' }).click();
      await page.getByRole('button', { name: 'Falar com o suporte' }).click();
      const panel = await expectSupportPanel(page, 'Relatórios');
      if (width >= 1000) await expectBesideSidebar(page);
      await shot(page, `support-menu-${width}`);
      if (width >= 1000) {
        // Variações do "Visual do sistema" (só capturas para revisão).
        await page.evaluate(() => { document.documentElement.dataset.colorStyle = 'neutral'; });
        await shot(page, `support-menu-${width}-neutral`);
        await page.evaluate(() => { document.documentElement.removeAttribute('data-theme'); });
        await shot(page, `support-menu-${width}-neutral-light`);
        await page.evaluate(() => { document.documentElement.removeAttribute('data-color-style'); });
        await shot(page, `support-menu-${width}-light`);
      }
      await panel.getByRole('button', { name: /^Ver tutoriais/ }).click();
      await expect(page).toHaveURL(/\/tutoriais-interativos$/);
    });
  }

  for (const width of [390, 1440]) {
    test(`formulário "Deixe sua mensagem" em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await helpers.setup(page);
      let body = '';
      await page.route('**/api/suporte/mensagens', async (route) => {
        body = route.request().postDataBuffer()?.toString('latin1') ?? '';
        await route.fulfill({ json: { message: 'Mensagem enviada ao suporte.', anexos: 1 } });
      });
      await helpers.login(page, '/relatorios');
      if (width < 1000) await page.getByRole('button', { name: 'Abrir menu' }).click();
      await page.getByRole('button', { name: 'Falar com o suporte' }).click();
      await page.getByRole('group', { name: 'Suporte' }).getByRole('button', { name: /^Deixe sua mensagem/ }).click();
      const dialog = page.getByRole('dialog', { name: 'Deixe sua mensagem' });
      await expect(dialog).toBeVisible();
      await dialog.getByText('Sugestão').click();
      await dialog.getByLabel('Assunto', { exact: true }).fill('Relatório por convênio');
      await dialog.getByLabel('Mensagem', { exact: true }).fill('Seria ótimo ter um relatório agrupado por convênio.');
      await dialog.getByLabel(/Anexar arquivos/).setInputFiles({ name: 'print.png', mimeType: 'image/png',
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) });
      await expect(dialog.getByRole('list', { name: 'Anexos' })).toContainText('print.png');
      await noHorizontalOverflow(page);
      await shot(page, `support-form-${width}`);
      await dialog.getByRole('button', { name: 'Enviar mensagem' }).click();
      await expect(dialog.getByText('Mensagem enviada')).toBeVisible();
      expect(body).toContain('name="tipo"');
      expect(body).toContain('sugestao');
      expect(body).toContain('filename="print.png"');
      // Nome e email não vão no formulário: o servidor usa a sessão.
      expect(body).not.toContain('name="email"');
      await shot(page, `support-form-${width}-sent`);
      await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();
      await expect(dialog).toHaveCount(0);
    });
  }

  test('painel de suporte com o menu recolhido', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await helpers.setup(page);
    await helpers.login(page, '/relatorios');
    await page.getByRole('button', { name: 'Recolher menu' }).click();
    const trigger = page.getByRole('button', { name: 'Falar com o suporte' });
    await expect(trigger).toHaveAttribute('title', 'Falar com o suporte');
    await trigger.click();
    await expectSupportPanel(page, 'Relatórios');
    await expectBesideSidebar(page);
    await shot(page, 'support-menu-collapsed-1440');
  });
}
