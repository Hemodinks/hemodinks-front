import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number; id: number } };

const surgery = { data: '2026-11-10T00:00:00', convenio: 'Bradesco Saúde', procedimento: 'Embolização de aneurisma cerebral por oclusão sacular com dispositivo' };
const statement = {
  medicoUserId: 7, medico: 'Dra. Fernanda Albuquerque de Vasconcelos', ano: 2026, mes: 11,
  resumo: { cirurgias: 3, faturado: 128300, pago: 8500, glosado: 1500, aReceber: 118000, pagasSemValor: 1 },
  cirurgias: [
    { ...surgery, pacienteId: 11, paciente: 'Maria Aparecida dos Santos Oliveira', faturado: 10000, pago: 8500, glosado: 1500, aReceber: 0, statusPago: true },
    { ...surgery, pacienteId: 12, paciente: 'João Batista Lima', faturado: 118000, pago: null, glosado: 0, aReceber: 118000, statusPago: false },
    { ...surgery, pacienteId: 13, paciente: 'Ana Souza', faturado: 300, pago: null, glosado: 0, aReceber: 0, statusPago: true },
  ],
  participacoesAuxiliar: [{ ...surgery, pacienteId: 14, paciente: 'Helena Costa', cirurgiao: 'Dr. Paulo Nunes' }],
};

// #543: aba "Extrato" do Histórico (médico, mês, totais, auxiliar e PDF).
export function registerDoctorStatementCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: Record<string, unknown>;
}) {
  test('extrato do médico: escolha, totais, PDF e layout em desktop e celular', async ({ page }, testInfo) => {
    test.slow();
    await setup(page, session);
    await page.route(/\/api\/faturamentos-medicos\/?\?/, route => route.fulfill({ json: {
      items: [{ ...paciente, medicoUserId: 7, medico: statement.medico, dataAtendimento: '2026-11-10T00:00:00' }], totalItems: 1, totalPages: 1, page: 1, pageSize: 100,
    } }));
    const requests: URL[] = [];
    await page.route('**/api/faturamentos-medicos/extrato-medico?**', route => {
      requests.push(new URL(route.request().url()));
      return route.fulfill({ json: statement });
    });
    await login(page, '/historico-faturamento', session);

    await page.getByRole('tab', { name: 'Extrato' }).click();
    const panel = page.getByRole('region', { name: 'Extrato do médico' });
    const doctor = panel.getByRole('combobox', { name: 'Médico' });
    await doctor.selectOption('7');
    await panel.getByRole('combobox', { name: 'Mês' }).selectOption('11');
    await expect(panel.getByRole('row', { name: /João Batista Lima/ })).toContainText('A receber');
    const query = requests.at(-1)!.searchParams;
    expect([query.get('medicoUserId'), query.get('ano'), query.get('mes')]).toEqual(['7', '2026', '11']);
    await expect(panel).toContainText('nem sempre é igual ao faturado');

    const [file] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: 'Baixar PDF' }).click()]);
    expect(file.suggestedFilename()).toBe('extrato-dra-fernanda-albuquerque-de-vasconcelos-2026-11.pdf');
    await file.saveAs(testInfo.outputPath('extrato.pdf'));
    expect((await readFile(testInfo.outputPath('extrato.pdf'))).includes('/Subtype /Image'), 'logo da clínica no PDF').toBe(true);

    for (const width of [1440, 820, 412, 360, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: `${width}px` }).toBe(true);
      const audit = await new AxeBuilder({ page }).include('.statement-panel').include('.billing-history-tabs').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${width}px`).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`extrato-${width}.png`), fullPage: true });
    }
    for (const [theme, style] of [['light', 'default'], ['dark', 'default'], ['light', 'neutral']]) {
      await page.evaluate(([t, c]) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.colorStyle = c; }, [theme, style]);
      const audit = await new AxeBuilder({ page }).include('.statement-panel').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${theme}/${style}`).toEqual([]);
    }
  });
}
