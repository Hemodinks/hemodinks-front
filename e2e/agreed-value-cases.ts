import { expect, test, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };
type Procedure = { codigo: string | null; procedimento: string; preco: number | null; percentual: number | null; valor: number | null };

const CRANIO = { codigo: '31401015', procedimento: 'Embolização de aneurisma cerebral por oclusão sacular com dispositivo' };
const ANGIO = { codigo: '40813185', procedimento: 'Angiografia medular' };
const priced = (base: { codigo: string; procedimento: string }, preco: number, percentual = 100): Procedure =>
  ({ ...base, preco, percentual, valor: preco * percentual / 100 });

// Uma cirurgia por situação: abaixo, glosa, conforme, acima, sem preço e em aberto.
function surgeries(percentual: number) {
  const agreed = 10000 + 4000 * percentual / 100;
  const base = { convenioId: 7, convenio: 'Unimed', glosa: 0, explicadaPorGlosa: 0, semExplicacao: 0, dataAtendimento: '2026-11-10T00:00:00' };
  const two = [priced(CRANIO, 10000), priced(ANGIO, 4000, percentual)];
  return [
    { ...base, pacienteId: 11, paciente: 'Maria Aparecida dos Santos', situacao: 'abaixo', combinado: agreed, pago: agreed - 2000, glosa: 1500, diferenca: 2000, explicadaPorGlosa: 1500, semExplicacao: 500, procedimentos: two },
    { ...base, pacienteId: 12, paciente: 'João Batista Lima', situacao: 'glosa', combinado: 10000, pago: 9000, glosa: 1000, diferenca: 1000, explicadaPorGlosa: 1000, procedimentos: [priced(CRANIO, 10000)] },
    { ...base, pacienteId: 13, paciente: 'Ana Souza', situacao: 'conforme', combinado: 4000, pago: 4000, diferenca: 0, procedimentos: [priced(ANGIO, 4000)] },
    { ...base, pacienteId: 14, paciente: 'Carlos Pereira', convenioId: 8, convenio: 'Bradesco Saúde', situacao: 'acima', combinado: 4000, pago: 4200, diferenca: -200, procedimentos: [priced(ANGIO, 4000)] },
    { ...base, pacienteId: 15, paciente: 'Helena Costa', convenioId: 8, convenio: 'Bradesco Saúde', situacao: 'sem-preco', combinado: null, pago: 3000, diferenca: null, procedimentos: [{ ...CRANIO, preco: null, percentual: null, valor: null }] },
    { ...base, pacienteId: 16, paciente: 'Paulo Nunes', situacao: 'em-aberto', combinado: 10000, pago: null, diferenca: null, procedimentos: [priced(CRANIO, 10000)] },
  ];
}

