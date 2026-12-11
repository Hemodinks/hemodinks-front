import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgendaEvent } from '../../types';
import { AgendaEventCard } from './AgendaEventCard';
import * as download from '../../shared/utils/downloadFile';

const event = (extra: Partial<AgendaEvent> = {}): AgendaEvent => ({ id: 5, userId: 2, userName: 'Ana', title: 'Cirurgia de Maria da Silva',
  start: '2026-12-08T12:00:00Z', end: '2026-12-08T13:00:00Z', notifyMedicalProfile: false, notifyUser: false, isCompleted: false,
  createdAt: '2026-12-01T00:00:00Z', pacienteId: 42, ...extra });
const actions = { isAdmin: false, currentUserId: 1, onComplete: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };

afterEach(() => vi.restoreAllMocks());

describe('"Adicionar à minha agenda" no evento (#416)', () => {
  it('aparece só em cirurgia vinculada e não concluída', () => {
    const { rerender } = render(<AgendaEventCard agendaEvent={event()} {...actions} />);
    expect(screen.getByText('Adicionar à minha agenda')).toBeInTheDocument();
    rerender(<AgendaEventCard agendaEvent={event({ pacienteId: null })} {...actions} />);
    expect(screen.queryByText('Adicionar à minha agenda')).not.toBeInTheDocument();
    rerender(<AgendaEventCard agendaEvent={event({ isCompleted: true })} {...actions} />);
    expect(screen.queryByText('Adicionar à minha agenda')).not.toBeInTheDocument();
  });

  it('lê iniciais e hospital da ficha ao abrir e baixa o .ics só com o mínimo', async () => {
    const loadSurgeryContext = vi.fn().mockResolvedValue({ nomePaciente: 'Maria da Silva', hospital: 'UMC' });
    const spy = vi.spyOn(download, 'downloadBlob').mockImplementation(() => undefined);
    render(<AgendaEventCard agendaEvent={event()} {...actions} loadSurgeryContext={loadSurgeryContext} />);

    await userEvent.click(screen.getByText('Adicionar à minha agenda'));
    const google = await screen.findByRole('link', { name: 'Abrir no Google Agenda' });
    expect(loadSurgeryContext).toHaveBeenCalledWith(42);
    expect(google).toHaveAttribute('target', '_blank');
    expect(google).toHaveAttribute('rel', 'noopener noreferrer');
    expect(new URL(google.getAttribute('href')!).searchParams.get('text')).toBe('Cirurgia — MS');

    await userEvent.click(screen.getByRole('button', { name: 'Baixar arquivo .ics' }));
    expect(spy).toHaveBeenCalledWith(expect.any(Blob), 'cirurgia-2026-12-08.ics');
    const ics = await (spy.mock.calls[0][0] as Blob).text();
    expect(ics).toContain('SUMMARY:Cirurgia — MS');
    expect(ics).toContain('LOCATION:UMC');
    expect(ics).not.toContain('Maria');
  });

  it('#417: "WhatsApp do paciente" só com vínculo, evento aberto e permissão', async () => {
    const onWhatsapp = vi.fn();
    const { rerender } = render(<AgendaEventCard agendaEvent={event()} {...actions} onWhatsapp={onWhatsapp} />);
    await userEvent.click(screen.getByRole('button', { name: 'WhatsApp do paciente' }));
    expect(onWhatsapp).toHaveBeenCalledWith(expect.objectContaining({ id: 5, pacienteId: 42 }));
    rerender(<AgendaEventCard agendaEvent={event()} {...actions} />);
    expect(screen.queryByRole('button', { name: 'WhatsApp do paciente' })).not.toBeInTheDocument();
    rerender(<AgendaEventCard agendaEvent={event({ pacienteId: null })} {...actions} onWhatsapp={onWhatsapp} />);
    expect(screen.queryByRole('button', { name: 'WhatsApp do paciente' })).not.toBeInTheDocument();
    rerender(<AgendaEventCard agendaEvent={event({ isCompleted: true })} {...actions} onWhatsapp={onWhatsapp} />);
    expect(screen.queryByRole('button', { name: 'WhatsApp do paciente' })).not.toBeInTheDocument();
  });

  it('sem acesso a Pacientes ou com falha na leitura, sai só "Cirurgia"', async () => {
    const { unmount } = render(<AgendaEventCard agendaEvent={event()} {...actions} />);
    await userEvent.click(screen.getByText('Adicionar à minha agenda'));
    expect(new URL((await screen.findByRole('link', { name: 'Abrir no Google Agenda' })).getAttribute('href')!).searchParams.get('text')).toBe('Cirurgia');
    unmount();

    const failing = vi.fn().mockRejectedValue(new Error('403'));
    render(<AgendaEventCard agendaEvent={event()} {...actions} loadSurgeryContext={failing} />);
    await userEvent.click(screen.getByText('Adicionar à minha agenda'));
    const link = await screen.findByRole('link', { name: 'Abrir no Google Agenda' });
    expect(new URL(link.getAttribute('href')!).searchParams.has('location')).toBe(false);
    expect(new URL(link.getAttribute('href')!).searchParams.get('text')).toBe('Cirurgia');
  });
});
