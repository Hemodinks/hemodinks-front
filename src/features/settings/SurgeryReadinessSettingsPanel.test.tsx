import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPendenciasCirurgiaConfiguracao, updatePendenciasCirurgiaConfiguracao } from '../../services';
import { mockSession } from '../../test/appTestData';
import { SurgeryReadinessSettingsPanel } from './SurgeryReadinessSettingsPanel';

vi.mock('../../services', () => ({ getPendenciasCirurgiaConfiguracao: vi.fn(), updatePendenciasCirurgiaConfiguracao: vi.fn() }));

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><SurgeryReadinessSettingsPanel session={mockSession()} /></QueryClientProvider>);
}

// #519: regras da clínica para as pendências antes da cirurgia.
describe('regras de pendências antes da cirurgia', () => {
  beforeEach(() => {
    vi.mocked(getPendenciasCirurgiaConfiguracao).mockReset().mockResolvedValue({ dias: 7, exigirOpme: false, exigirDocumento: false });
    vi.mocked(updatePendenciasCirurgiaConfiguracao).mockReset().mockResolvedValue({ dias: 10, exigirOpme: true, exigirDocumento: false });
  });

  it('mostra as regras atuais e salva as alteradas', async () => {
    const user = userEvent.setup();
    renderPanel();
    const dias = await screen.findByLabelText('Avisar com quantos dias de antecedência');
    await waitFor(() => expect(dias).toBeEnabled());
    expect(dias).toHaveValue(7);
    const salvar = screen.getByRole('button', { name: 'Salvar regras' });
    expect(salvar).toBeDisabled();

    await user.clear(dias);
    await user.type(dias, '10');
    await user.click(screen.getByRole('switch', { name: 'Exigir fornecedor de OPME' }));
    await user.click(salvar);

    expect(updatePendenciasCirurgiaConfiguracao).toHaveBeenCalledWith(mockSession().token, { dias: 10, exigirOpme: true, exigirDocumento: false });
    expect(await screen.findByText('Regras de pendências antes da cirurgia salvas para a clínica.')).toBeInTheDocument();
  });

  it('não salva fora de 1 a 30 dias', async () => {
    const user = userEvent.setup();
    renderPanel();
    const dias = await screen.findByLabelText('Avisar com quantos dias de antecedência');
    await waitFor(() => expect(dias).toBeEnabled());
    await user.clear(dias);
    await user.type(dias, '31');
    expect(screen.getByRole('button', { name: 'Salvar regras' })).toBeDisabled();
    expect(dias).toHaveAttribute('aria-invalid', 'true');
  });
});
