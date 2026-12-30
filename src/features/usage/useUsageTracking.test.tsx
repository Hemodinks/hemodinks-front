import { StrictMode } from 'react';
import { render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('../../services', () => ({ sendUsageEvents: vi.fn(async () => undefined) }));

import { sendUsageEvents } from '../../services';
import type { AuthSession } from '../../types/auth';
import { flushUsage, stopUsageTracking } from './usageTracker';
import { useUsageTracking } from './useUsageTracking';

const session = { token: 'token', user: { id: 1, nome: 'Admin', email: 'a@x.test', perfilId: 1, clinicaSlug: 'padrao' } } as AuthSession;
const patient = { ...session, user: { ...session.user, perfilId: 3 } } as AuthSession;

function Probe({ value, view }: { value: AuthSession; view: 'dashboard' | 'patients' | 'agenda' }) {
  useUsageTracking(value, view, 'list');
  return null;
}

afterEach(() => { stopUsageTracking(); vi.mocked(sendUsageEvents).mockClear(); });

// Regressão: no StrictMode o efeito monta, desmonta e monta de novo; a contagem não pode morrer depois da 1ª tela.
it('counts every screen change, also under StrictMode remounts', async () => {
  const { rerender } = render(<StrictMode><Probe value={session} view="dashboard" /></StrictMode>);
  rerender(<StrictMode><Probe value={session} view="patients" /></StrictMode>);
  rerender(<StrictMode><Probe value={session} view="agenda" /></StrictMode>);
  await flushUsage();
  const sent = vi.mocked(sendUsageEvents).mock.calls.flatMap(([eventos]) => eventos.map((item) => item.chave));
  expect(sent).toEqual(expect.arrayContaining(['tela:painel-inicial', 'tela:pacientes', 'tela:agenda']));
});

it('does not count for patients', async () => {
  render(<Probe value={patient} view="patients" />);
  await flushUsage();
  expect(sendUsageEvents).not.toHaveBeenCalled();
});
