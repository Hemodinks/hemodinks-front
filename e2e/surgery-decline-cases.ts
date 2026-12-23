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
    const current = { ...paciente, dataAtendimento: null, statusCirurgia: 'NaoConsolidada', dataDeclinio: null as string | null, motivoDeclinio: null as string | null };
    const calls: { method: string; body: unknown }[] = [];
    await page.route(`http://localhost:5000/api/pacientes/${paciente.id}`, (route) =>
      route.request().method() === 'GET' ? route.fulfill({ json: current }) : route.fallback());
    await page.route(`http://localhost:5000/api/pacientes/${paciente.id}/declinio`, (route) => {
      const method = route.request().method();
      const body = method === 'POST' ? route.request().postDataJSON() : null;
      calls.push({ method, body });
      if (method === 'POST') Object.assign(current, { statusCirurgia: 'Declinada', dataDeclinio: '2026-12-20T10:00:00', motivoDeclinio: (body as { motivo: string }).motivo });
      else Object.assign(current, { statusCirurgia: 'NaoConsolidada', dataDeclinio: null, motivoDeclinio: null });
      return route.fulfill({ status: 204 });
    });
    return calls;
  }

  for (const width of [390, 1440]) {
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
}
