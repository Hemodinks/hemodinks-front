import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Helpers = {
  mockApi: (page: Page) => Promise<{ whatsappRegistros: number[] }>;
  loginViaUi: (page: Page, path?: string) => Promise<void>;
};

// #417: mensagem pronta no WhatsApp a partir do evento da agenda vinculado a paciente (wa.me, sem provedor pago).
export function registerAgendaWhatsappCases({ mockApi, loginViaUi }: Helpers) {
  for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
    test(`agenda: mensagem no WhatsApp do paciente em ${viewport.name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const api = await mockApi(page);
      const start = new Date(); start.setHours(14, 30, 0, 0);
      const end = new Date(start); end.setHours(16);
      await page.route(/\/api\/events\/?(\?.*)?$/, route => route.request().method() === 'GET' ? route.fulfill({ json: [{
        id: 78, userId: 1, userName: 'Admin', title: 'Cirurgia de Maria Aparecida da Silva', description: 'Angioplastia',
        start: start.toISOString(), end: end.toISOString(), notifyMedicalProfile: false, notifyUser: false, isCompleted: false,
        createdAt: start.toISOString(), pacienteId: 42,
      }] }) : route.fallback());
      await page.route(/\/api\/pacientes\/42$/, route => route.fulfill({ json: {
        id: 42, nomePaciente: 'Maria Aparecida da Silva', telefone: '+55 (34) 99999-0000', hospital: 'Santa Genoveva - Mater Dei',
        diagnostico: 'Estenose', hospitalId: 2, arquivos: [], arquivosCount: 0,
      } }));
      await page.route('https://wa.me/**', route => route.abort());
      await loginViaUi(page, '/agenda');

      await page.locator('#agenda-event-78').first().getByRole('button', { name: 'WhatsApp do paciente' }).click();
      const dialog = page.getByRole('dialog', { name: 'Mensagem no WhatsApp' });
      const link = dialog.getByRole('link', { name: 'Abrir no WhatsApp' });
      await expect(link).toBeVisible();
      const url = new URL((await link.getAttribute('href'))!);
      expect(url.origin + url.pathname).toBe('https://wa.me/5534999990000');
      const pad = (value: number) => String(value).padStart(2, '0');
      const day = `${pad(start.getDate())}/${pad(start.getMonth() + 1)}/${start.getFullYear()}`;
      expect(url.searchParams.get('text')).toBe(`Olá, Maria! Sua cirurgia está marcada para ${day} às 14:30, no Santa Genoveva - Mater Dei.`);
      for (const sensitive of ['Aparecida', 'Silva', 'Angioplastia', 'Estenose']) expect(url.searchParams.get('text')).not.toContain(sensitive);

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const audit = await new AxeBuilder({ page }).include('.patient-whatsapp-modal').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);

      // Não navega para fora no teste: o clique só precisa registrar na trilha (sem texto).
      await page.evaluate(() => document.addEventListener('click', event => {
        if ((event.target as Element).closest('a[href^="https://wa.me"]')) event.preventDefault();
      }, true));
      await link.click();
      await expect.poll(() => api.whatsappRegistros).toEqual([42]);
    });
  }
}
