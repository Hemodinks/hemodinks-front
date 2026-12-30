import { expect, test, type Page } from '@playwright/test';
import { loginViaUi } from './fixtures/login';
import { mockApi } from './fixtures/mock-api';
import { agendaEvent, paciente } from './fixtures/session-data';
import { visibleHorizontalScrollers } from './mobile-overflow-cases';

// #384: mesma verificação do painel inicial (#381) nas telas principais, com textos longos o bastante para estourar
// a largura do celular se algum bloco perder a quebra de linha. Nome com "responsive #163:" entra na matriz responsiva.
const LONG_NAME = 'Maria Aparecida de Albuquerque Cavalcanti Vasconcelos Figueiredo Nogueira';
const LONG_HOSPITAL = 'Hospital Universitário Regional de Alta Complexidade Cardiovascular e Neurológica';
const LONG_PROCEDURE = 'Angioplastia transluminal percutânea de múltiplos vasos com implante de stent farmacológico';

function longPatients() {
  return Array.from({ length: 6 }, (_, index) => ({
    ...paciente,
    id: 100 + index,
    nomePaciente: `${LONG_NAME} ${index + 1}`,
    hospital: LONG_HOSPITAL,
    medico: 'Dra. Ana Beatriz Montenegro de Souza Albuquerque Figueiredo',
    convenio: 'Plano de Saúde Corporativo Nacional Premium Internacional',
    procedimento: LONG_PROCEDURE,
    procedimentos: [{ ...paciente.procedimentos[0], procedimento: LONG_PROCEDURE }],
    email: 'paciente.com.um.endereco.de.email.bem.comprido@clinica-hemodinks.com.br',
  }));
}

// "Hoje" no fuso do navegador (a matriz responsiva usa America/Sao_Paulo), não no do Node: no CI o Node roda em UTC e,
// das 21h à meia-noite de Brasília, a data UTC já é o dia seguinte e os eventos sumiriam do dia selecionado.
function todayAt(hour: number, timeZone: string) {
  const now = new Date();
  const day = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const offset = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(now).find(part => part.type === 'timeZoneName')?.value.replace('GMT', '') || '+00:00';
  return new Date(`${day}T${String(hour).padStart(2, '0')}:00:00${offset}`);
}

function longEvents(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return Array.from({ length: 4 }, (_, index) => {
    const start = todayAt(8 + index * 2, timeZone);
    return {
      ...agendaEvent,
      id: 200 + index,
      title: `Cirurgia cardíaca de alta complexidade com equipe multidisciplinar ${index + 1}`,
      description: `${LONG_PROCEDURE} no ${LONG_HOSPITAL}`,
      start: start.toISOString(),
      end: new Date(start.getTime() + 90 * 60_000).toISOString(),
    };
  });
}

// O body tem overflow-x: hidden, então um bloco que não quebra linha é cortado na borda em vez de alargar a página:
// procura elementos visíveis que passam da borda direita fora de uma área que rola ou corta de propósito.
// A borda é a largura configurada do viewport: na emulação de celular o innerWidth cresce até caber o conteúdo largo.
function elementsPastRightEdge(page: Page, width: number) {
  return page.evaluate(edge => Array.from(document.querySelectorAll<HTMLElement>('body *'))
    .filter(element => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0 || rect.right <= edge + 1) return false;
      if (getComputedStyle(element).visibility === 'hidden' || element.closest('[aria-hidden="true"], [inert]')) return false;
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflowX !== 'visible') return false;
      }
      return true;
    })
    .map(element => `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`), width);
}

// Botão cujo conteúdo não cabe nele (texto vazando de um botão de ícone, rótulo cortado). Ignora o que está oculto só
// visualmente (clip-path, como o cabeçalho da tabela que vira cartões no celular e continua para leitor de tela).
function buttonsWithClippedContent(page: Page) {
  return page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('button, a[role="button"]'))
    .filter(element => {
      if (!element.checkVisibility() || element.closest('[aria-hidden="true"], [inert]')) return false;
      for (let node: HTMLElement | null = element; node && node !== document.body; node = node.parentElement) {
        if (getComputedStyle(node).clipPath !== 'none') return false;
      }
      return element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
    })
    .map(element => `${element.tagName.toLowerCase()}.${[...element.classList].join('.')} "${element.getAttribute('aria-label') ?? element.textContent?.trim()}"`));
}

async function expectNoHorizontalScroll(page: Page, screen: string) {
  const width = page.viewportSize()?.width ?? 1440;
  expect(await visibleHorizontalScrollers(page), `${screen}: área com rolagem horizontal e barra visível`).toEqual([]);
  expect(await page.evaluate(edge => document.documentElement.scrollWidth <= edge + 1, width),
    `${screen}: página mais larga que a tela`).toBe(true);
  expect(await elementsPastRightEdge(page, width), `${screen}: conteúdo cortado na borda direita`).toEqual([]);
  expect(await buttonsWithClippedContent(page), `${screen}: botão com conteúdo maior que ele`).toEqual([]);
}

