import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

// #516: aba "A receber" do Histórico de faturamento (faixas, previsão com a regra e tabela por convênio).
export function registerReceivablesCases<TSession extends Session>({ setup, login, session }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
}) {
  test('a receber: faixas, previsão explicada e convênios no histórico de faturamento', async ({ page }, testInfo) => {
    test.slow(); // auditoria axe em três larguras
    await setup(page, session);
    await page.route('**/api/faturamentos-medicos/a-receber', route => route.fulfill({ json: {
      dataReferencia: '2026-12-11T00:00:00', minimoPagamentos: 3, prazoMedioClinicaDias: 37.5, amostraClinica: 4,
      total: { quantidade: 7, valor: 2650, ate30: 1550, de31a60: 400, de61a90: 500, acima90: 200 },
      convenios: [
        { convenioId: 1, convenio: 'Unimed', prazoMedioDias: 30, amostraPagamentos: 3, usaMediaClinica: false,
          faixas: { quantidade: 4, valor: 1850, ate30: 1150, de31a60: 0, de61a90: 500, acima90: 200 } },
        { convenioId: null, convenio: 'Bradesco', prazoMedioDias: 37.5, amostraPagamentos: 1, usaMediaClinica: true,
          faixas: { quantidade: 2, valor: 700, ate30: 300, de31a60: 400, de61a90: 0, acima90: 0 } },
      ],
      previsao: { atrasado: 1100, proximos30: 1200, de31a60: 350, de61a90: 0, depois90: 0, semPrevisao: 0 },
    } }));
    await login(page, '/historico-faturamento', session);

    await page.getByRole('tab', { name: 'A receber' }).click();
    const panel = page.getByRole('region', { name: 'A receber', exact: true });
    await expect(panel).toContainText('7 cirurgias consolidadas não pagas');
    await expect(panel).toContainText('baseada no prazo médio de pagamento de cada convênio', { ignoreCase: true });
    await expect(panel.getByRole('row', { name: /Bradesco/ })).toContainText('37,5 dias (média da clínica)');

    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const audit = await new AxeBuilder({ page }).include('.billing-receivables').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);
    }
    // Cores dos indicadores: contraste também no tema escuro e no estilo de cores neutras.
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [theme, style] of [['light', 'default'], ['dark', 'default'], ['light', 'neutral']]) {
      await page.evaluate(([t, c]) => { document.documentElement.dataset.theme = t; document.documentElement.dataset.colorStyle = c; }, [theme, style]);
      await page.locator('.billing-receivables').screenshot({ path: testInfo.outputPath(`a-receber-${theme}-${style}.png`) });
      const audit = await new AxeBuilder({ page }).include('.billing-receivables').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${theme}/${style}`).toEqual([]);
    }
  });
}
