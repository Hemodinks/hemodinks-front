import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

// #517: indicadores por convênio no painel (tabela ordenável e destaque dos 3 de maior glosa).
export function registerInsurerIndicatorsCases<TSession extends Session>({ setup, login, session }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
}) {
  test('indicadores por convênio: tabela ordenável com destaque de glosa', async ({ page }) => {
    test.slow(); // auditoria axe em três larguras
    await setup(page, session);
    const convenio = (nome: string, valorFaturado: number, valorGlosado: number, dias: number | null) => ({
      convenioId: null, convenio: nome, cirurgias: 2, valorFaturado, valorGlosado,
      taxaGlosa: valorFaturado ? valorGlosado / valorFaturado : null,
      diasMediosConsolidacaoRecebimento: dias, amostraConsolidacaoRecebimento: dias == null ? 0 : 2,
    });
    await page.route('**/api/faturamentos-medicos/indicadores**', route => route.fulfill({ json: {
      meses: 6, inicio: '2026-07-01T00:00:00', fim: '2027-01-01T00:00:00', cirurgiasConsolidadas: 8,
      diasMediosSolicitacaoConsolidacao: 12, amostraSolicitacaoConsolidacao: 8,
      diasMediosConsolidacaoRecebimento: 31, amostraConsolidacaoRecebimento: 6,
      valorFaturado: 6500, valorGlosado: 600, taxaGlosa: 0.0923,
      convenios: [
        convenio('Bradesco', 3000, 300, 20), convenio('Unimed', 2000, 100, 30),
        convenio('Amil', 1000, 20, 45), convenio('Cassi', 500, 180, null),
      ],
    } }));
    await login(page, '/', session);

    const table = page.getByRole('region', { name: 'Por convênio' });
    await expect(table.getByRole('rowheader')).toHaveText([/Bradesco/, /Unimed/, /Amil/, /Cassi/]);
    await expect(table.getByText('Maior glosa')).toHaveCount(3);
    await table.getByRole('button', { name: 'Taxa de glosa' }).click();
    await expect(table.getByRole('rowheader').first()).toContainText('Cassi');

    for (const width of [1440, 820, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const audit = await new AxeBuilder({ page }).include('.dashboard-indicators').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);
    }
  });
}
