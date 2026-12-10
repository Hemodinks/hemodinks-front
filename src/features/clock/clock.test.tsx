import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getBrazilPublicHolidays, registrarAlteracaoConfiguracao } from '../../services';
import { mockSession } from '../../test/appTestData';
import { ClockPreferenceProvider } from './ClockPreferenceProvider';
import { ClockSettingsCard } from './ClockSettingsCard';
import { DashboardDayContext } from '../dashboard/DashboardDayContext';
import { SettingsSaveProvider } from '../settings/SettingsSaveFeedback';
import { formatClock } from './clockTime';

const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../../services', () => ({ getBrazilPublicHolidays: vi.fn(async () => []), registrarAlteracaoConfiguracao: vi.fn(async () => undefined) }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

const STORAGE_KEY = 'hemodinks.clock.preference';
// 15:30 UTC = 12:30 em Brasília, 11:30 em Manaus.
const instant = new Date(Date.UTC(2026, 11, 9, 15, 30));

function mount(session = mockSession()) {
  return render(<ClockPreferenceProvider session={session}><SettingsSaveProvider token="t"><DashboardDayContext /><ClockSettingsCard /></SettingsSaveProvider></ClockPreferenceProvider>);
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

describe('horário do Painel inicial', () => {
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

  it('fora do provider mostra só a data, no horário de Brasília', () => {
    render(<DashboardDayContext now={instant} />);
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByText('Quarta-feira, 9 de dezembro')).toBeInTheDocument();
  });

  it('registra na auditoria as três preferências com valores da lista fechada', async () => {
    mount();
    fireEvent.change(screen.getByLabelText('Fuso horário'), { target: { value: 'America/Manaus' } });
    fireEvent.click(screen.getByLabelText('Horário de verão (+1 hora)'));
    fireEvent.click(screen.getByLabelText('Exibir horário atual'));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    const sent = vi.mocked(registrarAlteracaoConfiguracao).mock.calls.map(call => call[1]);
    expect(sent).toEqual(expect.arrayContaining([
      expect.objectContaining({ chave: 'fuso-horario', para: 'America/Manaus' }),
      { chave: 'horario-verao', de: 'desligado', para: 'ligado' },
      { chave: 'horario', de: 'exibir', para: 'ocultar' },
    ]));
  });

  it('mostra o feriado de hoje no fuso escolhido', async () => {
    vi.mocked(getBrazilPublicHolidays).mockResolvedValueOnce([
      { date: '2026-12-25', localName: 'Natal', name: 'Christmas Day', global: true, types: ['Public'] },
    ]);
    render(<DashboardDayContext now={new Date(Date.UTC(2026, 11, 25, 15, 0))} />);
    expect(await screen.findByText('Feriado: Natal')).toBeInTheDocument();
    expect(getBrazilPublicHolidays).toHaveBeenCalledWith(2026);
  });

  it('não mostra feriado quando a consulta falha', async () => {
    vi.mocked(getBrazilPublicHolidays).mockRejectedValueOnce(new Error('offline'));
    render(<DashboardDayContext now={new Date(Date.UTC(2026, 11, 25, 15, 0))} />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(screen.queryByText(/Feriado:/)).not.toBeInTheDocument();
  });

  it('usa a data do fuso escolhido perto da meia-noite', () => {
    // 02:30 UTC de 10/12 ainda é 9/12 em Brasília (23:30).
    render(<DashboardDayContext now={new Date(Date.UTC(2026, 11, 10, 2, 30))} />);
    expect(screen.getByText('Quarta-feira, 9 de dezembro')).toBeInTheDocument();
  });
});
