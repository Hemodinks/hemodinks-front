import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SAVED_MS, SAVING_MS, SettingsSaveProvider, useSettingsSave } from './SettingsSaveFeedback';

const privacy = vi.hoisted(() => ({ preferences: true }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: privacy.preferences } }) }));

function Trigger() {
  const notify = useSettingsSave();
  return <button type="button" onClick={() => notify('preferência de tema')}>Mudar</button>;
}

beforeEach(() => { vi.useFakeTimers(); privacy.preferences = true; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('aviso de salvamento em Configurações', () => {
  it('mostra "Salvando…", depois "salva neste navegador" e some', () => {
    render(<SettingsSaveProvider><Trigger /></SettingsSaveProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Salvando preferência de tema…');
    act(() => { vi.advanceTimersByTime(SAVING_MS); });
    expect(screen.getByRole('status')).toHaveTextContent('Preferência de tema salva neste navegador.');
    act(() => { vi.advanceTimersByTime(SAVED_MS); });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('sem consentimento de preferências, avisa que vale só nesta sessão', () => {
    privacy.preferences = false;
    render(<SettingsSaveProvider><Trigger /></SettingsSaveProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    act(() => { vi.advanceTimersByTime(SAVING_MS); });
    expect(screen.getByRole('status')).toHaveTextContent(/aplicada só nesta sessão/);
  });

  it('fora da tela de Configurações, o aviso não quebra nada', () => {
    render(<Trigger />);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
