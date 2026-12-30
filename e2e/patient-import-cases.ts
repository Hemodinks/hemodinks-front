import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };

const resposta = (confirmada: boolean) => ({
  confirmada, importados: confirmada ? 2 : 0,
  resumo: { linhas: 5, validas: 2, duplicadas: 2, invalidas: 1 },
  itens: [
    { linha: 2, nome: 'Ana Souza', situacao: confirmada ? 'importado' : 'valido', mensagem: null },
    { linha: 3, nome: 'Maria Aparecida dos Santos de Oliveira Cavalcanti', situacao: confirmada ? 'importado' : 'valido', mensagem: 'Valor inválido no arquivo, fica em branco: data de nascimento, telefone, e-mail.' },
    { linha: 4, nome: 'Bruno Lima', situacao: 'possivel-duplicado', mensagem: 'Já existe paciente com este nome. Se for outra pessoa, informe o CPF ou a data de nascimento nos dois cadastros.' },
    { linha: 5, nome: 'Ana Souza', situacao: 'repetido-no-arquivo', mensagem: 'Repetido no arquivo.' },
    { linha: 6, nome: 'Davi Rocha', situacao: 'invalido', mensagem: 'Convênio "Plano Inexistente" não está cadastrado na clínica.' },
  ],
});

// #544: importar pacientes por planilha (prévia, confirmação, permissão, notificação e layout em cinco larguras).
export function registerPatientImportCases<TSession extends Session>({ setup, login, session, doctorSession }: {
  setup: (page: Page, session?: TSession) => Promise<unknown>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  doctorSession: TSession;
}) {
  test('importação de pacientes: prévia com motivos e gravação só após confirmar', async ({ page }, testInfo) => {
    test.slow(); // auditoria axe em cinco larguras
    await setup(page, session);
    const calls: string[] = [];
    await page.route('**/api/pacientes/importacao/*', (route) => {
      const confirmada = route.request().url().endsWith('/confirmar');
      calls.push(confirmada ? 'confirmar' : 'previa');
      return route.fulfill({ json: resposta(confirmada) });
    });
    await page.route('**/api/dashboard/notifications**', (route) => route.fulfill({ json: [{
      id: 1, tipo: 'ImportacaoPacientes', titulo: 'Pacientes não importados', pacienteId: 0, nomePaciente: '', data: new Date().toISOString(),
      mensagem: '3 linhas não foram importadas. Nome igual ao de paciente já cadastrado: linha 4. Repetido no arquivo: linha 5. Convênio não cadastrado: linha 6.',
    }] }));
    await login(page, '/pacientes', session);
    const trigger = page.getByRole('button', { name: 'Importar planilha' });
    const dialog = page.getByRole('dialog', { name: 'Importar pacientes' });
    const widths = [1440, 820, 412, 360, 320];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect(trigger).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`lista-${width}.png`) });
    }
    await trigger.click();
    await dialog.screenshot({ path: testInfo.outputPath('regras-320.png') });
    await dialog.getByLabel('Planilha de pacientes').setInputFiles({
      name: 'pacientes.csv', mimeType: 'text/csv', buffer: Buffer.from('nome\nAna Souza\n'),
    });
    await expect(dialog.getByRole('row', { name: /Davi Rocha/ })).toContainText('Plano Inexistente');
    expect(calls).toEqual(['previa']);

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => dialog.evaluate((element) => element.scrollWidth <= element.clientWidth + 1
        && [...element.querySelectorAll('.patient-import-body, .patient-import-table-wrap')].every((box) => box.scrollWidth <= box.clientWidth + 1))).toBe(true);
      // Os botões flutuantes do celular não podem cobrir a confirmação.
      await dialog.getByRole('button', { name: 'Importar 2 pacientes' }).click({ trial: true, position: { x: width < 640 ? width - 50 : 20, y: 20 } });
      await page.screenshot({ path: testInfo.outputPath(`previa-${width}.png`) });
      const audit = await new AxeBuilder({ page }).include('.patient-import-modal').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(audit.violations, `${width}px`).toEqual([]);
    }

    // Depois de importar, a lista busca a página 1 pela ordem de cadastro.
    const lista = page.waitForRequest((request) => /\/api\/pacientes\/?\?/.test(request.url()) && request.url().includes('sortBy=cadastro'));
    await dialog.getByRole('button', { name: 'Importar 2 pacientes' }).click();
    const query = new URL((await lista).url()).searchParams;
    expect([query.get('sortDirection'), query.get('page')]).toEqual(['desc', '1']);
    await expect(dialog).toContainText('2 pacientes importados com sucesso. 3 linhas ficaram de fora');
    expect(calls).toEqual(['previa', 'confirmar']);
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /notificações/i }).first().click();
    await expect(page.getByRole('dialog', { name: 'Notificações' })).toContainText('Convênio não cadastrado: linha 6.');
    await page.screenshot({ path: testInfo.outputPath('notificacao-1440.png') });
  });

  test('importação de pacientes não aparece para o médico', async ({ page }) => {
    await setup(page, doctorSession);
    await login(page, '/pacientes', doctorSession);
    await expect(page.getByRole('button', { name: 'Novo paciente' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Importar planilha' })).toHaveCount(0);
  });
}
