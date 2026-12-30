import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, History, RefreshCw } from 'lucide-react';
import type { AuditoriaClinicaItem, AuthSession, PagedResult } from '../../types';
import { getAuditoriaConfiguracoes } from '../../services';
import { AlertMessage, DataPanel, IconButton, SelectField } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { CLOCK_TIME_ZONES } from '../clock/clockTime';
import { SettingsCardHeading } from './SettingsCardHeading';

// Opções → Auditoria de configurações (só Administrador e SuperAdministrador): quem mudou o quê nas próprias
// configurações, na clínica ativa. A API guarda só ação, resultado e, nas preferências, chave e valores de lista fechada.
type State = { key: string; data: PagedResult<AuditoriaClinicaItem> | null; error: string };

const PAGE_SIZE = 20;
const filtros = [
  { value: '', label: 'Todas as alterações' },
  { value: 'configuracao.alterar', label: 'Preferências (tema, cores, horário, Painel inicial)' },
  { value: 'conta.senha.alterar', label: 'Senha' },
  { value: 'conta.email.alterar', label: 'Email de acesso' },
  { value: 'conta.mfa.ativar', label: 'Verificação em duas etapas ativada' },
  { value: 'conta.mfa.desativar', label: 'Verificação em duas etapas desativada' },
  { value: 'motivo-glosa.justificativa', label: 'Textos da carta de recurso' },
];
const chaves: Record<string, string> = {
  tema: 'Tema', cores: 'Cores do Hemodinks', calculadora: 'Calculadora flutuante', clima: 'Clima no Painel inicial',
  'clima-cidade': 'Cidade do clima', noticias: 'Notícias no Painel inicial',
  horario: 'Horário no Painel inicial', 'fuso-horario': 'Fuso horário', 'horario-verao': 'Horário de verão',
};
const valores: Record<string, string> = {
  claro: 'Claro', escuro: 'Escuro', padrao: 'Cores padrão', neutras: 'Cores neutras', exibir: 'Exibir', ocultar: 'Ocultar',
  ligado: 'Ligado', desligado: 'Desligado',
  ...Object.fromEntries(CLOCK_TIME_ZONES.map(zone => [zone.id, zone.label])),
};
const contas: Record<string, [string, string]> = {
  'conta.senha.alterar': ['Senha', 'Senha alterada'],
  'conta.email.alterar': ['Email de acesso', 'Email alterado'],
  'conta.mfa.ativar': ['Verificação em duas etapas', 'Ativada'],
  'conta.mfa.desativar': ['Verificação em duas etapas', 'Desativada'],
  'motivo-glosa.justificativa': ['Textos da carta de recurso', 'Texto alterado'],
};

const valor = (raw: unknown) => {
  if (typeof raw !== 'string' || !raw) return '—';
  if (valores[raw]) return valores[raw];
  const cidade = /^(.+)\/([A-Z]{2})$/.exec(raw);
  return cidade ? `${cidade[1]}, ${cidade[2]}` : raw;
};

// Converte a linha da trilha em "configuração" e "alteração" legíveis.
export function describeSettingsAudit(item: AuditoriaClinicaItem): { configuracao: string; alteracao: string } {
  if (contas[item.acao]) return { configuracao: contas[item.acao][0], alteracao: item.sucesso ? contas[item.acao][1] : 'Tentativa recusada' };
  if (item.acao === 'configuracao.alterar' && item.detalhe) {
    try {
      const detalhe = JSON.parse(item.detalhe) as { chave?: unknown; de?: unknown; para?: unknown };
      const chave = typeof detalhe.chave === 'string' ? chaves[detalhe.chave] ?? detalhe.chave : 'Preferência';
      return { configuracao: chave, alteracao: detalhe.de ? `${valor(detalhe.de)} → ${valor(detalhe.para)}` : valor(detalhe.para) };
    } catch {
      // Detalhe fora do formato: mostra só a ação.
    }
  }
  return { configuracao: 'Preferência', alteracao: item.acao };
}

const dataHora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  .format(new Date(iso.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`));

export function SettingsAuditPanel({ session }: { session: AuthSession }) {
  const [page, setPage] = useState(1);
  const [acao, setAcao] = useState('');
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const key = `${page}|${acao}|${reload}`;
  const loading = state?.key !== key;

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => getAuditoriaConfiguracoes(session.token, { page, pageSize: PAGE_SIZE, acao }))
      .then(data => { if (active) setState({ key, data, error: '' }); })
      .catch(error => { if (active) setState(current => ({ key, data: current?.data ?? null, error: getErrorMessage(error) })); });
    return () => { active = false; };
  }, [session.token, page, acao, key]);

  const data = state?.data ?? null;
  const items = data?.items ?? [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);

  return <DataPanel className="system-settings-panel settings-audit-panel">
    <div className="settings-audit-header" data-tour="settings-audit-overview">
      <SettingsCardHeading icon={<History size={19} />} eyebrow="Auditoria" title="Alterações de configurações"
        description="Quem mudou tema, cores, Painel inicial, senha, email ou verificação em duas etapas nesta clínica. Senhas, códigos e emails nunca são registrados." />
      <div className="settings-audit-tools" data-tour="settings-audit-filter">
        <SelectField label="Mostrar" value={acao} onChange={event => { setAcao(event.target.value); setPage(1); }}>
          {filtros.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </SelectField>
        <IconButton label="Atualizar auditoria" onClick={() => setReload(value => value + 1)} disabled={loading}><RefreshCw size={17} /></IconButton>
      </div>
    </div>

    {state?.error && <AlertMessage type="error">{state.error}</AlertMessage>}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="settings-audit-table-wrap" data-tour="settings-audit-list" role="region" aria-label="Lista de alterações de configurações" tabIndex={0} aria-busy={loading}>
      <table className="settings-audit-table">
        <thead><tr><th scope="col">Data e hora</th><th scope="col">Usuário</th><th scope="col">Configuração</th><th scope="col">Alteração</th><th scope="col">Resultado</th></tr></thead>
        <tbody>
          {!data && loading ? <tr><td colSpan={5} className="settings-audit-empty">Carregando auditoria…</td></tr>
            : items.length === 0 ? <tr><td colSpan={5} className="settings-audit-empty">Nenhuma alteração registrada{acao ? ' com este filtro' : ''}.</td></tr>
            : items.map(item => {
              const { configuracao, alteracao } = describeSettingsAudit(item);
              return <tr key={item.id}>
                <td data-label="Data e hora">{dataHora(item.dataUtc)}</td>
                <td data-label="Usuário">{item.usuarioNome ?? (item.usuarioId ? `Usuário #${item.usuarioId}` : '—')}
                  {item.equipeOperadorNome && <small>Operador: {item.equipeOperadorNome}</small>}</td>
                <td data-label="Configuração">{configuracao}</td>
                <td data-label="Alteração">{alteracao}</td>
                <td data-label="Resultado"><span className={`settings-audit-status ${item.sucesso ? 'is-ok' : 'is-fail'}`}>{item.sucesso ? 'Concluída' : 'Recusada'}</span></td>
              </tr>;
            })}
        </tbody>
      </table>
    </div>

    {totalPages > 1 && <div className="settings-audit-pager">
      <IconButton label="Página anterior" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1 || loading}><ChevronLeft size={17} /></IconButton>
      <span>Página {page} de {totalPages}</span>
      <IconButton label="Próxima página" onClick={() => setPage(value => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading}><ChevronRight size={17} /></IconButton>
    </div>}
  </DataPanel>;
}
