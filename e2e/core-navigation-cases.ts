import { expect, test } from '@playwright/test';
import { TUTORIALS } from '../src/features/tutorials/tutorialRegistry';
import { LOGIN_PASSWORD, session, superAdminSession, patientSession } from './fixtures/session-data';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { expectNoGlobalHorizontalOverflow } from './fixtures/page-helpers';

export function registerCoreNavigationCases() {
  test('accordions de filtros iniciam fechados e abrem por teclado em todas as telas', async ({ page }) => {
    await mockApi(page);
    // Pacientes: botão "Filtros" na barra do topo (aria-expanded) controla o painel.
    await loginViaUi(page, '/pacientes');
    const patientFilters = page.getByRole('button', { name: /^Filtros de pacientes/ });
    const patientPanel = page.getByRole('group', { name: 'Filtros de pacientes e cirurgias' });
    await expect(patientFilters).toHaveAttribute('aria-expanded', 'false');
    await expect(patientPanel).toBeHidden();
    await patientFilters.focus();
    await patientFilters.press('Enter');
    await expect(patientFilters).toHaveAttribute('aria-expanded', 'true');
    await expect(patientPanel).toBeVisible();
    await patientFilters.press('Enter');
    await expect(patientFilters).toHaveAttribute('aria-expanded', 'false');
    await expect(patientPanel).toBeHidden();
    // Faturamento e relatórios: botão "Filtros" na barra controla o painel (antes um <details>).
    for (const [route, name] of [['/faturamento-medico', /^Filtros do faturamento/], ['/relatorios', /^Filtros dos relatórios/]] as const) {
      await loginViaUi(page, route);
      const toggle = page.getByRole('button', { name });
      const panel = page.locator(`[id="${await toggle.getAttribute('aria-controls')}"]`);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toBeHidden();
      await toggle.focus();
      await toggle.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(panel).toBeVisible();
      await toggle.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(panel).toBeHidden();
    }
  });

  test('listagem paciente sem permissão de gestão oferece somente visualização', async ({ page }) => {
    await mockApi(page, patientSession);
    await loginViaUi(page, '/pacientes', patientSession);
    await expect(page.getByRole('button', { name: 'Visualizar Paciente Hemodinks', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^(Novo paciente|Editar Paciente|Inativar Paciente|Reativar Paciente)/ })).toHaveCount(0);
  });

  test('conflito temporário de sessão ao carregar grupos não encerra o dashboard', async ({ page }) => {
    await mockApi(page);
    let logoutCalls = 0;
    page.on('request', request => { if (new URL(request.url()).pathname === '/api/session/sair') logoutCalls++; });
    await page.route(url => /\/api\/grupos-medicos\/?$/.test(url.pathname), route =>
      route.fulfill({ status: 503, json: { code: 'session_validation_busy' }, headers: { 'Retry-After': '1', 'Cache-Control': 'no-store' } }));
    const failedGroups = page.waitForResponse(response => /\/api\/grupos-medicos\/?$/.test(new URL(response.url()).pathname)
      && response.status() === 503);
    await loginViaUi(page, '/dashboard');
    await failedGroups;
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    expect(logoutCalls).toBe(0);
  });

  test('faz login pelo formulario e abre o dashboard', async ({ page }) => {
    const apiState = await mockApi(page);

    await page.goto('/');
    await page.getByLabel('Email').fill('gmarcone@gmail.com');
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.getByRole('button', { name: /entrar/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    expect(apiState.loginPayload).toMatchObject({
      email: 'gmarcone@gmail.com',
      senha: LOGIN_PASSWORD,
    });
  });

  test('exige aceite versionado uma única vez e mantém o acesso após novo login', async ({ page }) => {
    const apiState = await mockApi(page, session, { legalAcceptanceRequired: true });

    await loginViaUi(page);
    await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aceitar e continuar' })).toBeDisabled();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Ler os Termos de Uso' }).click();
    await expect(page).toHaveURL(/\/termos-de-uso$/);
    await expect(page.getByRole('heading', { name: 'Termos de Uso', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Aceite dos documentos' })).toBeVisible();
    const acceptanceCheckbox = page.getByRole('checkbox', { name: 'Li e estou ciente dos Termos de Uso e do Aviso de Privacidade do HemoDinks.' });
    await expect(acceptanceCheckbox).toBeEnabled();
    await acceptanceCheckbox.focus();
    await page.keyboard.press('Space');
    await expect(acceptanceCheckbox).toBeChecked();
    await page.getByRole('button', { name: 'Aceitar e continuar' }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    expect(apiState.legalAcceptancePayload).toEqual({
      termsOfUseVersion: '1.1',
      privacyNoticeVersion: '1.3',
    });

    await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
    const logout = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/sair');
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    expect((await logout).status()).toBe(204);
    expect(apiState.authenticated).toBe(false);
    await loginViaUi(page);

    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toHaveCount(0);
  });

  test('navega pelos fluxos principais autenticados', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/dashboard');
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^pacientes/i })).toBeVisible();

    // Administrador: "Pacientes - Cirurgias" abre o accordion (Cadastro de Pacientes, Auditoria).
    await page.getByRole('button', { name: /^pacientes/i }).click();
    await page.getByRole('button', { name: /^Cadastro de Pacientes/ }).click();
    await expect(page).toHaveURL(/\/pacientes$/);
    await expect(page.getByRole('heading', { name: 'Pacientes' })).toBeVisible();
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

    await page.getByLabel('Menu da clínica').getByRole('button', { name: /agenda/i }).click();
    await expect(page).toHaveURL(/\/agenda$/);
    await expect(page.getByRole('heading', { name: 'Agenda e notificações', level: 1 })).toBeVisible();
    const openNewEventButton = page.locator('.agenda-tools').getByRole('button', { name: 'Novo evento' });
    await expect(openNewEventButton).toBeVisible();
    await openNewEventButton.click();
    await expect(page.getByRole('heading', { name: 'Novo evento', level: 2 })).toBeVisible();
  });

  test('abre o módulo de tutoriais interativos e carrega o vídeo de Relatórios', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/dashboard');

    await page.getByLabel('Menu da clínica').getByRole('button', { name: 'Tutoriais interativos' }).click();
    await expect(page).toHaveURL(/\/tutoriais-interativos$/);
    await expect(page.getByRole('heading', { name: 'Tutoriais interativos', level: 2 })).toBeVisible();
    await expect(page.locator('.tutorial-gallery-card')).toHaveCount(32);
    await expect(page.getByText('32', { exact: true })).toBeVisible();
    // Um único player na página; a galeria só troca o vídeo em destaque.
    await expect(page.locator('video')).toHaveCount(1);

    await page.getByRole('group', { name: 'Filtrar tutoriais por categoria' }).getByRole('button', { name: 'Faturamento' }).click();
    await expect(page.locator('.tutorial-gallery-card')).toHaveCount(8);
    await page.getByRole('button', { name: /Relatórios — consulta analítica/ }).click();
    await expect(page).toHaveURL(/\/tutoriais-interativos\?tutorial=relatorios$/);
    await expect(page.getByRole('heading', { name: 'Relatórios — consulta analítica', level: 3 })).toBeVisible();

    const video = page.getByLabel('Tutorial: Relatórios — consulta analítica');
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute('poster', '/tutorials/reports/poster.webp');
    await expect(video.locator('source[type="video/webm"]')).toHaveCount(0);
    await expect(video.locator('source[type="video/mp4"]')).toHaveAttribute('src', '/tutorials/reports/tutorial-relatorios-narrado.mp4');
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.duration)).toBeGreaterThan(80);
    await page.getByLabel('Velocidade do vídeo e da narração').selectOption('1.5');
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => ({
      playbackRate: element.playbackRate,
      defaultPlaybackRate: element.defaultPlaybackRate,
    }))).toEqual({ playbackRate: 1.5, defaultPlaybackRate: 1.5 });
    await expectNoGlobalHorizontalOverflow(page);

    await page.setViewportSize({ width: 390, height: 860 });
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Tutoriais interativos', level: 2 })).toBeVisible();
    await expect(page.getByLabel('Tutorial: Relatórios — consulta analítica')).toBeVisible();
    await expectNoGlobalHorizontalOverflow(page);
  });

  test('pratica no sistema o tour do tutorial escolhido na biblioteca', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/tutoriais-interativos?tutorial=relatorios');

    await page.getByRole('button', { name: 'Praticar no sistema: Relatórios — consulta analítica' }).click();
    await expect(page).toHaveURL(/\/relatorios$/);
    await expect(page.locator('.tutorial-runtime-state')).toHaveAttribute('data-tutorial-id', 'reports-analytics');
  });

  test('todos os tutoriais registrados possuem configuração e alvos estáveis', async ({ page }) => {
    // Um login por tutorial (35): o triplo padrão do test.slow() não basta com o CI dividido em paralelo.
    test.setTimeout(240_000);
    await mockApi(page, superAdminSession);
    expect(Object.keys(TUTORIALS)).toHaveLength(35);
    // Meu cadastro só existe para Médico e Paciente; o SuperAdmin abre as demais telas.
    const medicalSession = { ...session, user: { ...session.user, perfilId: 2, perfilNome: 'Médicos' } };
    // Meu cadastro por último: a API simulada passa a responder como Médico só para ele.
    const ordered = Object.values(TUTORIALS).sort((a, b) => Number(a.view === 'profile') - Number(b.view === 'profile'));
    for (const tutorial of ordered) {
      // Os de Opções já abrem na seção (sem a etapa "clique na aba"): bastam 2.
      expect(tutorial.steps.length).toBeGreaterThanOrEqual(tutorial.id === 'agenda-calendar' || tutorial.settingsSection ? 2 : 3);
      expect(tutorial.steps.every((step) => step.target.startsWith('[data-tour="'))).toBe(true);
      if (tutorial.view === 'login') {
        await page.goto('/');
      } else {
        const route = Object.entries({ dashboard: '/dashboard', users: '/usuarios', patients: '/pacientes', billing: '/faturamento-medico', billingHistory: '/historico-faturamento', settings: '/opcoes', reports: '/relatorios', clinics: '/clinicas', agenda: '/agenda',
          medicalGroups: '/grupos-medicos', patientAudit: '/auditoria-pacientes', tutorials: '/tutoriais-interativos', profile: '/meu-cadastro' })
          .find(([view]) => view === tutorial.view)?.[1];
        expect(route).toBeTruthy();
        if (tutorial.view === 'profile') await mockApi(page, medicalSession);
        // Tutoriais de Opções começam na própria seção (?aba=), como a biblioteca e o "Como usar" abrem.
        const section = tutorial.settingsSection && tutorial.settingsSection !== 'configuracoes' ? `?aba=${tutorial.settingsSection}` : '';
        await loginViaUi(page, `${route!}${section}`, tutorial.view === 'profile' ? medicalSession : superAdminSession);
        // Meu cadastro abre pelo menu (como o tutorial faz), não pelo endereço direto.
        if (tutorial.view === 'profile') await page.getByLabel('Menu da clínica').getByRole('button', { name: 'Meu cadastro' }).click();
      }
      await expect(page.locator(tutorial.steps[0].target)).toHaveCount(1);
    }
  });

  test('exibe o fluxo contextual correspondente para o SuperAdministrador', async ({ page }) => {
    test.slow();
    await mockApi(page, superAdminSession);
    const routes = [
      ['/dashboard', 'Painel inicial'],
      ['/usuarios', 'Usuários'],
      ['/pacientes', 'Pacientes - Cirurgias'],
      ['/faturamento-medico', 'Faturamento médico'],
      ['/historico-faturamento', 'Histórico'],
      ['/relatorios', 'Relatórios'],
      ['/tutoriais-interativos', 'Tutoriais interativos'],
      ['/grupos-medicos', 'Grupos médicos'],
      ['/agenda', 'Agenda e notificações'],
      ['/opcoes', 'Opções'],
      ['/clinicas', 'Clínicas'],
    ] as const;

    for (const [route, title] of routes) {
      await loginViaUi(page, route, superAdminSession);
      await expect(page).toHaveURL(new RegExp(`${route.replaceAll('/', '\\/')}$`));

      const help = page.getByRole('complementary', { name: 'Ajuda contextual' });
      await help.getByRole('button', { name: new RegExp(`Abrir ajuda de ${title}`, 'i') }).click();
      await expect(help.getByRole('heading', { name: title, exact: true })).toBeVisible();
      await expect(help.locator('.contextual-flow-item').first().getByRole('button')).toHaveAttribute('aria-expanded', 'true');
      await expectNoGlobalHorizontalOverflow(page);
      await help.getByRole('button', { name: 'Fechar ajuda da tela' }).click();
    }
  });

  test('clínica legada: administrador cadastra CNPJ e o alerta permanente desaparece', async ({ page }) => {
    await mockApi(page, session, { clinicCnpj: null });
    await loginViaUi(page, '/dashboard');

    const warning = page.getByRole('status').filter({ hasText: 'Cadastro da clínica incompleto' });
    await expect(warning).toBeVisible();
    const [warningBox, copyBox, actionBox] = await Promise.all([
      warning.boundingBox(),
      warning.locator('.clinic-cnpj-warning-copy').boundingBox(),
      warning.getByRole('button', { name: 'Atualizar clínica' }).boundingBox(),
    ]);
    expect(warningBox).not.toBeNull();
    expect(copyBox).not.toBeNull();
    expect(actionBox).not.toBeNull();
    expect(actionBox!.width).toBeLessThan(180);
    expect(copyBox!.width).toBeGreaterThan(actionBox!.width);
    await warning.getByRole('button', { name: 'Atualizar clínica' }).click();

    await expect(page).toHaveURL(/\/clinicas\?editar=1$/);
    const cnpj = page.getByRole('textbox', { name: 'CNPJ' });
    await expect(cnpj).toBeVisible();
    await expect(cnpj).toHaveAttribute('required', '');

    await cnpj.fill('11.222.333/0001-82');
    await page.evaluate(() => {
      document.body.style.minHeight = '3000px';
      window.scrollTo(0, 1800);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Salvar clínica' }).click();
    const fieldValidation = page.locator('#clinic-cnpj-error');
    await expect(fieldValidation).toBeVisible();
    await expect(cnpj).toBeFocused();
    await expect.poll(() => fieldValidation.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
    })).toBe(true);

    await cnpj.fill('11.222.333/0001-81');
    await page.evaluate(() => window.scrollTo(0, 1800));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Salvar clínica' }).click();
    const successToast = page.getByRole('status').filter({ hasText: 'Clínica atualizada com sucesso.' });
    await expect(successToast).toBeVisible();
    await expect(successToast).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(warning).toHaveCount(0);
  });

  test('navegação pelo menu posiciona a nova tela no topo da aplicação', async ({ page }) => {
    await mockApi(page, session);
    await loginViaUi(page, '/dashboard');
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();

    await page.evaluate(() => {
      document.body.style.minHeight = '3000px';
      window.scrollTo(0, 1800);
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.evaluate(() => {
      // Administrador: abre o accordion e escolhe "Cadastro de Pacientes".
      document.querySelector<HTMLButtonElement>('.side-nav-patients-group .side-nav-billing-toggle')?.click();
      document.querySelector<HTMLButtonElement>('.side-nav-patients-group .side-nav-billing-subitem')?.click();
    });
    await expect(page).toHaveURL(/\/pacientes$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}
