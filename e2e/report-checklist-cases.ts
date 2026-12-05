import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { registerExportConsistencyCases } from './export-consistency-cases';

type Helpers = {
  mockApi: (page: Page) => Promise<unknown>;
  loginViaUi: (page: Page, path?: string) => Promise<void>;
  mockMedical: (page: Page) => Promise<unknown>;
  loginMedical: (page: Page, path: string) => Promise<void>;
  patient: Record<string, unknown>;
};

async function mockRecords(page: Page, helpers: Helpers, medical = false) {
  await (medical ? helpers.mockMedical(page) : helpers.mockApi(page));
  const date = new Date().toISOString();
  const records = [
    { ...helpers.patient, id: 171, nomePaciente: 'Paciente Checklist Pago', medicoUserId: 1, medico: 'Ana Hemodinks', pagamento: '150,00', statusPago: true, data: date, dataAtendimento: date },
    { ...helpers.patient, id: 172, nomePaciente: 'Paciente Outro Atendimento', medicoUserId: 2, medico: 'Outro Médico', pagamento: '250,00', statusPago: false, data: date, dataAtendimento: date },
  ];
  await page.route('**/api/faturamentos-medicos/**', route => route.fulfill({ json: { items: records, page: 1, pageSize: 100, totalItems: records.length, totalPages: 1 } }));
}

// Em Relatórios, o botão de motivos fica nos "Detalhes" (linha expansível) de cada cirurgia.
async function openReportRecord(page: Page, patientName: string) {
  await page.getByRole('button', { name: `Detalhes de ${patientName}`, exact: true }).click();
}

// Exportação dos relatórios: painel aberto pelo botão "Exportar" (fecha a cada arquivo gerado).
async function openReportExport(page: Page) {
  await page.getByRole('button', { name: 'Exportar', exact: true }).click();
}

