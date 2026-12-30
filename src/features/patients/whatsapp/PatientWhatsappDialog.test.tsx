import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getMensagensWhatsapp, registrarWhatsappPaciente } from '../../../services';
import { PatientWhatsappDialog, type WhatsappPaciente } from './PatientWhatsappDialog';

vi.mock('../../../services', () => ({ getMensagensWhatsapp: vi.fn(), registrarWhatsappPaciente: vi.fn() }));

const paciente: WhatsappPaciente & { diagnostico: string; cpf: string } = {
  id: 42, nomePaciente: 'MARIA Aparecida da Silva', telefone: '+55 (34) 99999-0000', hospital: 'Santa Genoveva', diagnostico: 'Estenose', cpf: '52998224725',
};
const renderDialog = (props: Partial<Parameters<typeof PatientWhatsappDialog>[0]> = {}) => {
  const onClose = vi.fn();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PatientWhatsappDialog token="t" paciente={paciente} onClose={onClose} {...props} />
  </QueryClientProvider>);
  return { onClose };
};
const linkText = (link: HTMLElement) => new URL(link.getAttribute('href')!).searchParams.get('text');

describe('PatientWhatsappDialog (#417)', () => {
  beforeEach(() => {
    vi.mocked(getMensagensWhatsapp).mockReset().mockResolvedValue({
      preOperatorio: 'Olá, {primeiroNome}! Cirurgia em {data} às {hora}, no {hospital}.',
      posOperatorio: 'Olá, {primeiroNome}! Como está a recuperação?',
      lembreteConsulta: 'Consulta {data}',
    });
    vi.mocked(registrarWhatsappPaciente).mockReset().mockResolvedValue(undefined);
  });

  it('monta o link wa.me só com primeiro nome, data, hora e hospital e registra na trilha', async () => {
    const user = userEvent.setup();
    renderDialog({ inicial: { data: '2026-12-08', hora: '14:30' } });

    const link = await screen.findByRole('link', { name: 'Abrir no WhatsApp' });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5534999990000\?text=/);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(linkText(link)).toBe('Olá, Maria! Cirurgia em 08/12/2026 às 14:30, no Santa Genoveva.');
    for (const sensitive of ['Aparecida', 'Silva', 'Estenose', '52998224725']) expect(link.getAttribute('href')).not.toContain(encodeURIComponent(sensitive));

    await user.selectOptions(screen.getByLabelText('Modelo'), 'posOperatorio');
    expect(linkText(screen.getByRole('link', { name: 'Abrir no WhatsApp' }))).toBe('Olá, Maria! Como está a recuperação?');

    await user.clear(screen.getByLabelText('Mensagem'));
    await user.type(screen.getByLabelText('Mensagem'), 'Texto conferido');
    const edited = screen.getByRole('link', { name: 'Abrir no WhatsApp' });
    expect(linkText(edited)).toBe('Texto conferido');
    edited.addEventListener('click', event => event.preventDefault());
    await user.click(edited);
    expect(registrarWhatsappPaciente).toHaveBeenCalledWith('t', 42);
  });

  it('telefone inválido desabilita o envio e explica', async () => {
    renderDialog({ paciente: { ...paciente, telefone: '' } });
    expect(await screen.findByText(/telefone do paciente ausente ou inválido/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Abrir no WhatsApp' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir no WhatsApp' })).toBeDisabled();
  });

  it('fecha pelo cancelar', async () => {
    const { onClose } = renderDialog();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });
});
