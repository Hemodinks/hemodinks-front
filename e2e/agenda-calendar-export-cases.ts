import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

type Helpers = {
  mockApi: (page: Page) => Promise<unknown>;
  loginViaUi: (page: Page, path?: string) => Promise<void>;
};

// #416: "Adicionar à minha agenda" em cirurgia vinculada: .ics e Google Agenda só com o mínimo, em 1440/820/390 px.
export function registerAgendaCalendarExportCases({ mockApi, loginViaUi }: Helpers) {
  for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'tablet', width: 820, height: 1180 }, { name: 'mobile', width: 390, height: 844 }]) {
    test(`agenda: adicionar cirurgia ao calendário pessoal em ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await mockApi(page);
      const start = new Date(); start.setHours(14, 0, 0, 0);
      const end = new Date(start); end.setHours(16);
      await page.route(/\/api\/events\/?(\?.*)?$/, route => route.request().method() === 'GET' ? route.fulfill({ json: [{
        id: 77, userId: 1, userName: 'Admin', title: 'Cirurgia de Maria Aparecida da Silva', description: 'Angioplastia; CPF 123.456.789-09',
        start: start.toISOString(), end: end.toISOString(), notifyMedicalProfile: false, notifyUser: false, isCompleted: false,
        createdAt: start.toISOString(), pacienteId: 42,
      }] }) : route.fallback());
      await page.route(/\/api\/pacientes\/42$/, route => route.fulfill({ json: {
        id: 42, nomePaciente: 'Maria Aparecida da Silva', hospital: 'Santa Genoveva - Mater Dei', hospitalId: 2, arquivos: [], arquivosCount: 0,
      } }));
      await loginViaUi(page, '/agenda');

      const card = page.locator('#agenda-event-77').first();
      await card.getByText('Adicionar à minha agenda', { exact: true }).click();
      const google = card.getByRole('link', { name: 'Abrir no Google Agenda' });
      await expect(google).toBeVisible();
      const url = new URL((await google.getAttribute('href'))!);
      expect(url.searchParams.get('text')).toBe('Cirurgia — MS');
      expect(url.searchParams.get('location')).toBe('Santa Genoveva - Mater Dei');

      const download = page.waitForEvent('download');
      await card.getByRole('button', { name: 'Baixar arquivo .ics' }).click();
      const file = await download;
      expect(file.suggestedFilename()).toMatch(/^cirurgia-\d{4}-\d{2}-\d{2}\.ics$/);
      const ics = await readFile(await file.path(), 'utf-8');
      expect(ics).toContain('SUMMARY:Cirurgia — MS');
      for (const sensitive of ['Maria', 'Aparecida', 'Angioplastia', '123.456.789-09']) expect(ics).not.toContain(sensitive);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const box = await card.locator('.agenda-add-calendar-options').boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      const audit = await new AxeBuilder({ page }).include('#agenda-event-77').analyze();
      expect(audit.violations.filter(issue => issue.impact === 'serious' || issue.impact === 'critical')).toEqual([]);
    });
  }
}
