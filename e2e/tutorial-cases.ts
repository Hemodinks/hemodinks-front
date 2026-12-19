import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { TUTORIALS, type TutorialId } from '../src/features/tutorials/tutorialRegistry';
import { getTutorialNarration } from '../src/features/tutorials/tutorialNarration';
import { TUTORIAL_MEDIA } from '../scripts/tutorials/library-config';
import { session, superAdminSession, patientSession, tutorialRecordingSession } from './fixtures/session-data';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { expectNoGlobalHorizontalOverflow, openReportsTutorial, expectActiveTourTarget } from './fixtures/page-helpers';

export function registerTutorialCases() {
  test('tutorial de relatórios usa somente alvos data-tour existentes e conclui após as ações', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();

    for (const target of [
      'reports-overview',
      'reports-filters',
      'reports-period',
      'reports-combined-filters',
      'reports-apply',
      'reports-summary',
      'reports-results',
    ]) {
      await expect(page.locator(`[data-tour="${target}"]`)).toHaveCount(1);
    }

    await openReportsTutorial(page);
    const mission = page.locator('.tutorial-mission-popover');
    await expect(mission).toContainText('Etapa 1 de 7');
    await expectActiveTourTarget(page, 'reports-overview');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 2 de 7');
    await expectActiveTourTarget(page, 'reports-filters');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 3 de 7');
    await expectActiveTourTarget(page, 'reports-period');

    await page.waitForTimeout(250);
    await expect(mission).toContainText('Etapa 3 de 7');
    await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).click();
    await expect(mission).toContainText('Etapa 4 de 7');
    await expectActiveTourTarget(page, 'reports-combined-filters');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 5 de 7');
    await expectActiveTourTarget(page, 'reports-apply');
    await page.getByRole('button', { name: 'Consultar' }).click();
    await expect(mission).toContainText('Etapa 6 de 7');
    await expectActiveTourTarget(page, 'reports-summary');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 7 de 7');
    await expectActiveTourTarget(page, 'reports-results');
    await mission.getByRole('button', { name: 'Concluir tutorial' }).click();
    await expect(page.locator('.tutorial-notice[role="status"]')).toContainText('Missão concluída');

    await page.getByRole('button', { name: 'Fechar mensagem do tutorial' }).click();
    await page.getByRole('complementary', { name: 'Ajuda contextual' }).getByRole('button', { name: /abrir ajuda de relatórios/i }).click();
    await expect(page.getByRole('button', { name: 'Reiniciar Missão: dominar os relatórios' })).toBeVisible();
    await page.getByRole('button', { name: 'Reiniciar Missão: dominar os relatórios' }).click();
    await expect(mission).toContainText('Etapa 1 de 7');
    await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
  });

  test('tutorial valida MP3, preferência persistente e navegação por teclado', async ({ page }) => {
    await page.addInitScript(() => {
      const speechState = { cancelCount: 0, spoken: [] as Array<{ text: string; lang: string; rate: number }> };
      class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        voice: SpeechSynthesisVoice | null = null;
        constructor(text: string) { this.text = text; }
      }
      Object.defineProperty(window, '__tutorialSpeechState', { value: speechState });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          cancel: () => { speechState.cancelCount += 1; },
          pause: () => undefined,
          resume: () => undefined,
          getVoices: () => [{ lang: 'pt-BR', name: 'Voz de teste' }],
          speak: (utterance: MockUtterance) => speechState.spoken.push({ text: utterance.text, lang: utterance.lang, rate: utterance.rate }),
        },
      });
    });
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await openReportsTutorial(page);

    const mission = page.locator('.tutorial-mission-popover');
    const runtime = page.locator('[data-tutorial-audio-state]');
    const speech = () => page.evaluate(() => (window as typeof window & { __tutorialSpeechState: { cancelCount: number; spoken: Array<{ text: string; lang: string; rate: number }> } }).__tutorialSpeechState);
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
    expect((await speech()).spoken).toHaveLength(0);

    const initialCancelCount = (await speech()).cancelCount;
    await mission.getByRole('button', { name: 'Pausar narração' }).click();
    await expect(mission.getByRole('button', { name: 'Continuar narração' })).toHaveAttribute('aria-pressed', 'false');
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'paused');
    expect((await speech()).cancelCount).toBeGreaterThanOrEqual(initialCancelCount);
    const spokenBeforeReactivate = (await speech()).spoken.length;
    await mission.getByRole('button', { name: 'Continuar narração' }).click();
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
    expect((await speech()).spoken.length).toBe(spokenBeforeReactivate);
    await mission.getByRole('button', { name: 'Repetir narração' }).click();
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
    expect((await speech()).spoken.length).toBe(spokenBeforeReactivate);
    await mission.getByRole('button', { name: 'Desativar narração' }).click();
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'disabled');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.tutorials.narration-enabled'))).toBe('false');
    await mission.getByRole('button', { name: 'Ativar narração' }).click();
    await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');

    const preference = mission.getByRole('checkbox', { name: 'Não mostrar este tutorial novamente' });
    await preference.check();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('hemodinks.tutorials.hidden'))).toContain('reports-analytics');

    await page.keyboard.press('ArrowRight');
    await expect(mission).toContainText('Etapa 2 de 7');
    await page.keyboard.press('ArrowRight');
    await expect(mission).toContainText('Etapa 3 de 7');
    await page.keyboard.press('ArrowRight');
    await expect(mission).toContainText('Etapa 3 de 7');
    await page.getByRole('textbox', { name: 'Cirurgias Consolidadas - inicial', exact: true }).click();
    await expect(mission).toContainText('Etapa 4 de 7');
    await page.keyboard.press('ArrowLeft');
    await expect(mission).toContainText('Etapa 3 de 7');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.matches('.driver-active-element *, .tutorial-mission-popover *'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(mission).toHaveCount(0);

    await openReportsTutorial(page);
    await expect(mission.getByRole('checkbox', { name: 'Não mostrar este tutorial novamente' })).toBeChecked();
    await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
  });

  test('tutorial usa Web Speech apenas como fallback quando o MP3 falha', async ({ page }) => {
    await page.route('**/tutorials/audio/**', (route) => route.abort());
    await page.addInitScript(() => {
      const state = { spoken: [] as string[] };
      class MockUtterance { lang = ''; rate = 1; voice = null; constructor(public text: string) {} }
      Object.defineProperty(window, '__tutorialFallbackState', { value: state });
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: MockUtterance });
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        cancel: () => undefined, pause: () => undefined, resume: () => undefined,
        getVoices: () => [{ lang: 'pt-BR', name: 'Fallback de teste' }],
        speak: (utterance: MockUtterance) => state.spoken.push(utterance.text),
      } });
    });
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await openReportsTutorial(page);
    await expect(page.locator('[data-tutorial-audio-state]')).toHaveAttribute('data-tutorial-audio-state', 'error');
    await expect.poll(() => page.evaluate(() => (window as typeof window & { __tutorialFallbackState: { spoken: string[] } }).__tutorialFallbackState.spoken.length)).toBeGreaterThan(0);
    await page.locator('.tutorial-mission-popover').getByRole('button', { name: 'Sair do tutorial' }).click();
  });

  test('tutorial respeita prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await openReportsTutorial(page);
    const mission = page.locator('.tutorial-mission-popover');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 3 de 7');
    await expect(page.locator('[data-tour="reports-period"]')).toHaveCSS('animation-name', 'none');
    await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
  });

  test('tutorial permite voltar, repetir narração e sair sem executar ações pelo usuário', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await openReportsTutorial(page);

    const mission = page.locator('.tutorial-mission-popover');
    await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
    await expect(mission).toContainText('Etapa 2 de 7');
    await mission.getByRole('button', { name: 'Repetir narração' }).click();
    await mission.getByRole('button', { name: 'Voltar para a etapa anterior' }).click();
    await expect(mission).toContainText('Etapa 1 de 7');
    await mission.getByRole('button', { name: 'Sair do tutorial' }).click();
    await expect(mission).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible();
  });

  test('tutorial encerra de forma amigável quando um alvo não existe', async ({ page }) => {
    await mockApi(page);
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('Paciente Hemodinks')).toBeVisible();
    await page.locator('[data-tour="reports-results"]').evaluate((element) => element.remove());

    await page.getByRole('complementary', { name: 'Ajuda contextual' })
      .getByRole('button', { name: /abrir ajuda de relatórios/i })
      .click();
    await page.getByRole('button', { name: /iniciar missão: dominar os relatórios/i }).click();
    await expect(page.locator('.tutorial-notice[role="status"]')).toContainText('foi encerrada com segurança');
    await expect(page.locator('.tutorial-mission-popover')).toHaveCount(0);
  });

  test('tutorial de relatórios funciona em desktop e mobile e respeita o perfil', async ({ page }) => {
    const isValidationCapture = process.env.TUTORIAL_CAPTURE_VALIDATION === '1';
    const validationSession = isValidationCapture ? tutorialRecordingSession : session;
    await mockApi(page, validationSession, { sanitizedTutorial: isValidationCapture });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await loginViaUi(page, '/relatorios', validationSession);
      await expect(page.getByText(isValidationCapture ? 'Registro Fictício 001' : 'Paciente Hemodinks')).toBeVisible();
      await openReportsTutorial(page);
      await expect(page.locator('.tutorial-mission-popover')).toBeVisible();
      await expectNoGlobalHorizontalOverflow(page);
      if (isValidationCapture) {
        const mission = page.locator('.tutorial-mission-popover');
        await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
        await mission.getByRole('button', { name: 'Continuar tutorial' }).click();
        await expect(mission).toContainText('Etapa 3 de 7');
        await page.screenshot({ path: `artifacts/tutorials/validation/reports-${width}.png` });
      }
      await page.locator('.tutorial-mission-popover').getByRole('button', { name: 'Sair do tutorial' }).click();
    }

    await page.evaluate(() => sessionStorage.clear());
    await mockApi(page, patientSession);
    await loginViaUi(page, '/relatorios', patientSession);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator('[data-tour="start-reports-tutorial"]')).toHaveCount(0);
  });

  // Tutoriais guiados das telas novas: todas as etapas existem no computador e no celular.
  for (const [id, path] of [['insurer-rules', '/opcoes'], ['receivables', '/historico-faturamento'], ['agreed-values', '/historico-faturamento'],
    ['doctor-statement', '/historico-faturamento'], ['insurer-reconciliation', '/faturamento-medico'], ['clinic-rules', '/opcoes'], ['dashboard-overview', '/dashboard'],
    ['patient-import', '/pacientes'], ['repeat-surgery', '/pacientes'], ['glosa-appeal', '/pacientes']] as const) {
    for (const width of [1440, 390]) {
      test(`tutorial guiado ${id} conclui em ${width}px`, async ({ page }, testInfo) => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        await mockApi(page);
        await page.route('**/api/convenios/', route => route.fulfill({ json: [{ idConvenio: 7, descricaoConvenio: 'Unimed', prazoRecursoGlosaDias: 30 }] }));
        await page.route('**/pago-x-combinado/configuracao', route => route.fulfill({ json: { modelo: 'percentual-por-convenio', percentualPadrao: 50, convenios: [{ convenioId: 7, convenio: 'Unimed', percentualDemais: 70 }] } }));
        await page.route('**/api/convenios-procedimentos-precos/**', route => route.fulfill({ json: [] }));
        await page.route(/\/api\/faturamentos-medicos\/pago-x-combinado(\?.*)?$/, route => route.fulfill({ json: {
          modelo: 'percentual-por-convenio', modeloPadrao: 'percentual-por-convenio', percentualPadrao: 50, convenios: [], itens: [],
          total: { comparadas: 0, abaixoDoCombinado: 0, semPreco: 0, semValorPago: 0, emAberto: 0, combinado: 0, pago: 0, explicadoPorGlosa: 0, semExplicacao: 0, pagoAMais: 0 },
        } }));
        await page.route('**/api/faturamentos-medicos/a-receber**', route => route.fulfill({ json: {
          total: { quantidade: 0, valor: 0, ate30: 0, de31a60: 0, de61a90: 0, acima90: 0 }, convenios: [], minimoPagamentos: 3, prazoMedioClinicaDias: null, amostraClinica: 0,
          previsao: { atrasado: 0, proximos30: 0, de31a60: 0, de61a90: 0, depois90: 0, semPrevisao: 0 },
        } }));
        await page.route('**/api/motivos-glosa/', route => route.fulfill({ json: [{ id: 1, descricao: 'Documentação incompleta', justificativaRecurso: 'Segue a documentação.', justificativaPersonalizada: false }] }));
        await page.route('**/api/faturamentos-medicos/extrato-medico?**', route => route.fulfill({ json: {
          medicoUserId: 7, medico: 'Dra. Teste', ano: 2026, mes: 11, resumo: { cirurgias: 0, faturado: 0, pago: 0, glosado: 0, aReceber: 0, pagasSemValor: 0 }, cirurgias: [], participacoesAuxiliar: [],
        } }));
        await page.route('**/api/pacientes/*/carta-recurso-glosa', route => route.fulfill({ json: {
          clinica: 'Clínica Teste', clinicaCnpj: null, paciente: 'Paciente Fictício', convenio: 'Unimed', medico: 'Dra. Teste', hospital: 'Hospital Central', dataAtendimento: '2026-11-03T00:00:00',
          guiaAutorizacao: 'G-1', guiaInternacaoOuSadt: null, procedimentos: [{ codigo: '30906011', descricao: 'Procedimento fictício' }], valorGlosa: 100, pagamentoRegistrado: true,
          motivoGlosa: 'Documentação incompleta', justificativa: 'Segue a documentação.', dataGlosa: '2026-11-20', prazoRecursoGlosa: '2026-12-20', dataEnvioRecursoGlosa: null,
        } }));
        const tutorial = TUTORIALS[id];
        await loginViaUi(page, path);
        await page.getByRole('complementary', { name: 'Ajuda contextual' }).getByRole('button', { name: /abrir ajuda/i }).click();
        await page.locator(`[data-tour="start-${id}-tutorial"]`).click();
        const mission = page.locator('.tutorial-mission-popover');
        for (const [index, step] of tutorial.steps.entries()) {
          await expect(mission).toContainText(`Etapa ${index + 1} de ${tutorial.steps.length}`);
          await expect(page.locator(step.target)).toBeVisible();
          // Espera a rolagem suave terminar: a posição final precisa mostrar o balão inteiro e a área destacada.
          await page.evaluate(() => new Promise<void>((resolve) => {
            let last = ''; let stable = 0;
            const check = () => {
              const box = document.querySelector('.driver-active-element')?.getBoundingClientRect();
              const now = `${box?.top}|${document.querySelector('.tutorial-mission-popover')?.getBoundingClientRect().top}`;
              stable = now === last ? stable + 1 : 0; last = now;
              if (stable > 15) resolve(); else requestAnimationFrame(check);
            };
            check();
          }));
          await expect(page.locator(step.target)).toBeInViewport();
          await expect(mission).toBeInViewport({ ratio: 1 });
          await page.screenshot({ path: testInfo.outputPath(`${id}-${width}-${index + 1}.png`) });
          if (step.id === 'list') await page.locator(step.target).getByRole('button').first().click();
          else if (step.action === 'click') await page.locator(step.target).click();
          else await mission.getByRole('button', { name: index === tutorial.steps.length - 1 ? 'Concluir tutorial' : 'Continuar tutorial' }).click();
        }
        await expect(page.locator('.tutorial-notice[role="status"]')).toContainText('Missão concluída');
      });
    }
  }

  test('grava tutorial local de relatórios com dados sanitizados', async ({ page }) => {
    test.skip(process.env.TUTORIAL_LOCAL_RECORDING !== '1', 'Executado somente pelo script de gravação local.');
    const timelineOutput = resolve('artifacts/tutorials/reports/timeline.json');
    const tutorial = TUTORIALS['reports-analytics'];
    const postNarrationMs = 650;
    const recordingOriginEpochMs = Date.now();
    const timelineSteps: Array<{
      index: number;
      id: string;
      visualStartMs: number;
      narrationStartMs: number;
      narrationEndMs: number;
      actionAtMs: number;
    }> = [];
    const elapsed = () => Date.now() - recordingOriginEpochMs;
    const pause = (milliseconds: number) => page.waitForTimeout(milliseconds);
    await mockApi(page, tutorialRecordingSession, { sanitizedTutorial: true });
    await loginViaUi(page, '/relatorios', tutorialRecordingSession);
    await expect(page.getByText('Registro Fictício 001')).toBeVisible();
    // O cabeçalho mostra só o nome; o e-mail fica dentro do menu do usuário.
    await expect(page.getByRole('button', { name: 'Menu do usuário', exact: true })).toContainText('Usuário Fictício');
    await pause(700);
    await page.getByRole('complementary', { name: 'Ajuda contextual' }).getByRole('button', { name: /abrir ajuda de relatórios/i }).click();
    await pause(700);
    await page.getByRole('button', { name: /iniciar missão: dominar os relatórios|reiniciar missão: dominar os relatórios/i }).click();
    const mission = page.locator('.tutorial-mission-popover');
    const runtime = page.locator('[data-tutorial-audio-state]');
    for (const [position, step] of tutorial.steps.entries()) {
      const index = position + 1;
      const narration = getTutorialNarration(step);
      if (!narration.audio) throw new Error(`Etapa ${step.id} não possui MP3 estático.`);
      await expect(mission).toContainText(`Etapa ${index} de ${tutorial.steps.length}`);
      const visualStartMs = elapsed();
      await expect(runtime).toHaveAttribute('data-tutorial-step', step.id);
      await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
      const narrationStartMs = elapsed();
      await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'finished', { timeout: 60_000 });
      const narrationEndMs = elapsed();
      await pause(postNarrationMs);
      const actionAtMs = elapsed();
      timelineSteps.push({ index, id: step.id, visualStartMs, narrationStartMs, narrationEndMs, actionAtMs });
      if (step.interaction?.type === 'click') await page.locator(step.interaction.target).click();
      else await mission.getByRole('button', { name: position === tutorial.steps.length - 1 ? 'Concluir tutorial' : 'Continuar tutorial' }).click();
    }
    await expect(page.getByRole('status').filter({ hasText: 'Missão concluída' })).toBeVisible();
    await pause(900);
    await mkdir(dirname(timelineOutput), { recursive: true });
    await writeFile(timelineOutput, JSON.stringify({
      tutorialId: tutorial.id,
      recordingOriginEpochMs,
      preNarrationMs: 0,
      postNarrationMs,
      completedAtMs: elapsed(),
      steps: timelineSteps,
    }, null, 2));
  });

  const libraryRecordingRoutes: Partial<Record<TutorialId, string>> = {
    'login-clinic': '/',
    'clinic-registration': '/clinicas',
    'team-identification': '/clinicas',
    'patient-registration': '/pacientes',
    'surgery-registration': '/pacientes',
    'billing-management': '/faturamento-medico',
    'report-export': '/relatorios',
    'full-text-search': '/pacientes',
    'user-access': '/usuarios',
    'clinic-switch': '/clinicas',
    'agenda-notifications': '/agenda',
  };

  for (const tutorialId of Object.keys(libraryRecordingRoutes) as TutorialId[]) {
    test(`grava biblioteca sanitizada: ${tutorialId}`, async ({ page }, testInfo) => {
      test.skip(process.env.TUTORIAL_LIBRARY_RECORDING !== '1');
      const tutorial = TUTORIALS[tutorialId];
      const media = TUTORIAL_MEDIA[tutorialId];
      const recordingSession = tutorialId.startsWith('clinic-') || tutorialId === 'team-identification'
        ? { ...superAdminSession, token: 'token-ficticio-biblioteca', user: { ...superAdminSession.user, nome: 'Administrador Fictício', email: 'admin@example.invalid' } }
        : { ...session, token: 'token-ficticio-biblioteca', user: { ...session.user, nome: 'Usuário Fictício', email: 'tutorial@example.invalid' } };
      await mockApi(page, recordingSession, { sanitizedTutorial: true });
      const route = libraryRecordingRoutes[tutorialId]!;
      if (tutorialId === 'login-clinic') {
        await page.goto('/');
        await page.getByLabel('Email').fill('tutorial@example.invalid');
        await page.locator('#login-password').fill('credencial-ficticia');
      } else {
        await loginViaUi(page, route, recordingSession);
        // Gravação estável: o painel de filtros já aberto, como antes (a missão também o abre sozinha no passo).
        if (tutorialId === 'billing-management') {
          const filters = page.getByRole('button', { name: /^Filtros do faturamento/ });
          if (await filters.getAttribute('aria-expanded') !== 'true') await filters.click();
        }
      }
      await page.waitForTimeout(700);
      const origin = Date.now();
      if (tutorialId === 'login-clinic') {
        await page.getByRole('button', { name: 'Tutorial de acesso' }).click();
      } else {
        const help = page.getByRole('complementary', { name: 'Ajuda contextual' });
        await help.getByRole('button', { name: /Abrir ajuda/i }).click();
        await page.locator(`[data-tour="start-${tutorialId}-tutorial"]`).click();
      }
      const timeline = { tutorialId, slug: media.slug, completedAtMs: 0, steps: [] as Array<Record<string, number | string>> };
      const runtime = page.locator('[data-tutorial-audio-state]');
      for (const [index, step] of tutorial.steps.entries()) {
        await expect(page.locator(step.target)).toBeVisible({ timeout: 10_000 });
        const visualStartMs = Date.now() - origin;
        await expect(runtime).toHaveAttribute('data-tutorial-step', step.id);
        await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'playing');
        const narrationStartMs = Date.now() - origin;
        await expect(runtime).toHaveAttribute('data-tutorial-audio-state', 'finished', { timeout: 60_000 });
        const narrationEndMs = Date.now() - origin;
        await page.waitForTimeout(650);
        if (step.interaction?.type === 'click') await page.locator(step.interaction.target).click();
        else await page.locator('.tutorial-mission-popover').getByRole('button', { name: index === tutorial.steps.length - 1 ? 'Concluir tutorial' : 'Continuar tutorial' }).click();
        timeline.steps.push({ index: index + 1, id: step.id, visualStartMs, narrationStartMs, narrationEndMs, actionAtMs: Date.now() - origin });
      }
      await page.waitForTimeout(800);
      timeline.completedAtMs = Date.now() - origin;
      await writeFile(testInfo.outputPath('timeline.json'), `${JSON.stringify(timeline, null, 2)}\n`, 'utf8');
    });
  }
}
