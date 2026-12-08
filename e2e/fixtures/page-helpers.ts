import { expect, type Page, type TestInfo } from '@playwright/test';
import { loginViaUi } from './login';

// Tema pelo menu "Visual do sistema" (substitui o antigo botão de tema). Fecha o menu ao final.
export async function chooseTheme(page: Page, option: 'Claro' | 'Escuro') {
  const menu = page.getByRole('group', { name: 'Visual do sistema' });
  if (!(await menu.count())) await page.getByRole('button', { name: 'Visual do sistema', exact: true }).click();
  await menu.getByRole('button', { name: option, exact: true }).click();
  if (await menu.count()) await page.keyboard.press('Escape');
}

export async function expectNoGlobalHorizontalOverflow(page: Page) {
  await expect(page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).resolves.toBe(true);
}

export async function expectTableRowVisible(page: Page, tableSelector: string, rowText: string, loadingText: string) {
  await expect(page.getByText(loadingText)).toHaveCount(0);
  await expect(page.locator(`${tableSelector} tbody tr`, { hasText: rowText }).first()).toBeVisible();
}

export async function captureRouteScreenshot(page: Page, testInfo: TestInfo, route: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 860 : 900 });
  await loginViaUi(page, route);
  if (route === '/relatorios') {
    await expect(page.getByText('Consulta analítica')).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath(`${route.replace('/', '') || 'home'}-${width}.png`), fullPage: true });
  await expectNoGlobalHorizontalOverflow(page);
}

export async function captureCurrentScreenshot(page: Page, testInfo: TestInfo, name: string, width: number) {
  await page.setViewportSize({ width, height: width < 600 ? 860 : 900 });
  await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), fullPage: true });
  await expectNoGlobalHorizontalOverflow(page);
}


export async function openReportsTutorial(page: Page) {
  await expect(page.locator('[data-tour="reports-overview"]')).toBeVisible();
  const helpButton = page.getByRole('complementary', { name: 'Ajuda contextual' })
    .getByRole('button', { name: /abrir ajuda de relatórios/i });
  await expect(helpButton).toBeVisible();
  await helpButton.click();
  const startButton = page.getByRole('button', { name: /iniciar missão: dominar os relatórios|reiniciar missão: dominar os relatórios/i });
  await expect(startButton).toBeVisible();
  await startButton.click();
  await expect(page.locator('.tutorial-mission-popover')).toBeVisible();
}

export async function expectActiveTourTarget(page: Page, target: string) {
  await expect(page.locator(`[data-tour="${target}"]`)).toHaveClass(/driver-active-element/);
}
