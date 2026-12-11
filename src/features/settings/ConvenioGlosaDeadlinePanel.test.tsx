import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getConvenios, updateConvenioPrazoRecursoGlosa } from '../../services';
import { mockSession } from '../../test/appTestData';
import { ConvenioGlosaDeadlinePanel } from './ConvenioGlosaDeadlinePanel';

vi.mock('../../services', () => ({ getConvenios: vi.fn(), updateConvenioPrazoRecursoGlosa: vi.fn() }));

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><ConvenioGlosaDeadlinePanel session={mockSession()} /></QueryClientProvider>);
}

// #515: Opções → Convênios define os dias para recurso de glosa de cada convênio.
describe('prazo de recurso de glosa por convênio', () => {
  beforeEach(() => {
    vi.mocked(getConvenios).mockReset().mockResolvedValue([
      { idConvenio: 2, descricaoConvenio: 'Unimed', prazoRecursoGlosaDias: 30 },
      { idConvenio: 1, descricaoConvenio: 'Amil', prazoRecursoGlosaDias: null },
    ]);
    vi.mocked(updateConvenioPrazoRecursoGlosa).mockReset()
      .mockResolvedValue({ idConvenio: 1, descricaoConvenio: 'Amil', prazoRecursoGlosaDias: 45 });
  });

  it('mostra os dias atuais e salva o novo prazo', async () => {
    const user = userEvent.setup();
    renderPanel();
    const amil = await screen.findByLabelText('Amil');
    expect(screen.getByLabelText('Unimed')).toHaveValue(30);
    const salvar = screen.getByRole('button', { name: 'Salvar prazo de Amil' });
    expect(salvar).toBeDisabled();

    await user.type(amil, '45');
    await user.click(salvar);

    expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledWith(mockSession().token, 1, 45);
    expect(await screen.findByText('Prazo de 45 dias salvo para Amil.')).toBeInTheDocument();
    expect(amil).toHaveValue(45);
  });

  it('não deixa salvar fora de 1 a 365 e apagar remove o prazo', async () => {
    const user = userEvent.setup();
    vi.mocked(updateConvenioPrazoRecursoGlosa).mockResolvedValue({ idConvenio: 2, descricaoConvenio: 'Unimed', prazoRecursoGlosaDias: null });
    renderPanel();
    const unimed = await screen.findByLabelText('Unimed');
    const salvar = screen.getByRole('button', { name: 'Salvar prazo de Unimed' });

    await user.clear(unimed);
    await user.type(unimed, '400');
    expect(salvar).toBeDisabled();

    await user.clear(unimed);
    await user.click(salvar);
    expect(updateConvenioPrazoRecursoGlosa).toHaveBeenCalledWith(mockSession().token, 2, null);
    expect(await screen.findByText('Prazo removido de Unimed.')).toBeInTheDocument();
  });
});
