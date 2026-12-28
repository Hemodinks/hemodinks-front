import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Mail, RefreshCw } from 'lucide-react';
import type { AuthSession, PagedResult } from '../../types';
import { getRegistrosEnvio, type RegistroEnvioItem } from '../../services';
import { AlertMessage, DataPanel, IconButton, SelectField, TextField } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from './SettingsCardHeading';

// Opções → Envios de e-mail e notificações (só Administrador e SuperAdministrador): log de fácil acesso de quem
// enviou o quê, para quem e quando, na clínica ativa. Conteúdo, códigos e senhas nunca são registrados pela API.
type Filters = { canal: string; tipo: string; status: string; busca: string; periodoInicio: string; periodoFim: string };
type State = { key: string; data: PagedResult<RegistroEnvioItem> | null; error: string };

const PAGE_SIZE = 20;
const EMPTY: Filters = { canal: '', tipo: '', status: '', busca: '', periodoInicio: '', periodoFim: '' };

export const CANAIS: Record<string, string> = { email: 'E-mail', notificacao: 'Aviso no sistema', push: 'Push' };
export const TIPOS: Record<string, string> = {
  'primeiro-acesso': 'Convite de primeiro acesso',
  'recuperacao-senha': 'Recuperação de senha',
  'troca-email': 'Confirmação de troca de e-mail',
  suporte: 'Mensagem ao suporte',
  'evento-agenda': 'E-mail de evento da agenda',
  'aviso-agenda': 'Aviso da agenda',
};
export const SITUACOES: Record<string, string> = { enviado: 'Enviado', enfileirado: 'Na fila', falha: 'Falhou' };

const dataHora = (iso: string | null) => !iso ? '—' : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  .format(new Date(iso.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(iso) ? iso : `${iso}Z`));

export function remetenteLabel(item: RegistroEnvioItem) {
  return item.remetenteNome ?? (item.remetenteUsuarioId ? `Usuário #${item.remetenteUsuarioId}` : 'Sistema');
}

export function SendLogPanel({ session }: { session: AuthSession }) {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [busca, setBusca] = useState('');
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const key = `${session.token}|${page}|${JSON.stringify(filters)}|${reload}`;
  const loading = state?.key !== key;

  // A busca por nome ou e-mail espera a digitação parar para não consultar a cada tecla.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters(current => current.busca === busca.trim() ? current : { ...current, busca: busca.trim() });
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [busca]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => getRegistrosEnvio(session.token, { page, pageSize: PAGE_SIZE, ...filters }))
      .then(data => { if (active) setState({ key, data, error: '' }); })
      .catch(error => { if (active) setState(current => ({ key, data: current?.data ?? null, error: getErrorMessage(error) })); });
    return () => { active = false; };
  }, [session.token, page, filters, key]);

  const update = (patch: Partial<Filters>) => { setFilters(current => ({ ...current, ...patch })); setPage(1); };
  const data = state?.data ?? null;
  const items = data?.items ?? [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const filtered = Object.values(filters).some(Boolean);

  return <DataPanel className="system-settings-panel settings-audit-panel send-log-panel" data-private="true">
    <div className="settings-audit-header" data-tour="send-log-overview">
      <SettingsCardHeading icon={<Mail size={19} />} eyebrow="Log" title="Envios de e-mail e notificações"
        description="E-mails, avisos da agenda e notificações push enviados nesta clínica: quem enviou, para quem e quando. O conteúdo das mensagens, códigos e senhas nunca são registrados. Os registros ficam guardados por 90 dias." />
      <IconButton label="Atualizar envios" onClick={() => setReload(value => value + 1)} disabled={loading}><RefreshCw size={17} /></IconButton>
    </div>

    <div className="send-log-filters" data-tour="send-log-filters">
      <SelectField label="Canal" value={filters.canal} onChange={event => update({ canal: event.target.value })}>
        <option value="">Todos os canais</option>
        {Object.entries(CANAIS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <SelectField label="Tipo" value={filters.tipo} onChange={event => update({ tipo: event.target.value })}>
        <option value="">Todos os tipos</option>
        {Object.entries(TIPOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <SelectField label="Situação" value={filters.status} onChange={event => update({ status: event.target.value })}>
        <option value="">Todas as situações</option>
        {Object.entries(SITUACOES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </SelectField>
      <TextField label="De" type="date" value={filters.periodoInicio} onValueChange={periodoInicio => update({ periodoInicio })} />
      <TextField label="Até" type="date" value={filters.periodoFim} onValueChange={periodoFim => update({ periodoFim })} />
      <TextField label="Nome ou e-mail" type="search" value={busca} maxLength={100} onValueChange={setBusca}
        placeholder="Destinatário ou remetente" />
    </div>

    {state?.error && <AlertMessage type="error">{state.error}</AlertMessage>}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="settings-audit-table-wrap" data-tour="send-log-list" role="region" aria-label="Lista de envios de e-mail e notificações" tabIndex={0} aria-busy={loading}>
      <table className="settings-audit-table send-log-table">
        <thead><tr>
          <th scope="col">Data e hora</th><th scope="col">Canal</th><th scope="col">Tipo</th><th scope="col">Remetente</th>
          <th scope="col">Destinatário</th><th scope="col">Situação</th><th scope="col">Enviado em</th>
        </tr></thead>
        <tbody>
          {!data && loading ? <tr><td colSpan={7} className="settings-audit-empty">Carregando envios…</td></tr>
            : items.length === 0 ? <tr><td colSpan={7} className="settings-audit-empty">Nenhum envio registrado{filtered ? ' com estes filtros' : ''}.</td></tr>
            : items.map(item => <tr key={item.id}>
              <td data-label="Data e hora">{dataHora(item.criadoEmUtc)}</td>
              <td data-label="Canal">{CANAIS[item.canal] ?? item.canal}</td>
              <td data-label="Tipo">{TIPOS[item.tipo] ?? item.tipo}</td>
              <td data-label="Remetente">{remetenteLabel(item)}</td>
              <td data-label="Destinatário" className="send-log-recipient">
                {item.destinatarioNome ?? (item.destinatarioUsuarioId ? `Usuário #${item.destinatarioUsuarioId}` : '—')}
                {item.destinatarioEmail && <small>{item.destinatarioEmail}</small>}
              </td>
              <td data-label="Situação"><span className={`settings-audit-status send-log-status is-${item.status}`}>{SITUACOES[item.status] ?? item.status}</span></td>
              <td data-label="Enviado em">{dataHora(item.enviadoEmUtc)}</td>
            </tr>)}
        </tbody>
      </table>
    </div>

    {data && <div className="settings-audit-pager">
      <span className="send-log-total">{data.totalItems} {data.totalItems === 1 ? 'envio' : 'envios'}</span>
      {totalPages > 1 && <>
        <IconButton label="Página anterior de envios" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1 || loading}><ChevronLeft size={17} /></IconButton>
        <span>Página {page} de {totalPages}</span>
        <IconButton label="Próxima página de envios" onClick={() => setPage(value => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading}><ChevronRight size={17} /></IconButton>
      </>}
    </div>}
  </DataPanel>;
}
