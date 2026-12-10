import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { settleStyleTransitions } from './theme-audit';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { chooseTheme, expectNoGlobalHorizontalOverflow } from './fixtures/page-helpers';

export function registerDashboardWarmupCases() {
  test('dashboard operacional preserva fundo, tema e navegação nas larguras solicitadas', async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await mockApi(page);
    await loginViaUi(page, '/dashboard');
    await expect(page.getByRole('heading', { name: /^(Bom dia|Boa tarde|Boa noite), George$/ })).toBeVisible();
    await expect(page.locator('.dashboard-skeleton')).toHaveCount(0);
    if (await page.locator('html').getAttribute('data-theme') === 'dark') await chooseTheme(page, 'Claro');
    const background = await page.locator('.app-shell').evaluate(el => {
      const style = getComputedStyle(el);
      return { image: style.backgroundImage, size: style.backgroundSize, position: style.backgroundPosition, attachment: style.backgroundAttachment };
    });
    expect(background.image).toContain('plano-de-fundo.jpg');
    expect(background.size.split(', ').every(value => value === 'cover')).toBe(true);
    expect(background.position.split(', ').every(value => value === '50% 50%')).toBe(true);
    expect(background.attachment.split(', ').every(value => value === 'fixed')).toBe(true);
    for (const selector of ['.dashboard-stat', '.side-nav-patients', '.dashboard-actions button', '.dashboard-pending']) {
      const style = await page.locator(selector).first().evaluate(el => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }));
      expect(style.background).toMatch(/(?:0\.3|30%)/);
      expect(style.opacity).toBe('1');
    }
    for (const selector of ['.dashboard-stat', '.dashboard-actions button']) {
      const card = page.locator(selector).first();
      await card.hover();
      await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toContain('1.025');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect.poll(() => card.evaluate(el => getComputedStyle(el).transform)).toBe('none');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.mouse.move(0, 0);
    }
    for (const width of [1440, 1366, 1280, 1024, 768, 430, 390, 360]) {
      await page.setViewportSize({ width, height: width === 768 ? 430 : 900 });
      await expectNoGlobalHorizontalOverflow(page);
      await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
      const menu = await page.locator('.user-menu-panel').boundingBox();
      expect(menu!.x).toBeGreaterThanOrEqual(0);
      expect(menu!.x + menu!.width).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      if (width <= 980) {
        await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
        await expect(page.getByRole('dialog', { name: 'Menu do sistema' })).toBeVisible();
        await page.keyboard.press('Escape');
      }
      await page.screenshot({ path: testInfo.outputPath(`dashboard-light-${width}.png`), fullPage: true });
      await chooseTheme(page, 'Escuro');
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await settleStyleTransitions(page);
      await expectNoGlobalHorizontalOverflow(page);
      await page.screenshot({ path: testInfo.outputPath(`dashboard-dark-${width}.png`), fullPage: true });
      if (width === 1440 || width === 390) {
        const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(audit.violations.filter(item => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);
      }
      await chooseTheme(page, 'Claro');
    }
    await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Novo paciente', exact: true })).toBeVisible();
  });


  test('transparência é consistente entre módulos e controles de ação', async ({ page }, testInfo) => {
    await mockApi(page);
    await loginViaUi(page, '/dashboard');
    async function expectAlpha(selector: string, alpha: string) {
      const elements = page.locator(selector);
      await expect(elements.first()).toBeVisible();
      for (const element of await elements.all()) {
        if (!await element.isVisible()) continue;
        const style = await element.evaluate(el => ({ background: getComputedStyle(el).backgroundColor, opacity: getComputedStyle(el).opacity }));
        expect(style.background).toContain(`/ ${alpha})`);
        expect(style.opacity).toBe('1');
      }
    }
    await expectAlpha('.side-nav button', '0.3');
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Usuários/ }).click();
    await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toBeVisible();
    await expect(page.locator('.row-actions .icon-button').first()).toBeVisible();
    await expectAlpha('.side-nav button', '0.3');
    await expectAlpha('.row-actions .icon-button', '0.4');
    // Excluir saiu da linha de usuários (menu "⋯"); o botão de perigo da linha é conferido em Grupos médicos.
    await page.screenshot({ path: testInfo.outputPath('usuarios-transparencia.png'), fullPage: true });
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Grupos médicos/ }).click();
    await page.locator('.row-actions .icon-button.danger').first().hover();
    await expectAlpha('.row-actions .icon-button.danger', '0.4');
    await page.getByRole('navigation', { name: 'Navegação principal' }).getByRole('button', { name: /^Usuários/ }).click();
    await page.getByRole('button', { name: 'Novo usuário', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Novo usuário', exact: true })).toBeVisible();
    await expectAlpha('.date-picker-button, .form-panel .primary-action', '0.4');
    await expectAlpha('.side-nav button', '0.3');
    await page.screenshot({ path: testInfo.outputPath('formulario-transparencia.png'), fullPage: true });
  });


  test('warmup: pending request leaves login usable and reload does not repeat it', async ({ page }) => {
    await mockApi(page);
    let calls = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/warmup', async route => {
      calls++;
      expect(route.request().headers()['authorization']).toBeUndefined();
      expect(route.request().headers()['x-clinica-slug']).toBeUndefined();
      await pending;
      await route.fulfill({ status: 204 }).catch(() => {});
    });
    await page.goto('/');
    await expect.poll(() => calls).toBe(1);
    await loginViaUi(page);
    await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
    release();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
    expect(calls).toBe(1);
  });

  test('warmup: failure does not prevent the existing login flow', async ({ page }) => {
    await mockApi(page);
    let calls = 0;
    await page.route('**/api/warmup', route => { calls++; return route.fulfill({ status: 503 }); });
    await page.goto('/');
    await expect.poll(() => calls).toBe(1);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await loginViaUi(page);
    await expect(page.getByRole('heading', { name: 'Painel inicial', exact: true })).toBeVisible();
    expect(calls).toBe(1);
  });
}