// #541: pago x combinado em Opções, Histórico, Faturamento e Relatórios.
export function registerAgreedValueCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: Record<string, unknown>;
}) {
  const check = async (page: Page, testInfo: TestInfo, selector: string, name: string) => {
    for (const width of [1440, 820, 412, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: `${name} ${width}px` }).toBe(true);
      const audit = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${name} ${width}px`).toEqual([]);
      await page.screenshot({ path: testInfo.outputPath(`${name}-${width}.png`), fullPage: true });
    }
    // Mesma tela no tema claro e no visual neutro, em desktop e celular.
    for (const visual of ['claro', 'neutro']) {
      await page.evaluate((name) => {
        if (name === 'claro') delete document.documentElement.dataset.theme;
        else document.documentElement.dataset.colorStyle = 'neutral';
      }, visual);
      for (const width of [1440, 412]) {
        await page.setViewportSize({ width, height: 900 });
        const audit = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(audit.violations, `${name} ${visual} ${width}px`).toEqual([]);
        await page.screenshot({ path: testInfo.outputPath(`${name}-${visual}-${width}.png`), fullPage: true });
      }
    }
    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'dark';
      delete document.documentElement.dataset.colorStyle;
    });
    await page.setViewportSize({ width: 1440, height: 900 });
  };

  const mockReport = async (page: Page) => {
    let modeloPadrao = 'percentual-por-convenio';
    const queries: Array<string | null> = [];
    await page.route(/\/api\/faturamentos-medicos\/pago-x-combinado(\?.*)?$/, route => {
      const override = new URL(route.request().url()).searchParams.get('modelo');
      queries.push(override);
      const modelo = override || modeloPadrao;
      return route.fulfill({ json: {
        modelo, modeloPadrao, percentualPadrao: 50,
        total: { comparadas: 4, abaixoDoCombinado: 1, semPreco: 1, semValorPago: 0, emAberto: 1, combinado: 30000, pago: 27200, explicadoPorGlosa: 2500, semExplicacao: 500, pagoAMais: 200 },
        convenios: [{ convenioId: 7, convenio: 'Unimed', percentualDemais: 50, resumo: {} }, { convenioId: 8, convenio: 'Bradesco Saúde', percentualDemais: null, resumo: {} }],
        itens: surgeries(modelo === 'soma-integral' ? 100 : 50),
      } });
    });
    await page.route(/\/api\/faturamentos-medicos\/(\?.*)?$/, route => route.fulfill({ json: {
      items: surgeries(50).map((item) => ({ ...paciente, id: item.pacienteId, nomePaciente: item.paciente, convenio: item.convenio, convenioId: item.convenioId,
        dataAtendimento: item.dataAtendimento, pagamento: item.pago == null ? '' : `R$ ${item.pago},00`, repasseGlosa: item.glosa ? `R$ ${item.glosa},00` : '', statusPago: item.pago != null })),
      page: 1, pageSize: 100, totalItems: 6, totalPages: 1,
    } }));
    return { queries, setDefault: (value: string) => { modeloPadrao = value; } };
  };

  test('pago x combinado: aba do histórico soma, explica a conta e troca o modelo só na consulta', async ({ page }, testInfo) => {
    test.setTimeout(240_000); // auditoria axe em várias larguras e temas
    await setup(page, session);
    const report = await mockReport(page);
    await login(page, '/historico-faturamento', session);
    await page.locator('.billing-history-tabs').waitFor();
    const month = page.getByRole('button', { expanded: false }).filter({ hasText: 'Novembro' }).first();
    if (await month.count()) await month.click();
    await expect(page.getByRole('row', { name: /Maria Aparecida/ })).toContainText(/R\$\s2\.000,00 a menos/);
    await check(page, testInfo, '.billing-history-table', 'historico-mes');
    await page.getByRole('button', { name: 'Informações resumidas de Maria Aparecida dos Santos' }).click();
    const summary = page.getByRole('dialog');
    await expect(summary.getByRole('region', { name: 'Pago x combinado' })).toContainText(/R\$\s4\.000,00 × 50% = R\$\s2\.000,00/);
    await check(page, testInfo, '.billing-summary-modal', 'resumo');
    await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Pago x combinado' }).click();

    const panel = page.getByRole('region', { name: 'Pago x combinado', exact: true });
    await expect(panel).toContainText('Soma de 4 cirurgias comparadas. Fora da soma: 1 ainda não paga, 1 sem preço cadastrado.');
    await expect(panel.locator('.agreed-cards div').filter({ hasText: 'A menos, sem explicação' })).toContainText('R$ 500,00');
    await expect(panel.getByRole('note')).toContainText('Bradesco Saúde: 31401015');
    await panel.getByRole('button', { name: 'Ver conta de Maria Aparecida dos Santos' }).click();
    await expect(panel.getByRole('list', { name: 'Conta do valor combinado' })).toContainText(/R\$\s4\.000,00 × 50% = R\$\s2\.000,00/);
    await check(page, testInfo, '.agreed-panel', 'historico');

    await panel.getByRole('combobox', { name: 'Modelo de cálculo' }).selectOption('soma-integral');
    const badge = panel.getByRole('button', { name: /Cálculo: soma integral/ });
    await badge.click();
    await expect(page.getByRole('group', { name: 'Como o combinado é calculado' })).toContainText('Modelo escolhido só nesta consulta. O padrão da clínica é percentual por convênio.');
    await page.keyboard.press('Escape');
    expect(report.queries).toContain('soma-integral');

    await panel.getByRole('combobox', { name: 'Pago x combinado' }).selectOption('sem-preco');
    await expect(panel).toContainText('Soma de 0 cirurgias comparadas. Fora da soma: 1 sem preço cadastrado.');
    await panel.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(panel).toContainText('Soma de 4 cirurgias comparadas');
    await panel.getByRole('link', { name: /Cadastrar preços/ }).click();
    await expect(page).toHaveURL(/aba=convenios/);
  });

  test('pago x combinado: faturamento e relatórios mostram, filtram e indicam o modelo', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    await setup(page, session);
    await mockReport(page);
    for (const [path, filters, name] of [['/faturamento-medico', 'Filtros do faturamento', 'faturamento'], ['/relatorios', 'Filtros dos relatórios', 'relatorios']]) {
      await login(page, path, session);
      const strip = page.getByRole('region', { name: 'Pago x combinado das cirurgias filtradas' });
      await expect(strip).toContainText('4 cirurgias comparadas nesta consulta. 2 ficaram fora da soma');
      await expect(strip.getByRole('button', { name: /Cálculo: percentual por convênio/ })).toBeVisible();
      await expect(page.getByRole('row', { name: /Maria Aparecida/ })).toContainText(/R\$\s2\.000,00 a menos/);
      await check(page, testInfo, '.agreed-strip', name);
      if (name === 'relatorios') {
        for (const [button, extension] of [['Exportar Planilha', 'xlsx'], ['Exportar PDF', 'pdf']]) {
          const download = page.waitForEvent('download');
          await page.getByRole('button', { name: 'Exportar', exact: true }).click();
          await page.getByRole('button', { name: button }).click();
          await (await download).saveAs(testInfo.outputPath(`relatorio.${extension}`));
        }
        const individual = page.waitForEvent('download');
        await page.getByRole('button', { name: 'PDF de Maria Aparecida dos Santos' }).click();
        await (await individual).saveAs(testInfo.outputPath('ficha.pdf'));
        await page.getByRole('button', { name: 'Detalhes de Maria Aparecida dos Santos' }).click();
        await expect(page.getByRole('region', { name: 'Pago x combinado', exact: true })).toContainText('Glosa registrada');
        await check(page, testInfo, '.reports-details-row', 'relatorios-detalhe');
      }

      await page.getByRole('button', { name: new RegExp(filters) }).click();
      await page.getByRole('combobox', { name: 'Pago x combinado' }).selectOption('abaixo');
      await page.getByRole('button', { name: 'Consultar' }).click();
      await expect(page.getByRole('button', { name: 'Remover filtro Pago x combinado: Abaixo do combinado' })).toBeVisible();
      await expect(strip).toContainText('1 cirurgia comparada nesta consulta.');
      await expect(page.getByRole('row', { name: /Ana Souza/ })).toHaveCount(0);
      await check(page, testInfo, '.billing-filter-panel', `${name}-filtros`);
    }
  });

  test('pago x combinado: Opções → Convênios define modelo, percentual e preços', async ({ page }, testInfo) => {
    test.setTimeout(240_000);
    await setup(page, session);
    const saved: unknown[] = [];
    let modelo = 'percentual-por-convenio';
    const convenios = [{ convenioId: 8, convenio: 'Bradesco Saúde', percentualDemais: null as number | null }, { convenioId: 7, convenio: 'Unimed', percentualDemais: 70 as number | null }];
    let prices = [
      { id: 1, convenioId: 7, cbhpmCodigo: '31401015', valorNegociado: 10000, percentualPrincipal: 100, percentualAuxiliar1: 0, percentualAuxiliar2: 0, vigenciaInicio: '2026-01-01T00:00:00', vigenciaFinal: null as string | null, ativo: true },
      { id: 2, convenioId: 7, cbhpmCodigo: '40813185', valorNegociado: 3500, percentualPrincipal: 100, percentualAuxiliar1: 0, percentualAuxiliar2: 0, vigenciaInicio: '2025-01-01T00:00:00', vigenciaFinal: '2025-12-31T00:00:00' as string | null, ativo: true },
    ];
    await page.route('**/api/convenios/', route => route.fulfill({ json: convenios.map((item) => ({ idConvenio: item.convenioId, descricaoConvenio: item.convenio, prazoRecursoGlosaDias: null })) }));
    await page.route('**/api/cbhpm/**', route => route.fulfill({ json: { items: [CRANIO, ANGIO].map((item, index) => ({ id: index + 1, ...item })), page: 1, pageSize: 20, totalItems: 2, totalPages: 1 } }));
    await page.route('**/pago-x-combinado/configuracao', route => {
      if (route.request().method() === 'PUT') { saved.push(route.request().postDataJSON()); modelo = route.request().postDataJSON().modelo; }
      return route.fulfill({ json: { modelo, percentualPadrao: 50, convenios } });
    });
    await page.route('**/pago-x-combinado/convenios/8/percentual', route => {
      saved.push(route.request().postDataJSON());
      convenios[0].percentualDemais = route.request().postDataJSON().percentualDemais;
      return route.fulfill({ json: convenios[0] });
    });
    await page.route('**/api/convenios-procedimentos-precos/**', route => {
      const method = route.request().method();
      if (method === 'GET') return route.fulfill({ json: prices });
      if (method === 'DELETE') { prices = prices.slice(1); return route.fulfill({ status: 204, body: '' }); }
      const price = { ...route.request().postDataJSON(), id: 3 };
      saved.push(route.request().postDataJSON());
      prices = [price, ...prices];
      return route.fulfill({ json: price });
    });
    await login(page, '/opcoes?aba=convenios', session);

    await expect(page.getByRole('radio', { name: 'Percentual por convênio' })).toBeChecked();
    const list = page.getByRole('list', { name: 'Convênios da clínica' });
    await page.setViewportSize({ width: 412, height: 900 });
    await expect(page.getByRole('table')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('lista-412.png'), fullPage: true });
    await list.getByRole('button', { name: /Unimed/ }).click();
    await expect(page.getByRole('button', { name: 'Todos os convênios' })).toBeFocused();
    await expect(list).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
    const table = page.getByRole('table', { name: 'Preços de Unimed' });
    expect(await table.evaluate((element) => element.scrollWidth <= element.parentElement!.clientWidth)).toBe(true); // sem rolagem lateral
    await expect(table.getByRole('row', { name: /31401015/ })).toContainText('Em vigor');
    await expect(table.getByRole('row', { name: /40813185/ })).toContainText('Encerrado');
    await check(page, testInfo, '.options-convenios', 'opcoes');

    await list.getByRole('button', { name: /Bradesco Saúde/ }).click();
    await page.getByLabel('Demais procedimentos da cirurgia').fill('62,5');
    await expect(list.getByRole('button', { name: /Bradesco Saúde/ })).toContainText('Não salvo');
    await page.getByRole('button', { name: 'Salvar regras' }).click();
    await expect(page.getByText('Regras de Bradesco Saúde salvas.')).toBeVisible();
    await expect(list.getByRole('button', { name: /Bradesco Saúde/ })).toContainText('62,5%');
    await list.getByRole('button', { name: /Unimed/ }).click();
    await page.getByRole('radio', { name: 'Somar tudo a 100%' }).check();
    await page.getByRole('button', { name: 'Salvar modelo' }).click();
    await expect(page.getByText('Modelo da clínica salvo: Somar tudo a 100%.')).toBeVisible();
    await expect(page.getByLabel('Demais procedimentos da cirurgia')).toBeDisabled();

    await page.getByRole('button', { name: 'Novo preço' }).click();
    const dialog = page.getByRole('dialog', { name: 'Novo preço' });
    await dialog.getByRole('button', { name: 'Salvar preço' }).click();
    await expect(dialog.getByText('Informe o valor negociado.')).toBeVisible();
    await check(page, testInfo, '.convenio-price-modal', 'preco');
    await dialog.getByRole('combobox', { name: 'Procedimento' }).fill('cerebral');
    await expect(dialog.getByRole('option', { name: /aneurisma cerebral/ })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('preco-sugestoes.png') });
    await dialog.getByRole('option', { name: /aneurisma cerebral/ }).click();
    await expect(dialog.getByLabel('Valor negociado')).toBeFocused();
    await dialog.getByRole('button', { name: 'Trocar procedimento' }).click();
    await dialog.getByRole('button', { name: 'Ver lista de procedimentos' }).click();
    const picker = page.getByRole('dialog', { name: 'Selecionar procedimento' });
    await expect(picker.getByRole('button', { name: 'Cadastrar manualmente' })).toHaveCount(0);
    await expect(picker.getByRole('button', { name: 'Escolher 40813185' })).toBeVisible();
    await check(page, testInfo, '.cbhpm-modal', 'procedimentos');
    await page.keyboard.press('Escape');
    await expect(picker).toHaveCount(0);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Ver lista de procedimentos' }).click();
    await picker.getByRole('button', { name: 'Escolher 40813185' }).click();
    await expect(dialog.getByRole('group', { name: 'Procedimento escolhido' })).toContainText('Angiografia medular');
    await check(page, testInfo, '.convenio-price-modal', 'preco-escolhido');
    await dialog.getByLabel('Valor negociado').fill('420000');
    await dialog.getByLabel('Vale a partir de', { exact: true }).fill('01/01/2026');
    await dialog.getByRole('button', { name: 'Salvar preço' }).click();
    await expect(page.getByText(/Preço de 40813185 salvo: R\$\s4\.200,00\./)).toBeVisible();
    expect(saved).toEqual([
      { percentualDemais: 62.5 }, { modelo: 'soma-integral' },
      expect.objectContaining({ convenioId: 7, cbhpmCodigo: '40813185', valorNegociado: 4200, percentualPrincipal: 100, vigenciaInicio: '2026-01-01T00:00:00', vigenciaFinal: null, ativo: true }),
    ]);

    await page.getByRole('button', { name: 'Excluir preço de 31401015' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir' }).click();
    await expect(page.getByText('Preço excluído.')).toBeVisible();
  });

  test('pago x combinado: a equipe não consulta nem vê valores negociados', async ({ page }) => {
    const team = { ...session, user: { ...session.user, perfilId: 6, perfilNome: 'Equipe' } };
    await setup(page, team);
    const report = await mockReport(page);
    await login(page, '/faturamento-medico', team);
    await expect(page.getByRole('row', { name: /Maria Aparecida/ })).toBeVisible();
    // A ajuda contextual é igual para todos os perfis; a tela não pode mostrar nada.
    await expect(page.locator('.billing-workspace').getByText('Pago x combinado')).toHaveCount(0);
    expect(report.queries).toEqual([]);
  });
}
