import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import { ClockPreferenceProvider } from './ClockPreferenceProvider';
import { ClockSettingsCard } from './ClockSettingsCard';
import { TopbarClock } from './TopbarClock';
import { formatClock } from './clockTime';

const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

const STORAGE_KEY = 'hemodinks.clock.preference';
// 15:30 UTC = 12:30 em Brasília, 11:30 em Manaus.
const instant = new Date(Date.UTC(2026, 11, 9, 15, 30));

function mount(session = mockSession()) {
  return render(<ClockPreferenceProvider session={session}><TopbarClock /><ClockSettingsCard /></ClockPreferenceProvider>);
}

beforeEach(() => {
  privacy.preferences = true;
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(instant);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('formatClock', () => {
  it('formata no fuso escolhido e soma 1 hora com horário de verão', () => {
    expect(formatClock(instant, 'America/Sao_Paulo', false)).toBe('12:30');
    expect(formatClock(instant, 'America/Manaus', false)).toBe('11:30');
    expect(formatClock(instant, 'America/Noronha', false)).toBe('13:30');
    expect(formatClock(instant, 'America/Rio_Branco', false)).toBe('10:30');
    expect(formatClock(instant, 'America/Sao_Paulo', true)).toBe('13:30');
  });
});

describe('relógio do cabeçalho', () => {
  it('exibe o horário por padrão, troca de fuso, aplica horário de verão e pode ser ocultado', () => {
    mount();
    const zone = screen.getByLabelText('Fuso horário') as HTMLSelectElement;
    fireEvent.change(zone, { target: { value: 'America/Sao_Paulo' } });
    expect(screen.getByRole('timer')).toHaveTextContent('12:30');

    fireEvent.change(zone, { target: { value: 'America/Manaus' } });
    expect(screen.getByRole('timer')).toHaveTextContent('11:30');

    fireEvent.click(screen.getByLabelText('Horário de verão (+1 hora)'));
    expect(screen.getByRole('timer')).toHaveTextContent('12:30');
    expect(screen.getByRole('timer')).toHaveAccessibleName(/horário de verão/);

    fireEvent.click(screen.getByLabelText('Exibir horário atual'));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('avança o minuto com a tela aberta', () => {
    mount();
    fireEvent.change(screen.getByLabelText('Fuso horário'), { target: { value: 'America/Sao_Paulo' } });
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(screen.getByRole('timer')).toHaveTextContent('12:31');
  });

  it('guarda a escolha por usuário com consentimento e não guarda sem ele', () => {
    const first = mount();
    fireEvent.change(screen.getByLabelText('Fuso horário'), { target: { value: 'America/Rio_Branco' } });
    first.unmount();
    expect(localStorage.getItem(STORAGE_KEY)).toContain('America/Rio_Branco');

    mount();
    expect(screen.getByRole('timer')).toHaveTextContent('10:30');
    cleanup();

    mount(mockSession({ id: 999 }));
    expect((screen.getByLabelText('Fuso horário') as HTMLSelectElement).value).not.toBe('America/Rio_Branco');
    cleanup();

    privacy.preferences = false;
    mount();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('ignora preferência salva inválida', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, scopes: { '1:99': { visible: true, timeZone: 'Europe/Lisbon', daylightSaving: false } } }));
    mount();
    expect((screen.getByLabelText('Fuso horário') as HTMLSelectElement).value).not.toBe('Europe/Lisbon');
  });

  it('fica oculto fora do provider', () => {
    render(<TopbarClock />);
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });
});
