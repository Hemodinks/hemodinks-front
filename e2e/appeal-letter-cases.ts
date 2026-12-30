import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

// #542: carta de recurso de glosa na ficha e textos por motivo em Opções → Convênios.
export function registerAppealLetterCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: { id: number; nomePaciente: string };
}) {
  const check = async (page: Page, testInfo: TestInfo, selector: string, name: string) => {
    for (const width of [1440, 820, 412, 360, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.locator(selector).evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
      const audit = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);
      await page.locator(selector).screenshot({ path: testInfo.outputPath(`${name}-${width}.png`) });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };

  test('carta de recurso: gera o PDF pela ficha e marca o envio', async ({ page }, testInfo) => {
    test.slow(); // auditoria axe em cinco larguras
    await setup(page, session);
    const calls: string[] = [];
    const letter = {
      clinica: 'Clínica Teste', clinicaCnpj: '11.222.333/0001-81', paciente: paciente.nomePaciente, convenio: 'Unimed Central de Teste', medico: 'Dra. Teste',
      hospital: 'Hospital Central', dataAtendimento: '2026-11-03T00:00:00', guiaAutorizacao: 'G-123456', guiaInternacaoOuSadt: 'S-98765',
      procedimentos: [{ codigo: '30906011', descricao: 'Angioplastia transluminal percutânea de múltiplos vasos, com implante de stent' }, { codigo: '40813185', descricao: 'Angiografia medular' }],
      valorGlosa: 1350.5, pagamentoRegistrado: false, motivoGlosa: 'Valor acima do contratado',
      justificativa: 'A glosa aponta valor acima do contratado. Solicitamos a conferência com a tabela vigente.',
      dataGlosa: '2026-11-20', prazoRecursoGlosa: '2026-12-20', dataEnvioRecursoGlosa: null as string | null,
    };
    await page.route(`**/api/pacientes/${paciente.id}/carta-recurso-glosa`, route => {
      calls.push(route.request().method());
      return route.request().method() === 'POST' ? route.fulfill({ status: 204, body: '' }) : route.fulfill({ json: letter });
    });
    await page.route(`**/api/pacientes/${paciente.id}/recurso-glosa/envio`, route => {
      const body = route.request().postDataJSON() as { dataEnvio: string };
      calls.push(JSON.stringify(body));
      letter.dataEnvioRecursoGlosa = body.dataEnvio;
      return route.fulfill({ json: { dataEnvioRecursoGlosa: body.dataEnvio } });
    });
    await login(page, '/pacientes', session);
    await page.getByRole('button', { name: `Editar ${paciente.nomePaciente}`, exact: true }).click();

    const group = page.getByRole('group', { name: 'Recurso de glosa' });
    await group.getByRole('button', { name: 'Carta de recurso' }).click();
    const dialog = page.getByRole('dialog', { name: 'Carta de recurso de glosa' });
    await expect(dialog.getByLabel('Valor glosado')).toHaveValue(/1\.350,50/);
    await check(page, testInfo, '.appeal-letter-modal', 'carta');

    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Gerar PDF' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^recurso-de-glosa-\d{4}-\d{2}-\d{2}\.pdf$/);
    await file.saveAs(testInfo.outputPath('carta.pdf'));
    expect((await readFile(testInfo.outputPath('carta.pdf'))).includes('/Subtype /Image'), 'logo da clínica no PDF').toBe(true);
    await expect(dialog.getByText('PDF gerado.', { exact: false })).toBeVisible();

    await dialog.getByLabel('Enviado em', { exact: true }).fill('01/12/2026');
    await dialog.getByRole('button', { name: 'Marcar como enviado' }).click();
    await expect(dialog.getByText('Recurso marcado como enviado em 01/12/2026.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Fechar carta de recurso' }).click();
    await expect(group.getByLabel('Recurso enviado em', { exact: true })).toHaveValue('01/12/2026');
    expect(calls.filter(call => call === 'POST')).toHaveLength(1);
    expect(calls.at(-1)).toBe(JSON.stringify({ dataEnvio: '2026-12-01', dataEnvioAtual: null }));
    for (const width of [1440, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await group.screenshot({ path: testInfo.outputPath(`ficha-${width}.png`) });
    }
  });

  test('carta de recurso: administrador edita o texto do motivo em Opções', async ({ page }, testInfo) => {
    test.slow();
    await setup(page, session);
    const reasons = [
      { id: 1, descricao: 'Documentação incompleta', justificativaRecurso: 'Texto padrão do motivo.', justificativaPersonalizada: false },
      { id: 2, descricao: 'Valor acima do contratado', justificativaRecurso: 'Outro texto.', justificativaPersonalizada: true },
    ];
    await page.route('**/api/motivos-glosa/', route => route.fulfill({ json: reasons }));
    await page.route('**/api/motivos-glosa/1/justificativa-recurso', route => route.fulfill({ json: {
      ...reasons[0], justificativaRecurso: route.request().postDataJSON().justificativaRecurso, justificativaPersonalizada: true } }));
    await page.route('**/api/convenios/', route => route.fulfill({ json: [] }));
    await login(page, '/opcoes?aba=convenios', session);
    const panel = page.locator('.appeal-texts');
    await panel.getByLabel('Justificativa').fill('Texto da clínica.');
    await panel.getByRole('button', { name: 'Salvar texto' }).click();
    await expect(panel.getByText('Texto de “Documentação incompleta” salvo.')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Voltar ao texto padrão' })).toBeVisible();
    await check(page, testInfo, '.appeal-texts', 'textos');
  });
}
