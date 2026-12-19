import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };
type ApiState = { pendenciasCirurgiaPayload: Record<string, unknown> | null };

// #519: pendências antes da cirurgia no painel e regras da clínica em Opções → Configurações.
export function registerSurgeryReadinessCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<ApiState>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: { id: number; nomePaciente: string };
}) {
  const expectAccessibleWithoutOverflow = async (page: Page, selector: string) => {
    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const audit = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);
    }
  };

  test('antes da cirurgia: painel lista o que falta e abre a ficha do paciente', async ({ page }) => {
    test.slow(); // auditoria axe em três larguras
    await setup(page, session);
    await page.route('**/api/dashboard/summary', route => route.fulfill({ json: {
      usersCount: 1, activeUsersCount: 1, pacientesCount: 1, activePatientsCount: 1, pendingPaymentsCount: 0,
      patientFilesCount: 0, upcomingEventsCount: 1, cirurgiasComPendenciaCount: 1, pendenciasCirurgiaDias: 7,
      pendenciasCirurgia: [{ eventId: 3, pacienteId: paciente.id, nomePaciente: paciente.nomePaciente,
        dataCirurgia: '2026-12-02T00:00:00', diaInteiro: true, pendencias: ['Guia', 'Opme'] }],
    } }));
    await login(page, '/', session);

    const block = page.getByRole('region', { name: 'Antes da cirurgia' });
    await expect(block).toContainText('1 cirurgia dos próximos 7 dias com pendência');
    await expectAccessibleWithoutOverflow(page, '.dashboard-workspace');
    await page.setViewportSize({ width: 1440, height: 900 });
    await block.getByRole('button', { name: /sem guia, sem OPME/ }).click();
    await expect(page.getByRole('heading', { name: 'Editar paciente' })).toBeVisible();
  });

  test('antes da cirurgia: administrador salva as regras da clínica', async ({ page }) => {
    test.slow();
    const state = await setup(page, session);
    await login(page, '/opcoes', session);

    const dias = page.getByLabel('Avisar com quantos dias de antecedência');
    await expect(dias).toHaveValue('7');
    await dias.fill('10');
    await page.getByRole('switch', { name: 'Exigir ao menos um documento anexado' }).check();
    await page.getByRole('button', { name: 'Salvar regras' }).click();
    await expect(page.getByText('Regras de pendências antes da cirurgia salvas para a clínica.')).toBeVisible();
    expect(state.pendenciasCirurgiaPayload).toEqual({ dias: 10, exigirOpme: false, exigirDocumento: true });
    await expectAccessibleWithoutOverflow(page, '.options-workspace');
  });

  for (const width of [320, 390, 820, 1440]) {
    test(`antes da cirurgia: exigências da clínica impedem salvar o paciente em ${width}px`, async ({ page }, info) => {
      await setup(page, session);
      const message = 'Anexe ao menos um documento: a clínica exige um arquivo para salvar o paciente.';
      const pendentes: unknown[] = [];
      let uploads = 0;
      await page.route(`**/api/pacientes/${paciente.id}`, route => {
        if (route.request().method() !== 'PUT') return route.fallback();
        const { arquivosPendentes } = route.request().postDataJSON() as { arquivosPendentes: number };
        pendentes.push(arquivosPendentes);
        return arquivosPendentes > 0 ? route.fallback() : route.fulfill({ status: 400, json: { message } });
      });
      await page.route(`**/api/pacientes/${paciente.id}/arquivos`, route => {
        uploads += 1;
        return route.fulfill({ status: 201, json: { id: 1, nomeOriginal: 'guia.pdf', contentType: 'application/pdf', tamanhoBytes: 4, url: 'guia.pdf', dataUpload: '2026-12-15T00:00:00' } });
      });
      await login(page, `/pacientes/${paciente.id}`, session);
      await page.setViewportSize({ width, height: 900 });
      const save = page.getByRole('button', { name: 'Salvar alterações', exact: true });
      await save.click();
      await expect(page.getByText(message, { exact: true })).toBeInViewport();
      expect(uploads).toBe(0);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: info.outputPath(`exigencia-${width}.png`) });

      await page.locator('.patient-form-panel input[type="file"]').setInputFiles({ name: 'guia.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF') });
      await save.click();
      await expect(page.getByText('Paciente atualizado.', { exact: true })).toBeVisible();
      expect(pendentes).toEqual([0, 1]);
      expect(uploads).toBe(1);
    });
  }
}
