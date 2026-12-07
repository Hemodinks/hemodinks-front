import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AgendaEvent } from '../../types';
import { AgendaEventCard } from './AgendaEventCard';
import { clearPendingAgendaPatient, peekPendingAgendaPatient, setPendingAgendaPatient } from './agendaPatientHandoff';

const event = (extra: Partial<AgendaEvent> = {}): AgendaEvent => ({ id: 1, userId: 1, userName: 'Ana', title: 'Cirurgia', start: '2026-12-08T12:00:00Z',
  end: '2026-12-08T13:00:00Z', notifyMedicalProfile: false, notifyUser: false, isCompleted: false, createdAt: '2026-12-01T00:00:00Z', ...extra });
const actions = { isAdmin: false, currentUserId: 1, onComplete: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() };

describe('vínculo agenda × paciente (#461)', () => {
  it('mostra "Abrir ficha do paciente" só com vínculo e permissão', async () => {
    const onOpenPatient = vi.fn();
    const { rerender } = render(<AgendaEventCard agendaEvent={event({ pacienteId: 42 })} {...actions} onOpenPatient={onOpenPatient} />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir ficha do paciente' }));
    expect(onOpenPatient).toHaveBeenCalledWith(42);

    rerender(<AgendaEventCard agendaEvent={event({ pacienteId: 42 })} {...actions} />);
    expect(screen.queryByRole('button', { name: 'Abrir ficha do paciente' })).not.toBeInTheDocument();
    rerender(<AgendaEventCard agendaEvent={event()} {...actions} onOpenPatient={onOpenPatient} />);
    expect(screen.queryByRole('button', { name: 'Abrir ficha do paciente' })).not.toBeInTheDocument();
  });

  it('passa o paciente em memória e limpa depois de usado', () => {
    setPendingAgendaPatient({ id: 7, nome: 'Maria', procedimento: 'Cateterismo' });
    expect(peekPendingAgendaPatient()).toEqual({ id: 7, nome: 'Maria', procedimento: 'Cateterismo' });
    clearPendingAgendaPatient();
    expect(peekPendingAgendaPatient()).toBeNull();
  });
});
