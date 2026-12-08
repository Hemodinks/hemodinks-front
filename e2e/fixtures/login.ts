import { expect, type Page } from '@playwright/test';
import { LOGIN_PASSWORD, session } from './session-data';

export async function loginViaUi(page: Page, initialRoute = '/', loginSession = session) {
  const restored = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/restaurar');
  await page.goto(initialRoute);
  if ((await restored).ok()) return;
  await expect(page.locator('#login-password')).toBeVisible();
  await page.getByLabel('Email').fill(loginSession.user.email);
  await page.locator('#login-password').fill(LOGIN_PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
}
