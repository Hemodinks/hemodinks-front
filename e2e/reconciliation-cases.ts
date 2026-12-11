import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

const previa = (confirmada: boolean) => ({
  formato: 'CSV', confirmada, aplicados: confirmada ? 1 : 0,
  resumo: { itens: 2, aBaixar: 1, jaConciliados: 0, semCorrespondencia: 1, pendentes: 0, valorPago: 800, valorGlosa: 200 },
  itens: [
    { linha: 2, guia: '123456', nomeArquivo: 'Maria Souza', dataAtendimento: '2026-11-05', valorInformado: 1000, valorPago: 800, valorGlosa: 200,
      motivoGlosa: 'Documentação incompleta', dataPagamento: '2026-11-20', pacienteId: 7, pacienteNome: 'Maria Souza', situacao: 'pago-com-glosa', mensagem: null },
    { linha: 3, guia: '999999', nomeArquivo: null, dataAtendimento: null, valorInformado: null, valorPago: 50, valorGlosa: 0,
      motivoGlosa: null, dataPagamento: null, pacienteId: null, pacienteNome: null, situacao: 'sem-correspondencia', mensagem: 'Nenhum atendimento com esta guia.' },
  ],
});

// #518: importar o demonstrativo do convênio no Faturamento (prévia, confirmação e layout em três larguras).
export function registerReconciliationCases<TSession extends Session>({ setup, login, session }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
}) {
  test('conciliação: prévia do demonstrativo e baixa só após confirmar', async ({ page }, testInfo) => {
    test.slow(); // auditoria axe em três larguras
    await setup(page, session);
    const calls: string[] = [];
    await page.route('**/api/faturamentos-medicos/conciliacao/*', (route) => {
      const confirmada = route.request().url().endsWith('/confirmar');
      calls.push(confirmada ? 'confirmar' : 'previa');
      return route.fulfill({ json: previa(confirmada) });
    });
    await login(page, '/faturamento-medico', session);

    await page.getByRole('button', { name: 'Importar demonstrativo' }).click();
    const dialog = page.getByRole('dialog', { name: 'Importar demonstrativo do convênio' });
    await dialog.getByLabel('Arquivo do demonstrativo').setInputFiles({
      name: 'demonstrativo.csv', mimeType: 'text/csv', buffer: Buffer.from('guia;valor_pago\n123456;800,00\n'),
    });
    await expect(dialog.getByRole('row', { name: /Maria Souza/ })).toContainText('Pago com glosa');
    await expect(dialog.getByRole('row', { name: /999999/ })).toContainText('Sem correspondência');
    expect(calls).toEqual(['previa']);

    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await dialog.screenshot({ path: testInfo.outputPath(`conciliacao-${width}.png`) });
      const audit = await new AxeBuilder({ page }).include('.billing-reconciliation-modal').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${width}px`).toEqual([]);
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await dialog.getByRole('button', { name: 'Confirmar baixa de 1 atendimento' }).click();
    await expect(dialog).toContainText('1 atendimento baixado com sucesso.');
    expect(calls).toEqual(['previa', 'confirmar']);
  });
}
