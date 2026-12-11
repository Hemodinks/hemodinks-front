import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMensagensWhatsapp, updateMensagensWhatsapp } from '../../services';
import type { AuthSession } from '../../types';
import { WhatsappMessagesSettingsPanel } from './WhatsappMessagesSettingsPanel';

vi.mock('../../services', () => ({ getMensagensWhatsapp: vi.fn(), updateMensagensWhatsapp: vi.fn() }));

const saved = { preOperatorio: 'Pré {primeiroNome}', posOperatorio: 'Pós {primeiroNome}', lembreteConsulta: 'Lembrete {data}' };
const session = { token: 't' } as AuthSession;

describe('WhatsappMessagesSettingsPanel (#417)', () => {
  beforeEach(() => {
    vi.mocked(getMensagensWhatsapp).mockReset().mockResolvedValue(saved);
    vi.mocked(updateMensagensWhatsapp).mockReset().mockImplementation(async (_token, value) => value);
  });

  it('edita e salva os três modelos juntos; variável insegura bloqueia', async () => {
    const user = userEvent.setup();
    render(<QueryClientProvider client={new QueryClient()}><WhatsappMessagesSettingsPanel session={session} /></QueryClientProvider>);

    const pre = await screen.findByLabelText('Pré-operatório');
    expect(pre).toHaveValue('Pré {primeiroNome}');
    const save = screen.getByRole('button', { name: 'Salvar mensagens' });
    expect(save).toBeDisabled();

    await user.clear(pre);
    await user.type(pre, 'Diagnóstico {{diagnostico}');
    expect(pre).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Pré-operatório: use apenas/)).toBeInTheDocument();
    expect(save).toBeDisabled();

    await user.clear(pre);
    await user.type(pre, 'Oi {{primeiroNome}, até {{data}');
    await user.click(save);
    expect(updateMensagensWhatsapp).toHaveBeenCalledWith('t', { ...saved, preOperatorio: 'Oi {primeiroNome}, até {data}' });
    expect(await screen.findByText('Mensagens do WhatsApp salvas para a clínica.')).toBeInTheDocument();
  });
});
