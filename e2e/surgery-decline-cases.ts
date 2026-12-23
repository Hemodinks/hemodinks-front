import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

// "Paciente desistiu": a ficha marca a cirurgia como Declinada (com motivo) e permite desfazer, no celular e no desktop.
export function registerSurgeryDeclineCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: Record<string, unknown> & { id: number; nomePaciente: string };
}) {
  const noOverflow = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  // A ficha do paciente vem sem consolidação; o declínio muda só os campos dele, como a API.
  async function routeDecline(page: Page) {
    const current = { ...paciente, dataAtendimento: null, statusCirurgia: 'NaoConsolidada', dataDeclinio: null as string | null, motivoDeclinio: null as string | null,
      descricaoMotivoDeclinio: null as string | null };
    const calls: { method: string; body: unknown }[] = [];
    await page.route(`http://localhost:5000/api/pacientes/${paciente.id}`, (route) =>
      route.request().method() === 'GET' ? route.fulfill({ json: current }) : route.fallback());
    await page.route(`http://localhost:5000/api/pacientes/${paciente.id}/declinio`, (route) => {
      const method = route.request().method();
      const body = method === 'POST' ? route.request().postDataJSON() : null;
      calls.push({ method, body });
      if (method === 'POST') Object.assign(current, { statusCirurgia: 'Declinada', dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: (body as { motivo: string }).motivo,
        descricaoMotivoDeclinio: (body as { descricao?: string }).descricao ?? null });
      else Object.assign(current, { statusCirurgia: 'NaoConsolidada', dataDeclinio: null, motivoDeclinio: null, descricaoMotivoDeclinio: null });
      return route.fulfill({ status: 204 });
    });
    return calls;
  }

  for (const width of [390, 1440]) {
    test(`paciente desistiu: "Outro motivo" pede a descrição em ${width}px`, async ({ page }, info) => {
      test.slow();
      await setup(page, session);
      const calls = await routeDecline(page);
      await login(page, `/pacientes/${paciente.id}`, session);
      await page.setViewportSize({ width, height: 900 });
      await page.getByRole('button', { name: 'Paciente desistiu' }).click();
      const dialog = page.getByRole('dialog', { name: 'Paciente desistiu da cirurgia?' });
      const confirm = dialog.getByRole('button', { name: 'Marcar como declinada' });
      await expect(dialog.getByRole('list', { name: 'O que acontece' })).toBeVisible();
      await page.screenshot({ path: info.outputPath(`outro-antes-${width}.png`) });
      await dialog.getByRole('radio', { name: 'Outro motivo' }).check();
      const detail = dialog.getByLabel('Descreva o motivo');
      await expect(detail).toBeVisible();
      await expect(confirm).toBeDisabled();
      await detail.fill('Paciente mudou de cidade');
      await expect(dialog.getByText('24/500 caracteres')).toBeVisible();
      await expect(confirm).toBeEnabled();
      await noOverflow(page);
      expect((await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`outro-texto-${width}.png`) });
      await confirm.click();
      await expect(page.locator('.surgery-status-current')).toContainText('Outro motivo: Paciente mudou de cidade');
      expect(calls[0]).toEqual({ method: 'POST', body: { motivo: 'Outro', descricao: 'Paciente mudou de cidade' } });
      await page.locator('.surgery-status-indicator').scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath(`outro-ficha-${width}.png`) });
    });

    test(`paciente desistiu: declinar e desfazer na ficha em ${width}px`, async ({ page }, info) => {
      test.slow();
      await setup(page, session);
      const calls = await routeDecline(page);
      await login(page, `/pacientes/${paciente.id}`, session);
      await page.setViewportSize({ width, height: 900 });

      const status = page.locator('.surgery-status-current');
      await expect(status).toContainText('Não consolidada');
      const decline = page.getByRole('button', { name: 'Paciente desistiu' });
      await expect(decline).toBeVisible();
      await noOverflow(page);
      await page.screenshot({ path: info.outputPath(`antes-${width}.png`) });
      await decline.click();

      const dialog = page.getByRole('dialog', { name: 'Paciente desistiu da cirurgia?' });
      const confirm = dialog.getByRole('button', { name: 'Marcar como declinada' });
      await expect(confirm).toBeDisabled();
      await dialog.getByRole('radio', { name: 'Sem autorização do convênio' }).check();
      await noOverflow(page);
      expect((await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`motivo-${width}.png`) });
      await confirm.click();

      await expect(status).toContainText('Declinada');
      await expect(status).toContainText('em 20/12/2026 · Sem autorização do convênio');
      await expect(page.getByLabel('Cirurgias Consolidadas', { exact: true })).toBeDisabled();
      await expect(page.getByRole('button', { name: 'Paciente desistiu' })).toHaveCount(0);
      expect(calls[0]).toEqual({ method: 'POST', body: { motivo: 'SemAutorizacaoConvenio' } });
      await noOverflow(page);
      expect((await new AxeBuilder({ page }).include('.patient-form-panel').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`declinada-${width}.png`) });

      await page.getByRole('button', { name: 'Desfazer', exact: true }).click();
      await page.getByRole('dialog', { name: 'Desfazer o declínio?' }).getByRole('button', { name: 'Desfazer', exact: true }).click();
      await expect(status).toContainText('Não consolidada');
      await expect(page.getByLabel('Cirurgias Consolidadas', { exact: true })).toBeEnabled();
      expect(calls[1]?.method).toBe('DELETE');
    });
  }

  // Só teclado: abrir, escolher o motivo pelas setas, fechar com Esc e confirmar. O botão que abriu o diálogo some
  // depois de confirmar ("Paciente desistiu" vira "Desfazer"), então o foco não pode cair no vazio (body).
  test('paciente desistiu: fluxo completo só pelo teclado, sem perder o foco', async ({ page }) => {
    test.slow();
    await setup(page, session);
    const calls = await routeDecline(page);
    await login(page, `/pacientes/${paciente.id}`, session);
    await page.setViewportSize({ width: 1440, height: 900 });
    const focusedInside = (selector: string) => page.evaluate((s) => !!document.activeElement?.closest(s), selector);
    const focusedLabel = () => page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el && el !== document.body ? (el.getAttribute('aria-label') || el.textContent || el.tagName).trim() : 'body';
    });

    const decline = page.getByRole('button', { name: 'Paciente desistiu' });
    await decline.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Paciente desistiu da cirurgia?' });
    await expect(dialog).toBeVisible();
    await expect.poll(() => focusedInside('[role="dialog"]')).toBe(true);
    // O foco não sai do diálogo com Tab nem com Shift+Tab.
    for (const key of [...Array(8).fill('Tab'), ...Array(8).fill('Shift+Tab')]) {
      await page.keyboard.press(key);
      expect(await focusedInside('[role="dialog"]')).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(decline).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    const first = dialog.getByRole('radio').first();
    await first.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowDown');
    await expect(dialog.getByRole('radio', { name: 'Sem autorização do convênio' })).toBeChecked();
    const confirm = dialog.getByRole('button', { name: 'Marcar como declinada' });
    await expect(confirm).toBeEnabled();
    while (!await confirm.evaluate((el) => el === document.activeElement)) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('.surgery-status-current')).toContainText('Declinada');
    expect(calls[0]).toEqual({ method: 'POST', body: { motivo: 'SemAutorizacaoConvenio' } });
    await expect.poll(focusedLabel).not.toBe('body');

    const undo = page.getByRole('button', { name: 'Desfazer', exact: true });
    await undo.focus();
    await page.keyboard.press('Enter');
    const undoDialog = page.getByRole('dialog', { name: 'Desfazer o declínio?' });
    await expect(undoDialog).toBeVisible();
    await undoDialog.getByRole('button', { name: 'Desfazer', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.surgery-status-current')).toContainText('Não consolidada');
    await expect.poll(focusedLabel).not.toBe('body');
  });
}
