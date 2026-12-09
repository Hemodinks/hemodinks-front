import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mockSession } from '../../test/appTestData';
import * as services from '../../services/settingsAuditService';
import type { AuditoriaClinicaItem } from '../../types';
import { SettingsSaveProvider, useSettingsSave } from './SettingsSaveFeedback';
import { SettingsAuditPanel, describeSettingsAudit } from './SettingsAuditPanel';

vi.mock('../../services/settingsAuditService', () => ({ registrarAlteracaoConfiguracao: vi.fn(), getAuditoriaConfiguracoes: vi.fn() }));
vi.mock('../privacy/ConsentProvider', () => ({ useConsent: () => ({ consent: { preferences: true } }) }));

const row = (overrides: Partial<AuditoriaClinicaItem>): AuditoriaClinicaItem => ({
  id: 1, dataUtc: '2026-12-04T13:05:00', usuarioId: 7, equipeOperadorId: null, usuarioNome: 'Dra. Ana', acao: 'configuracao.alterar',
  recurso: 'configuracao-usuario', recursoId: '7', statusCode: 204, sucesso: true, ipTruncado: null, detalhe: null, ...overrides,
});

beforeEach(() => vi.resetAllMocks());
afterEach(() => cleanup());

function Trigger({ change }: { change: Parameters<ReturnType<typeof useSettingsSave>>[1] }) {
  const notify = useSettingsSave();
  return <button type="button" onClick={() => notify('preferência de tema', change)}>Mudar</button>;
}

describe('auditoria de configurações', () => {
  it('cada mudança de preferência vai para a auditoria (sem registrar quando nada mudou)', async () => {
    vi.mocked(services.registrarAlteracaoConfiguracao).mockResolvedValue(undefined);
    const { unmount } = render(<SettingsSaveProvider token="t"><Trigger change={{ chave: 'tema', de: 'claro', para: 'escuro' }} /></SettingsSaveProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    await waitFor(() => expect(services.registrarAlteracaoConfiguracao).toHaveBeenCalledWith('t', { chave: 'tema', de: 'claro', para: 'escuro' }));
    unmount();

    render(<SettingsSaveProvider token="t"><Trigger change={{ chave: 'tema', de: 'escuro', para: 'escuro' }} /></SettingsSaveProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(services.registrarAlteracaoConfiguracao).toHaveBeenCalledTimes(1);
  });

  it('falha ao registrar não atrapalha o usuário', async () => {
    vi.mocked(services.registrarAlteracaoConfiguracao).mockRejectedValue(new Error('503'));
    render(<SettingsSaveProvider token="t"><Trigger change={{ chave: 'tema', de: 'claro', para: 'escuro' }} /></SettingsSaveProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
    expect(screen.getByRole('status')).toHaveTextContent('Salvando preferência de tema…');
  });

  it.each([
    [row({ detalhe: '{"chave":"tema","de":"claro","para":"escuro"}' }), 'Tema', 'Claro → Escuro'],
    [row({ detalhe: '{"chave":"clima-cidade","de":null,"para":"Belo Horizonte/MG"}' }), 'Cidade do clima', 'Belo Horizonte, MG'],
    [row({ detalhe: '{"chave":"noticias","de":"exibir","para":"ocultar"}' }), 'Notícias no Painel inicial', 'Exibir → Ocultar'],
    [row({ detalhe: '{"chave":"fuso-horario","de":"America/Sao_Paulo","para":"America/Manaus"}' }), 'Fuso horário', 'Brasília (UTC−3) → Amazonas, Mato Grosso, Rondônia e Roraima (UTC−4)'],
    [row({ detalhe: '{"chave":"horario-verao","de":"desligado","para":"ligado"}' }), 'Horário de verão', 'Desligado → Ligado'],
    [row({ detalhe: '{"chave":"horario","de":"exibir","para":"ocultar"}' }), 'Horário no Painel inicial', 'Exibir → Ocultar'],
    [row({ acao: 'conta.senha.alterar' }), 'Senha', 'Senha alterada'],
    [row({ acao: 'conta.mfa.desativar' }), 'Verificação em duas etapas', 'Desativada'],
    [row({ acao: 'conta.senha.alterar', sucesso: false }), 'Senha', 'Tentativa recusada'],
    [row({ detalhe: 'não é json' }), 'Preferência', 'configuracao.alterar'],
  ])('descreve a linha da trilha', (item, configuracao, alteracao) =>
    expect(describeSettingsAudit(item)).toEqual({ configuracao, alteracao }));

  it('lista as alterações com usuário, resultado e filtro', async () => {
    vi.mocked(services.getAuditoriaConfiguracoes).mockResolvedValue({ items: [
      row({ detalhe: '{"chave":"cores","de":"padrao","para":"neutras"}' }),
      row({ id: 2, acao: 'conta.senha.alterar', sucesso: false, statusCode: 400, usuarioNome: 'Carlos' }),
    ], page: 1, pageSize: 20, totalItems: 2, totalPages: 1 });
    render(<SettingsAuditPanel session={mockSession()} />);

    expect(await screen.findByText('Padrão → Neutras'.replace('Padrão', 'Cores padrão').replace('Neutras', 'Cores neutras'))).toBeVisible();
    expect(screen.getByText('Carlos')).toBeVisible();
    expect(screen.getByText('Recusada')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Mostrar'), { target: { value: 'conta.senha.alterar' } });
    await waitFor(() => expect(services.getAuditoriaConfiguracoes).toHaveBeenLastCalledWith(mockSession().token,
      { page: 1, pageSize: 20, acao: 'conta.senha.alterar' }));
  });
});