export function registerReportChecklistCases(helpers: Helpers) {
  registerExportConsistencyCases(helpers);
  // Regressão: com o menu lateral expandido, a regra de ações do faturamento (grid-column: 3 / -1) criava colunas
  // implícitas e os grupos de filtros ficavam em duas colunas desiguais, com campos sobrepostos.
  for (const width of [1280, 1440]) {
    test(`relatórios: filtros agrupados sem sobreposição com menu expandido em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockRecords(page, helpers);
      await helpers.loginViaUi(page, '/relatorios');
      await page.getByRole('button', { name: /^Filtros dos relatórios/ }).click();
      await expect(page.getByRole('group', { name: 'Período', exact: true })).toBeVisible();
      const layout = await page.evaluate(() => {
        const content = document.querySelector('.reports-filters-content') as HTMLElement;
        const columns = getComputedStyle(content).gridTemplateColumns.split(' ').length;
        const problems: string[] = [];
        for (const group of document.querySelectorAll('.reports-filter-group-fields')) {
          const boxes = [...group.children].map((field) => ({ field, box: field.getBoundingClientRect() }));
          for (const { field, box } of boxes) {
            if (field.scrollWidth > box.width + 1) problems.push(`estouro: ${field.textContent?.slice(0, 40)}`);
            for (const other of boxes) {
              if (other.field === field) continue;
              const overlap = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left) > 1
                && Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top) > 1;
              if (overlap) problems.push(`sobreposição: ${field.textContent?.slice(0, 40)}`);
            }
          }
        }
        return { columns, problems };
      });
      expect(layout.columns).toBe(1);
      expect(layout.problems).toEqual([]);
    });
  }
  for (const width of [390, 820, 1440]) {
    test(`relatórios: dados e valores do atendimento fechados em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockRecords(page, helpers);
      await helpers.loginViaUi(page, '/relatorios');
      // Resultados em tabela: a linha mostra o essencial e "Detalhes" expande dados, valores e checklist.
      const row = page.locator('.reports-table tbody tr').filter({ hasText: 'Paciente Checklist Pago' }).first();
      await expect(row.getByText('Paciente Checklist Pago', { exact: true })).toBeVisible();
      await expect(row.getByRole('button', { name: 'PDF de Paciente Checklist Pago', exact: true })).toBeVisible();
      await expect(row.getByText('Pago', { exact: true })).toBeVisible();
      const toggle = row.getByRole('button', { name: 'Detalhes de Paciente Checklist Pago', exact: true });
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      const values = page.getByRole('region', { name: 'Valores de Paciente Checklist Pago', exact: true });
      await expect(values).toHaveCount(0);

      await toggle.focus();
      await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(values).toBeVisible();
      await expect(page.getByText('Tipo de cirurgia', { exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Procedimentos', level: 4 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);

      await page.keyboard.press('Enter');
      await expect(values).toHaveCount(0);
    });

    test(`faturamento: accordions de equipe e pagadores fechados em ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockRecords(page, helpers);
      await helpers.loginViaUi(page, '/faturamento-medico');
      const team = page.getByRole('heading', { name: 'Cirurgiões com maior valor informado', exact: true });
      const payers = page.getByRole('heading', { name: 'Convênios e regime com maior concentração', exact: true });
      const rows = page.getByRole('listitem').filter({ hasText: 'com checklist incompleto' });
      await expect(team).toBeVisible();
      await expect(payers).toBeVisible();
      await expect(rows).toHaveCount(0);

      const [teamBox, payersBox] = [await team.boundingBox(), await payers.boundingBox()];
      if (width === 1440) {
        expect(payersBox!.x).toBeGreaterThan(teamBox!.x + teamBox!.width);
        expect(Math.abs(payersBox!.y - teamBox!.y)).toBeLessThanOrEqual(30);
      }
      if (width === 390) expect(payersBox!.y).toBeGreaterThan(teamBox!.y);

      await team.click();
      await expect(rows.filter({ hasText: 'Ana Hemodinks' })).toBeVisible();
      await expect(rows.filter({ hasText: 'Outro Médico' })).toBeVisible();
      await page.locator('summary').filter({ has: payers }).focus();
      await page.keyboard.press('Enter');
      await expect(rows).not.toHaveCount(2);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await team.click();
      await expect(rows.filter({ hasText: 'Ana Hemodinks' })).toHaveCount(0);
    });
  }
  for (const path of ['/relatorios', '/faturamento-medico']) for (const width of [390, 768, 1280]) for (const theme of ['light', 'dark']) {
    test(`checklist #171: motivos acessíveis em ${path} ${width}px ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(value => localStorage.setItem('hemodinks.theme', value), theme);
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      await mockRecords(page, helpers);
      await helpers.loginViaUi(page, path);
      if (path === '/relatorios') await openReportRecord(page, 'Paciente Checklist Pago');
      const trigger = page.getByRole('button', { name: /^Itens pendentes do checklist de Paciente Checklist Pago: \d+$/ });
      await expect(trigger).toBeVisible();
      const count = Number((await trigger.getAttribute('aria-label'))!.match(/: (\d+)$/)![1]);
      expect(count).toBeGreaterThan(0);
      await trigger.focus();
      await page.keyboard.press('Enter');
      const modal = page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true });
      await expect(modal).toBeVisible();
      await expect(modal.getByText('Pagamentos pendentes: 0', { exact: false })).toBeVisible();
      await expect(modal.locator('.billing-checklist-row')).toHaveCount(count);
      await expect(modal.getByText('Líquido estimado: faturado menos glosa.', { exact: true })).toBeVisible();
      await expect(modal.getByText('Código TUSS/CBHPM/AMB', { exact: true })).toHaveCount(0);
      await expect(modal.getByText('Paciente Outro Atendimento', { exact: true })).toHaveCount(0);
      const box = await modal.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      expect(box!.y + box!.height).toBeLessThanOrEqual(900);
      const close = modal.getByRole('button', { name: 'Fechar itens pendentes do checklist' });
      await expect(close).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath('checklist-individual.png') });
      await page.keyboard.press('Shift+Tab');
      await expect(close).toBeFocused();
      const audit = await new AxeBuilder({ page }).include('.billing-pending-modal').analyze();
      expect(audit.violations.filter(issue => issue.impact === 'serious' || issue.impact === 'critical')).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(modal).toHaveCount(0);
      await expect(trigger).toBeFocused();

      await page.getByRole('button', { name: /Checklist incompleto/ }).click();
      await expect(modal).toContainText('2 atendimento(s) com checklist incompleto no filtro atual.');
      const paidSummary = modal.locator('summary').filter({ hasText: 'Paciente Checklist Pago · #171' });
      const otherSummary = modal.locator('summary').filter({ hasText: 'Paciente Outro Atendimento · #172' });
      await expect(close).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(paidSummary).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(modal.getByText('Líquido estimado: faturado menos glosa.', { exact: true }).first()).toBeVisible();
      await page.keyboard.press('Tab');
      await expect(otherSummary).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(otherSummary).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath('checklist-global.png') });
      await page.keyboard.press('Escape');
      const overflow = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter((element) => { const rect = element.getBoundingClientRect(); return rect.width && rect.right > innerWidth + 1; })
        .map((element) => ({ tag: element.tagName, className: element.className, right: element.getBoundingClientRect().right })));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), JSON.stringify(overflow)).toBe(true);
      expect(errors).toEqual([]);
    });
  }

  test('checklist #171: consulta aplica o filtro e modal global usa o mesmo conjunto', async ({ page }) => {
    await mockRecords(page, helpers);
    await helpers.loginViaUi(page, '/relatorios');
    await openReportRecord(page, 'Paciente Outro Atendimento');
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Outro Atendimento/ })).toBeVisible();
    await page.getByRole('button', { name: /^Filtros dos relatórios/ }).click();
    await page.getByRole('checkbox', { name: 'Mostrar apenas atendimentos com checklist incompleto', exact: true }).check();
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('paid');
    // Alterar o rascunho não deve modificar os resultados antes de Consultar.
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Outro Atendimento/ })).toBeVisible();
    await page.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(page.getByText('1 cirurgia encontrada', { exact: true })).toBeVisible();
    await expect(page.locator('.reports-table').getByText('Paciente Outro Atendimento', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Outro Atendimento/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Checklist incompleto/ }).click();
    const modal = page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true });
    await expect(modal.locator('summary')).toHaveCount(1);
    await expect(modal).toContainText('Paciente Checklist Pago');
    await expect(modal).not.toContainText('Paciente Outro Atendimento');
  });

  test('checklist #171: perfil médico mantém escopo nos motivos individuais e globais', async ({ page }) => {
    await mockRecords(page, helpers, true);
    await helpers.loginMedical(page, '/relatorios');
    await expect(page).toHaveURL(/\/dashboard$/);
    const menu = page.getByLabel('Menu da clínica');
    await menu.getByRole('button', { name: 'Faturamento', exact: true }).click();
    await menu.getByRole('button', { name: 'Relatórios', exact: true }).click();
    await openReportRecord(page, 'Paciente Checklist Pago');
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Checklist Pago/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Paciente Outro Atendimento', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Outro Atendimento/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Checklist incompleto/ }).click();
    const modal = page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true });
    await expect(modal.locator('summary')).toHaveCount(1);
    await expect(modal).not.toContainText('Paciente Outro Atendimento');
  });

  test('checklist #171: restauração em outra clínica descarta modal e dados anteriores', async ({ page }) => {
    await mockRecords(page, helpers);
    const authenticated = page.waitForResponse(response => new URL(response.url()).pathname === '/api/users/authenticate');
    await helpers.loginViaUi(page, '/relatorios');
    const current = await (await authenticated).json();
    await openReportRecord(page, 'Paciente Checklist Pago');
    await page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Checklist Pago/ }).click();
    await expect(page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true })).toBeVisible();
    const claims = JSON.parse(Buffer.from(current.token.split('.')[1], 'base64url').toString());
    const betaToken = `test.${Buffer.from(JSON.stringify({ ...claims, clinicaId: 2, clinicaSlug: 'beta' })).toString('base64url')}.signature`;
    await page.route('**/api/session/restaurar', route => route.fulfill({ json: { ...current, clinicaId: 2, clinicaSlug: 'beta', token: betaToken } }));
    await page.route('**/api/faturamentos-medicos/**', route => route.fulfill({ json: { items: [{ ...helpers.patient, id: 171, nomePaciente: 'Paciente Clínica Beta', pagamento: '100,00' }], page: 1, pageSize: 100, totalItems: 1, totalPages: 1 } }));
    await page.reload();
    await openReportRecord(page, 'Paciente Clínica Beta');
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Clínica Beta/ })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true })).toHaveCount(0);
    await expect(page.getByText('Paciente Checklist Pago', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: /Checklist incompleto/ }).click();
    const modal = page.getByRole('dialog', { name: 'Itens pendentes do checklist', exact: true });
    await expect(modal).toContainText('Paciente Clínica Beta');
    await expect(modal).not.toContainText('Paciente Checklist Pago');
  });

  for (const width of [390, 1280]) for (const level of ['complete', 'synthetic']) test(`checklist #171: exporta PDF e XLSX ${level} ${width}px com conteúdo coerente`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await mockRecords(page, helpers);
    await helpers.loginViaUi(page, '/relatorios');
    await openReportRecord(page, 'Paciente Checklist Pago');
    await expect(page.getByRole('button', { name: /Itens pendentes do checklist de Paciente Checklist Pago/ })).toBeVisible();
    await page.getByRole('button', { name: /^Filtros dos relatórios/ }).click();
    // No celular os grupos de filtros começam recolhidos (exceto Período): abre "Situação" pelo título.
    if (width < 760) await page.getByRole('button', { name: 'Situação', exact: true }).click();
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('paid');
    await page.getByRole('button', { name: 'Consultar', exact: true }).click();
    await expect(page.getByText('1 cirurgia encontrada', { exact: true })).toBeVisible();
    await openReportExport(page);
    const format = page.getByRole('combobox', { name: 'Formato do relatório', exact: true });
    await expect(format).toHaveValue('complete');
    await format.selectOption(level);
    await page.keyboard.press('Escape');
    for (const [label, extension] of [['Exportar Planilha', 'xlsx'], ['Exportar PDF', 'pdf']]) {
      await openReportExport(page);
      const downloaded = page.waitForEvent('download');
      await page.getByRole('button', { name: label, exact: true }).click();
      const download = await downloaded;
      expect(download.suggestedFilename()).toMatch(new RegExp(`^relatorios-hemodinks-\\d{4}-\\d{2}-\\d{2}\\.${extension}$`));
      await download.saveAs(testInfo.outputPath(`report-${level}.${extension}`));
      const buffer = await readFile((await download.path())!);
      expect(buffer.length).toBeGreaterThan(1000);
      const content = buffer.toString(extension === 'pdf' ? 'latin1' : 'utf8');
      if (extension === 'xlsx') {
        expect(content).toContain('Paciente Checklist Pago');
        expect(content).not.toContain('Paciente Outro Atendimento');
        expect(content).toContain('Pagamentos pendentes: 0');
        expect(content).toContain('name="Atendimentos"');
        expect(content.includes('name="Detalhamento de pendências"')).toBe(level === 'complete');
        expect(content.includes('Motivo / orientação')).toBe(level === 'complete');
      } else {
        expect(content.startsWith('%PDF-')).toBe(true);
        // jsPDF escreve o texto WinAnsi sem compressão; acentos são bytes Latin-1.
        const text = [...content.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)].map(match => match[1].replace(/\\([()\\])/g, '$1')).join(' ');
        expect(text).toContain('Paciente Checklist Pago');
        expect(text).not.toContain('Paciente Outro Atendimento');
        expect(text).toContain('Pagamentos pendentes: 0');
        expect(text.includes('Detalhamento de pendências')).toBe(level === 'complete');
        expect(text.includes('Líquido estimado: faturado menos glosa.')).toBe(level === 'complete');
      }
    }
  });
}
