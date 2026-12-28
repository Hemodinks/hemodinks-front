import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services';
import { OptionsPage } from './OptionsPage';

vi.mock('./SystemSettingsPage', () => ({ SystemSettingsPage: () => <p>Configurações da conta</p> }));
vi.mock('./SendLogPanel', () => ({ SendLogPanel: ({ summary }: { summary?: { falhas: number } | null }) => <p>Painel de envios {summary?.falhas}</p> }));
vi.mock('../usage/usageTracker', () => ({ trackScreen: vi.fn() }));

const summary = { dias: 7, enviados: 4, enfileirados: 0, falhas: 3, cancelados: 0, falhasUltimas24h: 2 };
const renderPage = (perfilId: number, search = '') => render(<MemoryRouter initialEntries={[`/opcoes${search}`]}>
  <OptionsPage session={{ ...mockSession(), user: { ...mockSession().user, perfilId } }} theme="light" onThemeChange={vi.fn()} onPasswordChanged={vi.fn()} />
</MemoryRouter>);

beforeEach(() => { vi.restoreAllMocks(); vi.spyOn(services, 'getResumoRegistrosEnvio').mockResolvedValue(summary); });
afterEach(() => cleanup());

describe('menu Opções', () => {
  it('agrupa as abas, usa nomes curtos e mostra o selo de falhas das últimas 24 h', async () => {
    renderPage(1, '?aba=envios');

    const nav = screen.getByRole('navigation', { name: 'Seções de opções' });
    expect(within(nav).getByRole('group', { name: 'Clínica' })).toBeVisible();
    const seguranca = within(nav).getByRole('group', { name: 'Segurança e auditoria' });
    expect(within(seguranca).getByRole('button', { name: 'Auditoria de configurações' })).toHaveTextContent(/^Auditoria$/);
    expect(await within(seguranca).findByRole('button', { name: 'Envios de e-mail e notificações, 2 falhas nas últimas 24 horas' })).toHaveTextContent('Envios2');
    expect(screen.getByText('Mostra só a clínica atual.')).toBeVisible();
    expect(await screen.findByText('Painel de envios 3')).toBeVisible();
  });

  it('sem perfil administrativo não consulta o resumo nem mostra as abas', () => {
    renderPage(3);

    expect(screen.queryByRole('navigation', { name: 'Seções de opções' })).not.toBeInTheDocument();
    expect(services.getResumoRegistrosEnvio).not.toHaveBeenCalled();
  });
});
