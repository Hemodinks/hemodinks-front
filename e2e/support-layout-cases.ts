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
  await expect(panel.getByText('Atendimento em horário comercial.')).toBeVisible();
  const href = decodeURIComponent(await panel.getByRole('link', { name: 'Escrever email' }).getAttribute('href') ?? '');
  expect(href).toContain(`Tela: ${screenName}`);
  // O painel inteiro cabe na janela.
  const box = (await panel.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  return panel;
}

// Painel "Falar com o suporte": login, menu lateral (aberto e recolhido) e gaveta do celular.
export function registerSupportLayoutCases(helpers: Helpers) {
  for (const width of [390, 1440]) {
    test(`painel de suporte no login em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await helpers.setup(page);
      await page.goto('/');
      await page.getByRole('button', { name: 'Falar com o suporte' }).click();
      const panel = await expectSupportPanel(page, 'Login');
      await expect(panel.getByRole('button', { name: 'Ver tutoriais' })).toHaveCount(0);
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
      await shot(page, `support-menu-${width}`);
      await panel.getByRole('button', { name: 'Ver tutoriais' }).click();
      await expect(page).toHaveURL(/\/tutoriais-interativos$/);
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
    await shot(page, 'support-menu-collapsed-1440');
  });
}