export function registerScreenOverflowCases() {
  test('responsive #163: pacientes (lista e formulário) sem rolagem horizontal com dados longos', async ({ page }) => {
    const state = await mockApi(page);
    state.pacientes = longPatients();
    await loginViaUi(page, '/pacientes');
    await expect(page.getByText(`${LONG_NAME} 1`).first()).toBeVisible();
    await expectNoHorizontalScroll(page, 'lista de pacientes');

    await page.goto('/pacientes/100');
    await expect(page.getByRole('textbox', { name: 'Paciente', exact: true })).toHaveValue(`${LONG_NAME} 1`);
    await expectNoHorizontalScroll(page, 'formulário de paciente');
  });

  test('responsive #163: agenda em mês, semana e lista sem rolagem horizontal com eventos longos', async ({ page }, testInfo) => {
    const state = await mockApi(page);
    state.events = longEvents(testInfo.project.use.timezoneId);
    await loginViaUi(page, '/agenda');
    const modes = page.getByRole('group', { name: 'Visualização da agenda' });
    await expect(page.getByRole('region', { name: 'Eventos da data selecionada' })).toContainText('Cirurgia cardíaca');
    await expectNoHorizontalScroll(page, 'agenda (mês)');

    await modes.getByRole('button', { name: 'Semana', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Agenda da semana', exact: true }).getByRole('article').first()).toBeVisible();
    await expectNoHorizontalScroll(page, 'agenda (semana)');

    await modes.getByRole('button', { name: 'Lista', exact: true }).click();
    await expect(page.getByText(/Cirurgia cardíaca de alta complexidade/).first()).toBeVisible();
    await expectNoHorizontalScroll(page, 'agenda (lista)');
  });

  test('responsive #163: lista da agenda separa o rótulo "Hoje" do contorno do dia (#450)', async ({ page }, testInfo) => {
    const state = await mockApi(page);
    state.events = longEvents(testInfo.project.use.timezoneId);
    await loginViaUi(page, '/agenda');
    await page.getByRole('group', { name: 'Visualização da agenda' }).getByRole('button', { name: 'Lista', exact: true }).click();
    const list = page.getByRole('region', { name: 'Agenda em lista' });
    const label = list.getByRole('heading', { name: 'Hoje', exact: true });
    await expect(label).toBeVisible();
    const today = list.locator('.agenda-period-day[aria-current="date"]');
    const gap = await today.evaluate((button, heading) => {
      const style = getComputedStyle(button);
      const outline = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      return button.getBoundingClientRect().top - outline - (heading as Element).getBoundingClientRect().bottom;
    }, await label.elementHandle());
    expect(gap, 'contorno do dia de hoje sobre o rótulo "Hoje"').toBeGreaterThanOrEqual(0);
  });

  test('responsive #163: faturamento sem rolagem horizontal com dados longos', async ({ page }) => {
    const state = await mockApi(page);
    state.pacientes = longPatients();
    await loginViaUi(page, '/faturamento-medico');
    await expect(page.getByText(`${LONG_NAME} 1`).first()).toBeVisible();
    await expectNoHorizontalScroll(page, 'faturamento');
  });

  test('responsive #163: resumo do mês do histórico não corta rótulos nem valores (#446)', async ({ page }) => {
    const state = await mockApi(page);
    state.pacientes = Array.from({ length: 4 }, (_, index) => ({ ...paciente, id: 300 + index,
      faturamento: { honorariosCirurgiao: 312456.78, valorGlosa: 23456.78 } }));
    await loginViaUi(page, '/historico-faturamento');
    await page.getByRole('button', { name: /Junho/ }).first().click();
    const grid = page.locator('.billing-history-month-summary-grid').first();
    await expect(grid.getByText('R$ 1.249.827,12')).toBeVisible();

    const clipped = () => grid.evaluate(element => Array.from(element.querySelectorAll('small, strong')).filter(text => {
      const card = text.closest('article')!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(text);
      const box = range.getBoundingClientRect();
      return box.right > card.right - 2 || box.left < card.left;
    }).map(text => text.textContent));
    expect(await clipped()).toEqual([]);
    if ((page.viewportSize()?.width ?? 1440) <= 430) {
      await page.setViewportSize({ width: 320, height: 800 });
      expect(await clipped(), '320 px').toEqual([]);
    }
  });

  test('responsive #163: relatórios com valores na casa do milhão sem cortes e com ações visíveis (#448)', async ({ page }) => {
    const state = await mockApi(page);
    state.pacientes = longPatients().map(patient => ({ ...patient, faturamento: { honorariosCirurgiao: 1312456.78, valorGlosa: 23456.78 } }));
    await loginViaUi(page, '/relatorios');
    await expect(page.getByText('R$ 7.874.740,68')).toBeVisible();

    const clippedValues = await page.locator('.billing-summary-card').evaluateAll(cards => cards.flatMap(card => {
      const box = card.getBoundingClientRect();
      if (!box.width) return [];
      return Array.from(card.querySelectorAll('strong')).filter(value => {
        const range = document.createRange();
        range.selectNodeContents(value);
        const text = range.getBoundingClientRect();
        return text.right > box.right - 2 || text.left < box.left;
      }).map(value => value.textContent);
    }));
    expect(clippedValues, 'valor do resumo passa da borda do cartão').toEqual([]);

    const wrap = page.locator('.reports-table-wrap');
    const hiddenActions = await wrap.evaluate(element => {
      const edge = element.getBoundingClientRect().right;
      return Array.from(element.querySelectorAll('tbody td[data-label="Ações"] button'))
        .filter(button => button.getBoundingClientRect().right > edge + 1).map(button => button.textContent?.trim());
    });
    expect(hiddenActions, 'Detalhes/PDF fora da área visível').toEqual([]);
    await expectNoHorizontalScroll(page, 'relatórios');
  });

  test('responsive #163: configurações sem rolagem horizontal', async ({ page }) => {
    await mockApi(page);
    await page.route('**/api/auditoria-clinica/configuracao', route => route.fulfill({ json: { auditarAtendimentos: false } }));
    await page.route('**/api/users/me/mfa', route => route.fulfill({
      json: { elegivel: true, habilitado: false, habilitadoEm: null, codigosRecuperacaoRestantes: 0 } }));
    await loginViaUi(page, '/opcoes');
    await expect(page.getByRole('heading', { name: 'Alterar senha' })).toBeVisible();
    await expectNoHorizontalScroll(page, 'configurações');
  });
}
