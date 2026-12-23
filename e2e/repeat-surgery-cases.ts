import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

type Session = { token: string; user: { perfilId: number } };
type ApiState = { createdPacientePayload: Record<string, unknown> | null };

// #460: "Repetir cirurgia" na lista e na ficha abre um cadastro novo só com os dados da cirurgia.
export function registerRepeatSurgeryCases<TSession extends Session>({ setup, login, session, paciente }: {
  setup: (page: Page, session?: TSession) => Promise<ApiState>;
  login: (page: Page, route?: string, session?: TSession) => Promise<void>;
  session: TSession;
  paciente: { id: number; nomePaciente: string; cpf: string };
}) {
  const noOverflow = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const repeatFromList = async (page: Page) => {
    await page.getByRole('button', { name: `Mais ações de ${paciente.nomePaciente}` }).click();
    await page.getByRole('button', { name: `Repetir cirurgia de ${paciente.nomePaciente}` }).click();
  };

  for (const width of [320, 390, 820, 1440]) {
    test(`repetir cirurgia: ficha e lista em ${width}px`, async ({ page }, info) => {
      test.slow();
      await setup(page, session);
      await login(page, `/pacientes/${paciente.id}`, session);
      await page.setViewportSize({ width, height: 900 });
      const repeat = page.getByRole('button', { name: 'Repetir cirurgia', exact: true });
      await expect(repeat).toBeVisible();
      await noOverflow(page);
      await page.screenshot({ path: info.outputPath(`ficha-${width}.png`) });
      await repeat.click();

      await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
      await expect(page).toHaveURL(/\/pacientes\/novo$/);
      await expect(page.getByText(/copiados da cirurgia anterior/)).toBeVisible();
      await expect(page.getByLabel('Paciente', { exact: true })).toHaveValue('');
      await expect(page.getByLabel('Data da Solicitação', { exact: true })).toHaveValue('');
      await expect(page.getByRole('combobox', { name: 'Hospital', exact: true })).toHaveValue(/Santa Clara/);
      await expect(page.getByRole('combobox', { name: 'Cirurgião', exact: true })).not.toHaveValue('');
      await expect(page.locator('.patient-form-panel')).not.toContainText(paciente.nomePaciente);
      await noOverflow(page);
      expect((await new AxeBuilder({ page }).include('.patient-form-panel').withTags(['wcag2a', 'wcag2aa']).analyze()).violations).toEqual([]);
      await page.screenshot({ path: info.outputPath(`novo-${width}.png`) });

      // O cadastro preparado virou rascunho: repetir de novo pela lista pede confirmação.
      await page.goto('/pacientes');
      await repeatFromList(page);
      const dialog = page.getByRole('dialog', { name: 'Repetir cirurgia?' });
      await expect(dialog.getByRole('note')).toContainText('rascunho');
      await noOverflow(page);
      // Superfície opaca e botões: lado a lado a partir de tablet; no celular, empilhados com a ação principal em cima.
      const layout = await dialog.evaluate((el) => {
        const [cancel, confirm] = ['Cancelar', 'Repetir cirurgia'].map((name) =>
          [...el.querySelectorAll('button')].find((button) => button.textContent?.trim() === name)!.getBoundingClientRect());
        return { bg: getComputedStyle(el).backgroundColor, sameRow: Math.abs(cancel.top - confirm.top) < 2, confirmOnTop: confirm.top < cancel.top };
      });
      expect(layout.bg).not.toMatch(/rgba\(.*,\s*0?\.\d+\)$/);
      if (width >= 820) expect(layout.sameRow).toBe(true);
      else expect(layout.confirmOnTop).toBe(true);
      await page.screenshot({ path: info.outputPath(`confirmacao-${width}.png`) });
      await dialog.getByRole('button', { name: 'Cancelar' }).click();
      await expect(page).toHaveURL(/\/pacientes$/);
      await repeatFromList(page);
      await dialog.getByRole('button', { name: 'Repetir cirurgia', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
    });
  }

  test('repetir cirurgia: avisa o que não está disponível e só grava ao salvar', async ({ page }) => {
    const state = await setup(page, session);
    await page.route('**/api/convenios/', route => route.fulfill({ json: [] }));
    await login(page, '/pacientes', session);
    await repeatFromList(page);

    await expect(page.getByText(/Não copiado, por não estar mais disponível: convênio Particular/)).toBeVisible();
    expect(state.createdPacientePayload).toBeNull();
    await page.getByLabel('Paciente', { exact: true }).fill('Paciente Novo');
    await page.getByRole('button', { name: 'Cadastrar paciente', exact: true }).click();
    await expect(page.getByText('Paciente cadastrado com sucesso.', { exact: true })).toBeVisible();
    expect(state.createdPacientePayload).toMatchObject({ nomePaciente: 'Paciente Novo', hospitalId: 1, medicoUserId: 1 });
    expect(JSON.stringify(state.createdPacientePayload)).not.toContain(paciente.cpf);
    expect(JSON.stringify(state.createdPacientePayload)).not.toContain('AUT-1');

    await page.getByRole('button', { name: 'Novo paciente', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Novo paciente' })).toBeVisible();
    await expect(page.getByText(/copiados da cirurgia anterior/)).toHaveCount(0);
  });
}
