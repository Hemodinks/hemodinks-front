import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { superAdminSession, patientSession, user } from './fixtures/session-data';
import { toDateInputValue, toTimeInputValue } from './fixtures/payload-builders';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { expectNoGlobalHorizontalOverflow, expectTableRowVisible, captureRouteScreenshot, captureCurrentScreenshot } from './fixtures/page-helpers';

export function registerCoreWorkflowCases() {
  test('consulta o histórico de faturamento por ano e mês', async ({ page }) => {
    await mockApi(page, superAdminSession, { billingAmount: 'R$ 125,45' });
    await loginViaUi(page, '/historico-faturamento', superAdminSession);

    await expect(page).toHaveURL(/\/historico-faturamento$/);
    await expect(page.getByRole('heading', { name: 'Histórico', level: 2 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Comparativo trimestral de faturamento' })).toBeVisible();

    const yearButton = page.getByRole('button', { name: /2026 1 cirurgia/i });
    await expect(yearButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: /^Janeiro 0 cirurgias/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Dezembro 0 cirurgias/i })).toBeVisible();

    const juneButton = page.getByRole('button', { name: /^Junho 1 cirurgia/i });
    await expect(juneButton.locator('..')).toHaveClass(/is-highest/);
    await expect(page.getByRole('button', { name: /^Abril 0 cirurgias/i }).locator('..')).toHaveClass(/is-neutral/);
    await juneButton.click();
    await expect(juneButton).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('heading', { name: 'Total faturado em Junho' })).toBeVisible();
    const patientCell = page.getByRole('cell').filter({ has: page.getByText('Paciente Hemodinks', { exact: true }) });
    await expect(patientCell).toBeVisible();
    await expect(patientCell.getByText('Eletiva', { exact: true })).toBeVisible();
    await expect(patientCell.getByText('Particular', { exact: true })).toBeVisible();

    const mayButton = page.getByRole('button', { name: /^Maio 0 cirurgias/i });
    await mayButton.click();
    await expect(mayButton).toHaveAttribute('aria-expanded', 'true');
    await expect(juneButton).toHaveAttribute('aria-expanded', 'false');

    await page.getByRole('tab', { name: 'Gráficos' }).click();
    await expect(page.getByRole('heading', { name: 'Faturamento por mês' })).toBeVisible();
    await expect(page.getByRole('img', { name: /Participação dos trimestres no faturamento de 2026/i })).toBeVisible();
    await expect(page.getByRole('region', { name: /Indicadores de faturamento de 2026/i })).toContainText('Faturamento anual');
    await expect(page.getByRole('region', { name: /Indicadores de faturamento de 2026/i })).toContainText('Melhor mês');

    const juneBar = page.getByLabel(/Junho de 2026, 2º trimestre/i);
    await juneBar.hover();
    await expect(juneBar.getByRole('tooltip')).toContainText('Junho de 2026');
    await expect(juneBar.getByRole('tooltip')).toContainText('2º trimestre');

    // Participação por trimestre: barra 100% empilhada; a legenda seleciona e o total mostra o trimestre ativo.
    const secondQuarterLegend = page.getByRole('button', { name: /Consultar 2º trimestre de 2026/i });
    await secondQuarterLegend.hover();
    await expect(page.locator('.billing-history-share-total')).toContainText('2º trimestre');
    await secondQuarterLegend.click();
    await expect(secondQuarterLegend).toHaveAttribute('aria-pressed', 'true');
    await expect(juneBar).toHaveClass(/is-active/);
    await expect(page.getByLabel(/Janeiro de 2026, 1º trimestre/i)).toHaveClass(/is-muted/);

    const fourthQuarterLegend = page.getByRole('button', { name: /Consultar 4º trimestre de 2026/i });
    await expect(fourthQuarterLegend).toBeDisabled();
    await expect(fourthQuarterLegend.locator('..')).toHaveClass(/is-zero/);

    const barChart = page.getByRole('group', { name: /Gráfico de barras do faturamento mensal de 2026/i });
    const octoberBar = page.getByLabel(/Outubro de 2026, 4º trimestre/i);
    await octoberBar.focus();
    await expect(octoberBar.getByRole('tooltip')).toBeVisible();
    const chartDimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
    expect(chartDimensions.scrollWidth).toBeLessThanOrEqual(chartDimensions.clientWidth);
    await expectNoGlobalHorizontalOverflow(page);

    for (const width of [1440, 1280, 1024, 820, 390, 360]) {
      await page.setViewportSize({ width, height: 860 });
      await expectNoGlobalHorizontalOverflow(page);
      const dimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
      expect(dimensions.scrollWidth, `Gráfico sem overflow em ${width}px`).toBeLessThanOrEqual(dimensions.clientWidth);
    }
    const augustBar = page.getByLabel(/Agosto de 2026, 3º trimestre/i);
    await augustBar.focus();
    await expect(augustBar.getByRole('tooltip')).toBeVisible();
    const mobileChartDimensions = await barChart.evaluate((element) => ({ clientWidth: element.clientWidth, scrollWidth: element.scrollWidth }));
    expect(mobileChartDimensions.scrollWidth).toBeLessThanOrEqual(mobileChartDimensions.clientWidth);
  });

  test('mantem telas criticas sem overflow horizontal no mobile', async ({ page }) => {
    await mockApi(page);

    for (const width of [360, 390, 768]) {
      await page.setViewportSize({ width, height: 860 });

      await loginViaUi(page, '/agenda');
      await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
      if (width <= 520) {
        await expect(page.getByRole('group', { name: 'Navegação diária' })).toBeVisible();
        await expect(page.getByLabel('Data da agenda')).toBeVisible();
        await expect(page.locator('.agenda-calendar')).toBeHidden();
      } else {
        await expect(page.locator('.agenda-calendar')).toBeVisible();
      }
      await expectNoGlobalHorizontalOverflow(page);

      await loginViaUi(page, '/pacientes');
      await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible();
      await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
      await expectNoGlobalHorizontalOverflow(page);
    }
  });

  test('cadastra usuário sem email e sem telefone', async ({ page }, testInfo) => {
    const apiState = await mockApi(page);
    await loginViaUi(page, '/usuarios');
    await page.getByRole('button', { name: 'Novo usuário' }).click();
    await page.getByLabel('Nome completo').fill('Usuario Sem Contato');
    await page.getByRole('combobox', { name: /^Perfil/ }).selectOption('1');
    for (const label of ['Email', 'Telefone']) await expect(page.getByLabel(label)).not.toHaveAttribute('required');
    for (const width of [1440, 820, 412, 360, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoGlobalHorizontalOverflow(page);
      await page.screenshot({ path: testInfo.outputPath(`usuario-${width}.png`), fullPage: true });
    }
    await page.getByRole('button', { name: 'Cadastrar usuário' }).click();
    await expect(page.getByText(/Usuário cadastrado/)).toBeVisible();
    expect(apiState.createdUserPayload).toMatchObject({ nome: 'Usuario Sem Contato', email: '', telefone: '' });
  });

  test('cadastra e edita usuario usando o formulario real', async ({ page }) => {
    const apiState = await mockApi(page);
    await loginViaUi(page, '/usuarios');
    await expect(page.getByText('Ana Hemodinks')).toBeVisible();

    await page.getByRole('button', { name: 'Novo usuário' }).click();
    await expect(page.getByRole('heading', { name: 'Novo usuário' })).toBeVisible();
    await page.getByLabel('Nome completo').fill('Usuario E2E');
    await page.getByLabel('Email').fill('usuario.e2e@hemodinks.com');
    await page.getByLabel('Telefone').fill('81999999999');
    await page.locator('#user-birth-date').fill('10/05/1990');
    await page.getByRole('combobox', { name: /^Perfil/ }).selectOption('1');
    await page.getByRole('button', { name: 'Cadastrar usuário' }).click();

    await expect(page.getByText(/Usuário cadastrado/)).toBeVisible();
    await expect(page.getByText('Usuario E2E')).toBeVisible();
    expect(apiState.createdUserPayload).toMatchObject({
      nome: 'Usuario E2E',
      email: 'usuario.e2e@hemodinks.com',
      telefone: '+5581999999999',
      cpf: null,
      perfilId: 1,
    });

    await page.locator('tr', { hasText: 'Usuario E2E' }).getByTitle('Editar').click();
    await expect(page.getByRole('heading', { name: 'Editar usuário' })).toBeVisible();
    await expect(page.getByLabel('Email')).toHaveValue('usuario.e2e@hemodinks.com');
    await page.getByLabel('Nome completo').fill('Usuario Editado');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();

    await expect(page.getByText('Usuário atualizado.')).toBeVisible();
    await expectTableRowVisible(page, '.users-table', 'Usuario Editado', 'Carregando usuários...');
    expect(apiState.updatedUserPayload).toMatchObject({
      nome: 'Usuario Editado',
      email: 'usuario.e2e@hemodinks.com',
    });
  });

  test('cadastra e edita paciente usando o fluxo real do formulario', async ({ page }) => {
    const apiState = await mockApi(page);
    await loginViaUi(page, '/pacientes');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

    await page.getByRole('button', { name: 'Novo paciente' }).click();
    await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
    await page.getByLabel('Paciente', { exact: true }).fill('Paciente Novo');
    await page.getByRole('combobox', { name: 'Hospital', exact: true }).fill('Santa Clara - Mater Dei');
    await page.getByRole('combobox', { name: 'Cirurgião', exact: true }).fill(user.nome);
    await page.getByRole('combobox', { name: 'Convênio', exact: true }).fill('Particular');

    await page.getByRole('button', { name: 'Adicionar procedimento' }).click();
    await expect(page.getByRole('heading', { name: 'Selecionar procedimento' })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.getByText('10101012')).toBeVisible();

    await page.getByRole('button', { name: 'Cadastrar paciente' }).click();
    await expect(page.getByText(/Paciente cadastrado/)).toBeVisible();
    await expect(page.getByText('Paciente Novo')).toBeVisible();
    expect(apiState.createdPacientePayload).toMatchObject({
      nomePaciente: 'Paciente Novo',
      cpf: '',
      telefone: '',
      hospitalId: 1,
      medicoUserId: 1,
      convenioId: 7,
      procedimento: 'Consulta',
    });

    await page.locator('tr', { hasText: 'Paciente Novo' }).getByTitle('Editar').click();
    await expect(page.getByRole('heading', { name: 'Editar paciente' })).toBeVisible();
    await page.getByLabel('Paciente', { exact: true }).fill('Paciente Editado');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Paciente atualizado.')).toBeVisible();
    await expectTableRowVisible(page, '.patients-table', 'Paciente Editado', 'Carregando pacientes...');
    expect(apiState.updatedPacientePayload).toMatchObject({
      nomePaciente: 'Paciente Editado',
      cpf: '',
      procedimento: 'Consulta',
    });
  });

  test('cadastra evento na agenda', async ({ page }) => {
    const apiState = await mockApi(page);
    const start = new Date();
    start.setMinutes(0, 0, 0);
    start.setHours(start.getHours() + 1);
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    await loginViaUi(page, '/agenda');
    await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
    await page.locator('.agenda-tools').getByRole('button', { name: 'Novo evento' }).click();
    await expect(page.getByRole('heading', { name: 'Novo evento', level: 2 })).toBeVisible();
    await page.getByLabel('Título').fill('Evento E2E');
    await page.getByLabel('Descrição').fill('Validação automatizada da agenda');
    await page.getByLabel('Início').fill(toDateInputValue(start));
    await page.getByLabel('Hora').first().fill(toTimeInputValue(start));
    await page.getByLabel('Término').fill(toDateInputValue(end));
    await page.getByLabel('Hora').nth(1).fill(toTimeInputValue(end));
    await page.getByRole('button', { name: 'Criar evento' }).click();

    await expect(page.getByText('Evento cadastrado.')).toBeVisible();
    await expect(page.locator('.agenda-event-list').getByText('Evento E2E', { exact: true })).toBeVisible();
    expect(apiState.createdEventPayload).toMatchObject({
      title: 'Evento E2E',
      description: 'Validação automatizada da agenda',
      notifyUser: true,
    });
  });

  test('exporta pacientes em planilha e PDF', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/pacientes');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

    const xlsxDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Exportar Planilha' }).click();
    const xlsxDownload = await xlsxDownloadPromise;
    expect(xlsxDownload.suggestedFilename()).toMatch(/^pacientes-hemodinks-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const pdfDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Exportar PDF' }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/^pacientes-hemodinks-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  test('consulta e exporta relatórios com filtros múltiplos', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page).toHaveURL(/\/relatorios$/);
    await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await page.getByRole('button', { name: /^Filtros dos relatórios/ }).click();
    // No celular o grupo "Equipe" começa recolhido: abre pelo título (no desktop o título não é botão).
    const teamGroup = page.getByRole('button', { name: 'Equipe', exact: true });
    if (await teamGroup.count() && await teamGroup.getAttribute('aria-expanded') === 'false') await teamGroup.click();

    await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).fill('01/06/2026');
    const doctorsFilter = page.getByRole('combobox', { name: 'Médicos', exact: true });
    await doctorsFilter.fill('Dra. Ana');
    await doctorsFilter.press('Enter');
    const teamsFilter = page.getByRole('combobox', { name: 'Equipes', exact: true });
    await teamsFilter.fill('Equipe Azul');
    await teamsFilter.press('Enter');
    await page.getByRole('button', { name: 'Consultar' }).click();
    await expect(page.getByText('1 cirurgia encontrada')).toBeVisible();

    const xlsxDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Exportar Planilha' }).click();
    expect((await xlsxDownloadPromise).suggestedFilename()).toMatch(/^relatorios-hemodinks-\d{4}-\d{2}-\d{2}\.xlsx$/);

    const pdfDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar', exact: true }).click();
    await page.getByRole('button', { name: 'Exportar PDF' }).click();
    expect((await pdfDownloadPromise).suggestedFilename()).toMatch(/^relatorios-hemodinks-\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  test('bloqueia rota de usuarios para perfil paciente', async ({ page }) => {
    await mockApi(page, patientSession);
    await loginViaUi(page, '/usuarios', patientSession);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^usuários/i })).toHaveCount(0);
  });

  test('protege relatórios com a autorização provisória do faturamento', async ({ page }) => {
    await mockApi(page, patientSession);
    await loginViaUi(page, '/relatorios', patientSession);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByLabel('Menu da clínica').getByRole('button', { name: 'Relatórios' })).toHaveCount(0);
  });

  test('nao apresenta violacoes serias de acessibilidade nas rotas principais', async ({ page }) => {
    await mockApi(page);

    for (const route of ['/dashboard', '/usuarios', '/pacientes', '/relatorios', '/agenda']) {
      await loginViaUi(page, route);
      await expect(page.locator('main, .app-shell, .login-shell').first()).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const blockingViolations = results.violations.filter((violation) => (
        violation.impact === 'serious' || violation.impact === 'critical'
      ));

      expect(blockingViolations, `${route}: ${blockingViolations.map((item) => item.id).join(', ')}`).toEqual([]);
    }
  });

  test('gera evidencias visuais desktop e mobile das telas principais', async ({ page }, testInfo) => {
    test.slow();
    await mockApi(page);

    for (const width of [390, 1440]) {
      await captureRouteScreenshot(page, testInfo, '/dashboard', width);
      await captureRouteScreenshot(page, testInfo, '/usuarios', width);
      await captureRouteScreenshot(page, testInfo, '/pacientes', width);
      await captureRouteScreenshot(page, testInfo, '/relatorios', width);
      await captureRouteScreenshot(page, testInfo, '/agenda', width);

      await loginViaUi(page, '/usuarios');
      await page.getByRole('button', { name: 'Novo usuário' }).click();
      await expect(page.getByRole('heading', { name: 'Novo usuário' })).toBeVisible();
      await captureCurrentScreenshot(page, testInfo, 'usuarios-formulario', width);

      await loginViaUi(page, '/pacientes');
      await page.getByRole('button', { name: 'Novo paciente' }).click();
      await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
      await captureCurrentScreenshot(page, testInfo, 'pacientes-formulario', width);
    }
  });
}
