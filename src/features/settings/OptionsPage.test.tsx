import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services';
import { OptionsPage } from './OptionsPage';
import { getVisibleOptionsSections, resolveOptionsSection, useSendFailures24h } from './optionsSections';

vi.mock('./SystemSettingsPage', () => ({ SystemSettingsPage: () => <p>Configurações da conta</p> }));
vi.mock('./SendLogPanel', () => ({ SendLogPanel: ({ summary }: { summary?: { falhas: number } | null }) => <p>Painel de envios {summary?.falhas}</p> }));
vi.mock('../usage/usageTracker', () => ({ trackScreen: vi.fn() }));

const summary = { dias: 7, enviados: 4, enfileirados: 0, falhas: 3, cancelados: 0, falhasUltimas24h: 2 };
const renderPage = (perfilId: number, search = '') => render(<MemoryRouter initialEntries={[`/opcoes${search}`]}>
  <OptionsPage session={{ ...mockSession(), user: { ...mockSession().user, perfilId } }} theme="light" onThemeChange={vi.fn()} onPasswordChanged={vi.fn()} />
</MemoryRouter>);

beforeEach(() => { vi.restoreAllMocks(); vi.spyOn(services, 'getResumoRegistrosEnvio').mockResolvedValue(summary); });
afterEach(() => cleanup());

describe('página Opções', () => {
  it('mostra só o conteúdo da seção do endereço, sem menu próprio, e publica as falhas para o menu principal', async () => {
    const failures = renderHook(() => useSendFailures24h());
    const page = renderPage(1, '?aba=envios');

    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.getByText('Mostra só a clínica atual.')).toBeVisible();
    expect(await screen.findByText('Painel de envios 3')).toBeVisible();
    await waitFor(() => expect(failures.result.current).toBe(2));

    // Ao sair de Opções o selo some do menu.
    act(() => page.unmount());
    expect(failures.result.current).toBe(0);
  });

  it('sem perfil administrativo não consulta o resumo e ignora seção administrativa no endereço', () => {
    renderPage(3, '?aba=envios');

    expect(screen.getByText('Configurações da conta')).toBeVisible();
    expect(services.getResumoRegistrosEnvio).not.toHaveBeenCalled();
  });
});

describe('seções de Opções por perfil', () => {
  it('Administrador vê as seções da clínica; só SuperAdmin vê as de Plataforma; demais, só Configurações', () => {
    expect(getVisibleOptionsSections(1).map((section) => section.id)).toEqual(['configuracoes', 'convenios', 'auditoria', 'monitoramento', 'seguranca', 'envios']);
    expect(getVisibleOptionsSections(5).map((section) => section.id)).toContain('uso');
    expect(getVisibleOptionsSections(2).map((section) => section.id)).toEqual(['configuracoes']);
    expect(resolveOptionsSection('?aba=sessoes', 1)).toBe('configuracoes');
    expect(resolveOptionsSection('?aba=sessoes', 5)).toBe('sessoes');
  });
});
