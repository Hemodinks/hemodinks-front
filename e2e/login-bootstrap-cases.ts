import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { applyThemeForAudit } from './theme-audit';
import { LOGIN_PASSWORD, session, superAdminSession, patientSession, paciente } from './fixtures/session-data';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { expectNoGlobalHorizontalOverflow } from './fixtures/page-helpers';

export function registerLoginBootstrapCases() {
  test('login imediato: permite digitar durante restauração e preserva dados após 401', async ({ page }) => {
    const apiState = await mockApi(page);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/session/restaurar', async route => {
      await pending;
      await route.fulfill({ status: 401 });
    });
    const loginRequests: string[] = [];
    page.on('request', request => {
      if (/\/api\/users\/(login-context|authenticate)$/.test(new URL(request.url()).pathname)) loginRequests.push(request.url());
    });
    await page.goto('/');
    const email = page.getByLabel('Email', { exact: true });
    const password = page.locator('#login-password');
    const submit = page.locator('[data-tour="login-submit"]');
    await expect(page.getByRole('status')).toContainText('Verificando sessão');
    await email.fill('gmarcone@gmail.com');
    await password.fill(LOGIN_PASSWORD);
    await expect(submit).toBeDisabled();
    await password.press('Enter');
    expect(loginRequests).toEqual([]);
    release();
    await expect(submit).toBeEnabled();
    await expect(email).toHaveValue('gmarcone@gmail.com');
    await expect(password).toHaveValue(LOGIN_PASSWORD);
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    expect(apiState.loginPayload).toMatchObject({ email: 'gmarcone@gmail.com', senha: LOGIN_PASSWORD });
    expect(loginRequests).toHaveLength(2);
  });

  test('login imediato: API indisponível não bloqueia campos durante warm-up best effort', async ({ page }) => {
    await mockApi(page);
    await page.clock.install();
    const apiCalls: string[] = [];
    page.on('request', request => {
      if (/\/(api\/|healthz|readyz|livez)/.test(new URL(request.url()).pathname)) apiCalls.push(request.url());
    });
    await page.route('**/api/**', route => route.fulfill({ status: 503, json: {} }));
    await page.goto('/');
    await expect(page.getByLabel('Email', { exact: true })).toBeEditable();
    await expect(page.locator('#login-password')).toBeEditable();
    await page.getByLabel('Email', { exact: true }).fill(session.user.email);
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.clock.fastForward(180_000);
    await expect.poll(() => apiCalls.map(url => new URL(url).pathname).sort()).toEqual(['/api/session/restaurar', '/api/warmup']);
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText(/Não foi possível conectar ao serviço de acesso agora/)).toBeVisible();
    expect(apiCalls).toHaveLength(3);
    expect(apiCalls[2]).toContain('/api/users/login-context');
    await expect(page.locator('#login-password')).toHaveValue('');
  });

  test('login wait: explica demora e permite cancelar sem abrir sessão tardia', async ({ page }, testInfo) => {
    await mockApi(page);
    await page.clock.install();
    let calls = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/users/login-context', async route => {
      calls++;
      await pending;
      await route.fulfill({ json: { clinicas: [{ clinicaId: 1, nome: 'Clínica', slug: 'clinica-hemodinks' }] } }).catch(() => {});
    });
    await loginViaUi(page);
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Conectando ao serviço de acesso');
    await page.clock.fastForward(12_000);
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('primeiro acesso após');
    await page.clock.fastForward(23_000);
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Ainda estamos aguardando');
    const cancel = page.getByRole('button', { name: 'Cancelar tentativa' });
    for (const theme of ['light', 'dark']) {
      await applyThemeForAudit(page, theme);
      await expect(cancel).toBeVisible();
      const audit = await new AxeBuilder({ page }).include('.login-cancel-attempt').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations).toEqual([]);
      await page.keyboard.press('Tab');
      await cancel.focus();
      await expect(cancel).toHaveCSS('outline-style', 'solid');
      await page.screenshot({ path: testInfo.outputPath(`login-cancel-${theme}.png`) });
    }
    await page.screenshot({ path: testInfo.outputPath('login-wait.png') });
    await page.getByRole('button', { name: 'Cancelar tentativa' }).click();
    await expect(page.getByText(/Tentativa de acesso cancelada/)).toBeVisible();
    release();
    await expect(page.locator('#login-password')).toHaveValue('');
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
    expect(calls).toBe(1);
  });

  test('login wait: indisponibilidade permite nova tentativa manual', async ({ page }) => {
    await mockApi(page);
    await page.route('**/api/users/login-context', route => route.fulfill({ status: 503, json: {} }));
    await loginViaUi(page);
    await expect(page.getByText(/Não foi possível conectar ao serviço de acesso agora/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancelar tentativa' })).toHaveCount(0);
    await page.unroute('**/api/users/login-context');
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  });

  test('login wait: timeout encerra espera sem repetir credenciais e permite nova tentativa', async ({ page }) => {
    test.setTimeout(150_000);
    await mockApi(page);
    await page.clock.install();
    let calls = 0;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/users/login-context', async route => {
      calls++;
      await pending;
      await route.fulfill({ status: 503, json: {} }).catch(() => {});
    });
    await loginViaUi(page);
    await expect.poll(() => calls).toBe(1);
    // XMLHttpRequest timeouts use the browser network clock, not page.clock timers.
    await expect(page.getByText(/O servidor não respondeu dentro do tempo de espera/)).toBeVisible({ timeout: 130_000 });
    await expect(page.locator('#login-password')).toHaveValue('');
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(session.user.email);
    await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
    await page.clock.fastForward(180_000);
    expect(calls).toBe(1);
    release();
    await page.unroute('**/api/users/login-context');
    await page.clock.resume();
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  });

  test('bootstrap: API lenta informa a operação real e retry cancela a tentativa anterior', async ({ page }) => {
    await mockApi(page);
    await page.clock.install();
    let calls = 0;
    let recovering = false;
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/legal-acceptances/current', async route => {
      calls++;
      if (!recovering) {
        await pending;
        await route.fulfill({ json: { requiresAcceptance: true } }).catch(() => {});
      } else await route.fallback();
    });
    await loginViaUi(page);
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
    await expect(page.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow');
    await page.clock.fastForward(12_000);
    await expect(page.getByText(/mais de tempo/)).toBeVisible();
    const initialCalls = calls;
    expect(initialCalls).toBeLessThanOrEqual(2);
    await page.clock.fastForward(23_000);
    await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeFocused();
    recovering = true;
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    release();
    await expect(page.getByRole('heading', { name: 'Documentos jurídicos atualizados' })).toHaveCount(0);
    expect(calls).toBe(initialCalls + 1);
  });

  test('bootstrap: timeout termina o loading e permite recuperação', async ({ page }) => {
    await mockApi(page);
    await page.clock.install();
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.abort().catch(() => {}); });
    // The login overlay also has a progressbar. Wait until the legal bootstrap
    // request has started (and its deadline is armed) before advancing time.
    const validationStarted = page.waitForRequest(request => new URL(request.url()).pathname === '/api/legal-acceptances/current');
    await loginViaUi(page);
    await validationStarted;
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
    await expect(page.getByRole('progressbar')).toBeVisible();
    await page.clock.fastForward(60_001);
    await expect(page.getByRole('progressbar')).toHaveCount(0);
    await expect(page.getByText('A conexão demorou demais. Tente novamente.')).toBeVisible();
    release();
    await page.unroute('**/api/legal-acceptances/current');
    await page.getByRole('button', { name: 'Tentar novamente' }).click();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
  });

  for (const status of [503, 500]) {
    test(`bootstrap: falha ${status} não expõe detalhes e permite retry`, async ({ page }) => {
      await mockApi(page);
      await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status, json: { message: 'STACK token tenant-secret' } }));
      await loginViaUi(page);
      await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
      await expect(page.getByText('STACK token tenant-secret')).toHaveCount(0);
      await page.unroute('**/api/legal-acceptances/current');
      await page.getByRole('button', { name: 'Tentar novamente' }).click();
      await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    });
  }

  for (const status of [401, 403, 400]) {
    test(`bootstrap: validação ${status} bloqueia dados operacionais e preserva contexto`, async ({ page }) => {
      await mockApi(page);
      const operational: string[] = [];
      page.on('request', request => {
        if (/\/api\/(dashboard|pacientes|configuracoes-sistema)/.test(request.url())) operational.push(request.url());
      });
      await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status, json: { message: 'internal clinic-id' } }));
      const validationResponse = page.waitForResponse(response => response.url().endsWith('/api/legal-acceptances/current') && response.status() === status);
      await loginViaUi(page);
      await validationResponse;
      if (status === 401) {
        await expect(page.getByText('Sua sessao expirou. Entre novamente para continuar.')).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Acesso ao sistema' })).toBeVisible();
        await expect(page).toHaveURL(/\/$/);
        expect(await page.evaluate(() => sessionStorage.getItem('hemodinks.session'))).toBeNull();
      } else {
        await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
        expect(await page.evaluate(() => sessionStorage.getItem('hemodinks.session'))).toBeNull();
      }
      await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
      expect(operational).toEqual([]);
      await expect(page.getByText('internal clinic-id')).toHaveCount(0);
      if (status !== 401) {
        await page.unroute('**/api/legal-acceptances/current');
        const retried = page.waitForRequest(request => new URL(request.url()).pathname === '/api/legal-acceptances/current');
        await page.getByRole('button', { name: 'Tentar novamente' }).click();
        expect((await retried).headers().authorization).toBe(`Bearer ${session.token}`);
        await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
      }
    });
  }

  test('bootstrap: clínica autorizada só carrega dados após validação e mantém tenant', async ({ page }) => {
    const scopedSession = { ...session, token: `test.${Buffer.from(JSON.stringify({ clinicaSlug: 'clinica-hemodinks', clinicaId: '1' })).toString('base64url')}.signature` };
    await mockApi(page, scopedSession);
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const headers: Record<string, string>[] = [];
    await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.fallback(); });
    page.on('request', request => {
      if (/\/api\/(dashboard|configuracoes-sistema)/.test(request.url())) headers.push(request.headers());
    });
    await loginViaUi(page, '/', scopedSession);
    await expect(page.locator('[role="status"].loading-overlay-panel')).toContainText('Validando sua sessão, clínica e Termos de Uso');
    expect(headers).toEqual([]);
    release();
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await expect.poll(() => headers.length).toBeGreaterThan(0);
    for (const header of headers) {
      expect(header.authorization).toBe(`Bearer ${scopedSession.token}`);
      expect(header['x-clinica-slug']).toBe('clinica-hemodinks');
      expect(header['x-clinica-id']).toBe('1');
    }
  });

  for (const profile of [session, superAdminSession, patientSession,
    ...[{ perfilId: 2, perfilNome: 'Medicos' }, { perfilId: 4, perfilNome: 'Controller' }, { perfilId: 6, perfilNome: 'Equipe' }]
      .map(role => ({ ...session, user: { ...session.user, ...role } })),
  ]) {
    test(`bootstrap: preserva rotas e permissões de ${profile.user.perfilNome}`, async ({ page }) => {
      await mockApi(page, profile);
      await loginViaUi(page, '/', profile);
      await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
      await page.goto('/usuarios');
      if ([2, 3, 4].includes(profile.user.perfilId)) {
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByRole('heading', { name: 'Usuários', exact: true })).toHaveCount(0);
      } else await expect(page).toHaveURL(/\/usuarios$/);
    });
  }

  for (const variant of [{ width: 390, theme: 'light' }, { width: 1280, theme: 'dark' }]) {
    test(`bootstrap: acessibilidade do loading em ${variant.width}px e tema ${variant.theme}`, async ({ page }, testInfo) => {
      await mockApi(page);
      await page.addInitScript(theme => localStorage.setItem('hemodinks.theme', theme), variant.theme);
      await page.setViewportSize({ width: variant.width, height: 850 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      let release!: () => void;
      const pending = new Promise<void>(resolve => { release = resolve; });
      await page.route('**/api/legal-acceptances/current', async route => { await pending; await route.fallback(); });
      await loginViaUi(page);
      await expect(page.getByRole('progressbar')).toBeVisible();
      await expect(page.locator('.auth-panel')).toHaveAttribute('inert', '');
      expect(await page.locator('.loader-ring').evaluate(element => getComputedStyle(element).animationName)).toBe('none');
      expect((await new AxeBuilder({ page }).include('.loading-overlay').analyze()).violations).toEqual([]);
      await expectNoGlobalHorizontalOverflow(page);
      await page.screenshot({ path: testInfo.outputPath('bootstrap.png') });
      release();
      await expect(page.getByRole('progressbar')).toHaveCount(0);
    });
  }

  test('bootstrap: nova sessão sem acesso não reutiliza dados da clínica anterior', async ({ page }) => {
    const apiState = await mockApi(page);
    let releaseLogout!: () => void;
    const pendingLogout = new Promise<void>(resolve => { releaseLogout = resolve; });
    await page.route('**/api/session/sair', async route => {
      await pendingLogout;
      await route.fallback();
    });
    await loginViaUi(page);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toBeVisible();
    await page.goto('/pacientes');
    await expect(page.getByRole('cell', { name: paciente.nomePaciente, exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Menu do usuário', exact: true }).click();
    const logout = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/sair');
    await page.getByRole('button', { name: /sair/i }).click();
    await expect(page.getByRole('heading', { name: 'Acesso ao sistema' })).toBeVisible();
    // A tela de login aparece antes da revogação; só recarregue após encerrar a sessão no mock.
    expect(apiState.authenticated).toBe(true);
    releaseLogout();
    expect((await logout).status()).toBe(204);
    expect(apiState.authenticated).toBe(false);
    await page.route('**/api/users/login-context', route => route.fulfill({ json: { clinicas: [{ clinicaId: 2, nome: 'Clínica Beta', slug: 'beta' }] } }));
    await page.route('**/api/users/authenticate', route => route.fulfill({ json: {
      ...session.user, id: 199, clinicaId: 2, clinicaSlug: 'beta', token: 'beta-token',
    } }));
    await page.route('**/api/legal-acceptances/current', route => route.fulfill({ status: 403, json: {} }));
    const operational: string[] = [];
    page.on('request', request => {
      if (/\/api\/(dashboard|pacientes|configuracoes-sistema)/.test(request.url())) operational.push(request.url());
    });
    const restored = page.waitForResponse(response => new URL(response.url()).pathname === '/api/session/restaurar');
    await page.reload();
    expect((await restored).status()).toBe(401);
    await page.getByLabel('Email').fill(session.user.email);
    await page.locator('#login-password').fill(LOGIN_PASSWORD);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.getByText('Operação não permitida.')).toBeVisible();
    await expect(page.getByText(paciente.nomePaciente, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Painel inicial' })).toHaveCount(0);
    expect(operational).toEqual([]);
  });
}
