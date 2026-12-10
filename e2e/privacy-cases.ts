import { expect, test } from '@playwright/test';
import { LOGIN_PASSWORD, session } from './fixtures/session-data';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { expectNoGlobalHorizontalOverflow } from './fixtures/page-helpers';

export function registerPrivacyCases() {
  test('privacidade: oferece escolha real, persiste categorias e controla análise opcional', async ({ page }) => {
    await mockApi(page);
    let analyticsModuleRequests = 0;
    await page.route('**/newRelic*', async (route) => {
      analyticsModuleRequests += 1;
      await route.continue();
    });

    await page.goto('/');
    const banner = page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' });
    await expect(banner).toBeVisible();
    await expect.poll(() => analyticsModuleRequests).toBe(0);

    const configureButton = banner.getByRole('button', { name: 'Configurar' });
    await configureButton.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: /Preferências/ })).not.toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: /Análise/ })).not.toBeChecked();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(configureButton).toBeFocused();

    await banner.getByRole('button', { name: 'Aceitar opcionais' }).click();
    await expect(banner).toHaveCount(0);
    await expect.poll(() => analyticsModuleRequests).toBe(1);
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')))
      .toMatchObject({ necessary: true, version: '1.3', preferences: true, analytics: true });

    await page.getByRole('button', { name: 'Configurar cookies' }).click();
    await dialog.getByRole('checkbox', { name: /Preferências/ }).uncheck();
    await dialog.getByRole('checkbox', { name: /Análise/ }).uncheck();
    await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
    await expect(page).toHaveURL(/\/$/);
    // Revocation may reload the page, which rejects an in-flight evaluate; undefined keeps polling.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')).catch(() => undefined))
      .toMatchObject({ preferences: false, analytics: false });
    await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.theme')).catch(() => undefined)).toBeNull();
  });

  test('privacidade: sincroniza preferência autenticada com o backend e persiste alterações', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({
        necessary: true,
        version: '1.3',
        updatedAt: '2026-09-03T12:00:00.000Z',
        preferences: false,
        analytics: false,
      }));
    });
    const apiState = await mockApi(page, session, {
      privacyPreference: { preferences: true, analytics: true },
    });
    let analyticsModuleRequests = 0;
    await page.route('**/newRelic*', async (route) => {
      analyticsModuleRequests += 1;
      await route.continue();
    });

    await loginViaUi(page);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')))
      .toMatchObject({ necessary: true, version: '1.3', preferences: true, analytics: true });
    await expect.poll(() => analyticsModuleRequests).toBe(1);

    await page.getByRole('button', { name: 'Configurar cookies' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
    await dialog.getByRole('checkbox', { name: /Preferências/ }).uncheck();
    await dialog.getByRole('checkbox', { name: /Análise/ }).uncheck();
    await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();

    await expect.poll(() => apiState.privacyPreferencePayload).toEqual({
      documentVersion: '1.3',
      preferencesEnabled: false,
      analyticsEnabled: false,
    });
    // Revocation may reload the page, which rejects an in-flight evaluate; undefined keeps polling.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}')).catch(() => undefined))
      .toMatchObject({ preferences: false, analytics: false });
  });

  test('privacidade: mantém escolha personalizada no reload e pede nova decisão após mudança de versão', async ({ page }) => {
    await mockApi(page);
    let analyticsModuleRequests = 0;
    await page.route('**/newRelic*', async (route) => {
      analyticsModuleRequests += 1;
      await route.continue();
    });

    await page.goto('/');
    await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
      .getByRole('button', { name: 'Configurar', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
    await dialog.getByRole('checkbox', { name: /Preferências/ }).check();
    await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
    await expect.poll(() => analyticsModuleRequests).toBe(0);

    await page.reload();
    await expect(page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Configurar cookies' }).click();
    await expect(dialog.getByRole('checkbox', { name: /Preferências/ })).toBeChecked();
    await expect(dialog.getByRole('checkbox', { name: /Análise/ })).not.toBeChecked();
    await dialog.getByRole('button', { name: 'Aceitar opcionais' }).click();
    await expect.poll(() => analyticsModuleRequests).toBe(1);

    await page.evaluate(() => {
      const record = JSON.parse(localStorage.getItem('hemodinks.privacy-consent') ?? '{}');
      localStorage.setItem('hemodinks.privacy-consent', JSON.stringify({ ...record, version: '1.1' }));
    });
    await page.reload();
    await expect(page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })).toBeVisible();
  });

  test('privacidade: aviso e preferências citam só as ferramentas em uso', async ({ page }) => {
    await mockApi(page);
    await page.goto('/politica-de-privacidade');
    const notice = page.locator('.legal-document');
    await expect(notice).toContainText('New Relic');
    await expect(notice).not.toContainText(/sentry|opentelemetry/i);
    await loginViaUi(page);
    await page.getByRole('button', { name: 'Configurar cookies' }).click();
    const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
    await expect(dialog).toContainText('New Relic');
    await expect(dialog).not.toContainText(/sentry|opentelemetry/i);
  });

  test('privacidade: modal permanece acessível e contido em desktop, notebook, tablet e smartphone', async ({ page }) => {
    await mockApi(page);

    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await page.evaluate(() => localStorage.removeItem('hemodinks.privacy-consent'));
      await page.reload();
      await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
        .getByRole('button', { name: 'Configurar', exact: true }).click();

      const dialog = page.getByRole('dialog', { name: 'Configurar cookies e armazenamentos' });
      await expect(dialog).toBeVisible();
      const saveButton = dialog.getByRole('button', { name: 'Salvar preferências' });
      await saveButton.scrollIntoViewIfNeeded();
      await expect(saveButton).toBeVisible();

      const bounds = await dialog.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height + 1);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
    }
  });

  test('privacidade: rejeitar opcionais mantém login e links no rodapé autenticado', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.getByRole('complementary', { name: 'Sua privacidade no HemoDinks' })
      .getByRole('button', { name: 'Rejeitar opcionais' }).click();

    await page.getByLabel('Email').fill('gmarcone@gmail.com');
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.getByRole('button', { name: /entrar/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    const footer = page.getByRole('contentinfo', { name: 'Links legais' });
    await expect(footer.getByRole('link', { name: 'Termos de Uso' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Política de Privacidade' })).toBeVisible();
    await expect(footer.getByRole('button', { name: 'Configurar cookies' })).toBeVisible();
    expect(await page.evaluate(() => [localStorage.getItem('hemodinks.session'), sessionStorage.getItem('hemodinks.session')])).toEqual([null, null]);
  });

  test('privacidade: páginas jurídicas são públicas e responsivas', async ({ page }) => {
    let applicationApiRequests = 0;
    let restorationRequests = 0;
    let warmupRequests = 0;
    await page.route('**/api/**', async (route) => {
      if (new URL(route.request().url()).pathname === '/api/warmup') warmupRequests += 1;
      else if (new URL(route.request().url()).pathname === '/api/session/restaurar') {
        restorationRequests++;
        return route.fulfill({ status: 401, json: {} });
      } else applicationApiRequests += 1;
      await route.abort();
    });
    await page.setViewportSize({ width: 390, height: 844 });

    for (const [path, title, version] of [
      ['/termos-de-uso', 'Termos de Uso', 'Versão: 1.1'],
      ['/politica-de-privacidade', 'Aviso de Privacidade do HemoDinks', 'Versão: 1.3'],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
      await expect(page.locator('.legal-document-meta')).toContainText(version);
      const acceptance = page.getByRole('region', { name: 'Aceite dos documentos' });
      await expect(acceptance).toHaveCount(1);
      const legalDocument = page.locator('.legal-document');
      await legalDocument.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expect(acceptance).toBeVisible();
      const acknowledgement = acceptance.getByRole('checkbox', { name: /Li e estou ciente/ });
      const continueButton = acceptance.getByRole('button', { name: 'Aceitar e continuar' });
      await expect(acknowledgement).toBeVisible();
      await expect(acknowledgement).toBeDisabled();
      await expect(continueButton).toBeVisible();
      await expect(continueButton).toBeDisabled();
      const [acceptanceBox, bannerBox] = await Promise.all([
        acceptance.boundingBox(),
        page.locator('.cookie-banner').boundingBox(),
      ]);
      expect(acceptanceBox).not.toBeNull();
      expect(bannerBox).not.toBeNull();
      expect(acceptanceBox!.y + acceptanceBox!.height).toBeLessThanOrEqual(bannerBox!.y);
      await expectNoGlobalHorizontalOverflow(page);
    }
    expect(applicationApiRequests).toBe(0);
    expect(restorationRequests).toBe(2);
    expect(warmupRequests).toBe(1);
  });
}
