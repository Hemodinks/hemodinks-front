import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };
type ApiState = { updatedPacientePayload: Record<string, unknown> | null };

// #515: prazos de recurso de glosa no painel, no cadastro do paciente e em Opções → Convênios.
export function registerGlosaDeadlineCases<TSession extends Session>({ setup, login, session, paciente }: {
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

  test('recurso de glosa: painel lista o prazo vencido e o cadastro grava as datas', async ({ page }) => {
    test.slow(); // auditoria axe em três larguras
    const state = await setup(page, session);
    await page.route('**/api/dashboard/summary', route => route.fulfill({ json: {
      usersCount: 1, activeUsersCount: 1, pacientesCount: 1, activePatientsCount: 1, pendingPaymentsCount: 0,
      patientFilesCount: 0, upcomingEventsCount: 0, cirurgiasNaoConsolidadasCount: 0, cirurgiasAReceberCount: 1,
      valorAReceber: 100, faturamentoMensal: [], glosasPrazoAVencerCount: 0, glosasPrazoVencidoCount: 1,
      glosasPrazoRecurso: [{ pacienteId: paciente.id, nomePaciente: paciente.nomePaciente, convenio: 'Particular',
        valorGlosa: 150, prazoRecursoGlosa: '2026-11-20', vencido: true }],
    } }));
    await login(page, '/', session);

    const block = page.getByRole('region', { name: 'Prazos de recurso de glosa' });
    await expect(block).toContainText('1 vencido');
    await expectAccessibleWithoutOverflow(page, '.dashboard-workspace');
    await page.setViewportSize({ width: 1440, height: 900 });
    await block.getByRole('button', { name: /Venceu em 20\/11\/2026/ }).click();

    await expect(page.getByRole('heading', { name: 'Editar paciente' })).toBeVisible();
    const group = page.getByRole('group', { name: 'Recurso de glosa' });
    await group.getByLabel('Data da glosa', { exact: true }).fill('01/11/2026');
    await group.getByLabel('Prazo do recurso', { exact: true }).fill('20/01/2099');
    await group.getByLabel('Recurso enviado em', { exact: true }).fill('15/11/2026');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Paciente atualizado.')).toBeVisible();
    expect(state.updatedPacientePayload).toMatchObject({
      dataGlosa: '2026-11-01', prazoRecursoGlosa: '2099-01-20', dataEnvioRecursoGlosa: '2026-11-15',
    });
  });

  test('recurso de glosa: Opções → Convênios salva os dias do convênio (só administrador)', async ({ page }) => {
    test.slow(); // auditoria axe em três larguras
    await setup(page, session);
    const puts: unknown[] = [];
    await page.route('**/api/convenios/', route => route.fulfill({ json: [{ idConvenio: 7, descricaoConvenio: 'Particular', prazoRecursoGlosaDias: null }] }));
    await page.route('**/api/convenios/7/prazo-recurso-glosa', route => {
      puts.push(route.request().postDataJSON());
      return route.fulfill({ json: { idConvenio: 7, descricaoConvenio: 'Particular', prazoRecursoGlosaDias: 30 } });
    });
    await login(page, '/opcoes', session);

    await page.getByRole('button', { name: 'Convênios', exact: true }).click();
    await expect(page).toHaveURL(/aba=convenios/);
    await page.getByLabel('Particular', { exact: true }).fill('30');
    await page.getByRole('button', { name: 'Salvar prazo de Particular' }).click();
    await expect(page.getByText('Prazo de 30 dias salvo para Particular.')).toBeVisible();
    expect(puts).toEqual([{ prazoRecursoGlosaDias: 30 }]);
    await expectAccessibleWithoutOverflow(page, '.options-workspace');
  });

  test('recurso de glosa: Médico não vê a aba Convênios', async ({ page }) => {
    const medico = { ...session, user: { ...session.user, perfilId: 2 } };
    await setup(page, medico);
    await login(page, '/opcoes?aba=convenios', medico);
    await expect(page.getByRole('button', { name: 'Convênios', exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Prazo de recurso de glosa' })).toHaveCount(0);
  });
}
