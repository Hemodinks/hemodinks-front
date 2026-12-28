import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Mail, RefreshCw, Send } from 'lucide-react';
import type { AuthSession, PagedResult } from '../../types';
import { getRegistrosEnvio, reenviarRegistroEnvio, type RegistroEnvioItem, type RegistroEnvioOrdem, type ResumoRegistrosEnvio } from '../../services';
import { AlertMessage, Button, DataPanel, IconButton, SelectField, TextField } from '../../shared/components/ui';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { getErrorMessage } from '../../shared/utils/formatters';
import { getFormPath } from '../../routes';
import { useClockPreference } from '../clock/ClockPreferenceProvider';
import { SettingsCardHeading } from './SettingsCardHeading';
import { CANAIS, SITUACOES, TIPOS, canResend, destinatarioLabel, formatSendLogDate, motivoLabel, remetenteLabel, situacaoLabel } from './sendLogLabels';
import type { SendLogExportFormat } from './sendLogExporter';

export { CANAIS, SITUACOES, TIPOS, remetenteLabel };

// Opções → Envios (só Administrador e SuperAdministrador): log de fácil acesso de quem enviou o quê, para quem e
// quando, na clínica ativa. Conteúdo, códigos e senhas nunca são registrados pela API.
type Filters = { canal: string; tipo: string; status: string; busca: string; periodoInicio: string; periodoFim: string };
type State = { key: string; data: PagedResult<RegistroEnvioItem> | null; error: string };
type SortField = 'data' | 'tipo' | 'destinatario' | 'situacao';
type Notice = { type: 'success' | 'error'; text: string } | null;

const PAGE_SIZE = 20;
const EMPTY: Filters = { canal: '', tipo: '', status: '', busca: '', periodoInicio: '', periodoFim: '' };

type SendLogPanelProps = {
  session: AuthSession;
  // Nome da clínica no cabeçalho do PDF e da planilha.
  companyName?: string;
  // Resumo dos últimos 7 dias, carregado por Opções (também alimenta o selo da aba).
  summary?: ResumoRegistrosEnvio | null;
  onChanged?: () => void;
};

export function SendLogPanel({ session, companyName, summary, onChanged }: SendLogPanelProps) {
  const clock = useClockPreference();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [busca, setBusca] = useState('');
  const [sort, setSort] = useState<{ field: SortField; direction: 'asc' | 'desc' }>({ field: 'data', direction: 'desc' });
  const [reload, setReload] = useState(0);
  const [state, setState] = useState<State | null>(null);
  const [resending, setResending] = useState<number | null>(null);
  const [exporting, setExporting] = useState<SendLogExportFormat | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const ordem = `${sort.direction === 'desc' ? '-' : ''}${sort.field}` as RegistroEnvioOrdem;
  const key = `${session.token}|${page}|${JSON.stringify(filters)}|${ordem}|${reload}`;
  const loading = state?.key !== key;
  const date = (iso: string | null) => formatSendLogDate(iso, clock?.timeZone, clock?.daylightSaving);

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
    Promise.resolve().then(() => getRegistrosEnvio(session.token, { page, pageSize: PAGE_SIZE, ...filters, ordem }))
      .then(data => { if (active) setState({ key, data, error: '' }); })
      .catch(error => { if (active) setState(current => ({ key, data: current?.data ?? null, error: getErrorMessage(error) })); });
    return () => { active = false; };
  }, [session.token, page, filters, ordem, key]);

  const update = (patch: Partial<Filters>) => { setFilters(current => ({ ...current, ...patch })); setPage(1); };
  const refresh = () => { setReload(value => value + 1); onChanged?.(); };
  const changeSort = (field: SortField) => {
    setSort(current => ({ field, direction: current.field === field && current.direction === 'desc' ? 'asc' : 'desc' }));
    setPage(1);
  };
  const data = state?.data ?? null;
  const items = data?.items ?? [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const filtered = Object.values(filters).some(Boolean);

  const resend = async (item: RegistroEnvioItem) => {
    setResending(item.id);
    setNotice(null);
    try {
      const result = await reenviarRegistroEnvio(session.token, item.id);
      setNotice({ type: result.status === 'enviado' ? 'success' : 'error', text: result.message });
      refresh();
    } catch (error) {
      setNotice({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setResending(null);
    }
  };

  const exportFile = async (format: SendLogExportFormat) => {
    if (exporting) return;
    setExporting(format);
    setNotice(null);
    const filterLines = [
      filters.canal ? `Canal: ${CANAIS[filters.canal] ?? filters.canal}` : null,
      filters.tipo ? `Tipo: ${TIPOS[filters.tipo] ?? filters.tipo}` : null,
      filters.status ? `Situação: ${SITUACOES[filters.status] ?? filters.status}` : null,
      filters.periodoInicio || filters.periodoFim ? `Período: ${filters.periodoInicio || '…'} a ${filters.periodoFim || '…'}` : null,
      filters.busca ? `Busca: ${filters.busca}` : null,
    ].filter((line): line is string => line !== null);
    const exporter = await import('./sendLogExporter');
    try {
      await exporter.exportSendLog({
        format, query: { ...filters, ordem }, filterLines: filterLines.length ? filterLines : ['Sem filtros: últimos 90 dias'],
        companyName: companyName ?? '', sessionToken: session.token, timeZone: clock?.timeZone, daylightSaving: clock?.daylightSaving,
      });
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof exporter.SendLogExportError ? error.message : 'Não foi possível gerar o arquivo. Tente novamente.' });
    } finally {
      setExporting(null);
    }
  };

  const cards: Array<{ status: string; label: string; value: number | undefined }> = [
    { status: 'enviado', label: 'Enviados', value: summary?.enviados },
    { status: 'enfileirado', label: 'Na fila', value: summary?.enfileirados },
    { status: 'falha', label: 'Falharam', value: summary?.falhas },
    { status: 'cancelado', label: 'Cancelados', value: summary?.cancelados },
  ];

  return <DataPanel className="system-settings-panel settings-audit-panel send-log-panel" data-private="true">
    <div className="settings-audit-header" data-tour="send-log-overview">
      <SettingsCardHeading icon={<Mail size={19} />} eyebrow="Log · clínica atual" title="Envios de e-mail e notificações"
        description="E-mails, avisos da agenda, notificações push e links do WhatsApp desta clínica: quem enviou, para quem e quando. O conteúdo das mensagens, códigos, senhas e telefones nunca são registrados. Os registros ficam guardados por 90 dias." />
      <IconButton label="Atualizar envios" onClick={refresh} disabled={loading}><RefreshCw size={17} /></IconButton>
    </div>

    {summary && <div className="send-log-summary" data-tour="send-log-summary" role="group" aria-label={`Resumo dos últimos ${summary.dias} dias`}>
      {cards.map(card => <button key={card.status} type="button" className={`send-log-summary-card is-${card.status}`}
        aria-pressed={filters.status === card.status}
        onClick={() => update({ status: filters.status === card.status ? '' : card.status })}>
        <strong>{card.value ?? 0}</strong><span>{card.label}</span>
      </button>)}
      <small className="send-log-summary-note">Últimos {summary.dias} dias. Toque em um cartão para filtrar a lista.</small>
    </div>}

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

    <div className="send-log-actions" data-tour="send-log-export">
      <Button onClick={() => void exportFile('pdf')} disabled={exporting !== null || !data?.totalItems}>
        <FileText size={17} aria-hidden="true" />{exporting === 'pdf' ? 'Gerando...' : 'Exportar PDF'}
      </Button>
      <Button onClick={() => void exportFile('xlsx')} disabled={exporting !== null || !data?.totalItems}>
        <FileSpreadsheet size={17} aria-hidden="true" />{exporting === 'xlsx' ? 'Gerando...' : 'Exportar planilha'}
      </Button>
    </div>

    {notice && <AlertMessage type={notice.type}>{notice.text}</AlertMessage>}
    {state?.error && <AlertMessage type="error">{state.error}</AlertMessage>}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="settings-audit-table-wrap" data-tour="send-log-list" role="region" aria-label="Lista de envios de e-mail e notificações" tabIndex={0} aria-busy={loading}>
      <table className="settings-audit-table send-log-table">
        <thead><tr>
          <SortableTableHeader field="data" label="Data e hora" activeField={sort.field} direction={sort.direction} onSortChange={changeSort} />
          <th scope="col">Canal</th>
          <SortableTableHeader field="tipo" label="Tipo" activeField={sort.field} direction={sort.direction} onSortChange={changeSort} />
          <th scope="col">Remetente</th>
          <SortableTableHeader field="destinatario" label="Destinatário" activeField={sort.field} direction={sort.direction} onSortChange={changeSort} />
          <SortableTableHeader field="situacao" label="Situação" activeField={sort.field} direction={sort.direction} onSortChange={changeSort} />
          <th scope="col">Enviado em</th>
          <th scope="col"><span className="sr-only">Ações</span></th>
        </tr></thead>
        <tbody>
          {!data && loading ? <tr><td colSpan={8} className="settings-audit-empty">Carregando envios…</td></tr>
            : items.length === 0 ? <tr><td colSpan={8} className="settings-audit-empty">Nenhum envio registrado{filtered ? ' com estes filtros' : ''}.</td></tr>
            : items.map(item => <tr key={item.id}>
              <td data-label="Data e hora">{date(item.criadoEmUtc)}</td>
              <td data-label="Canal">{CANAIS[item.canal] ?? item.canal}</td>
              <td data-label="Tipo">{TIPOS[item.tipo] ?? item.tipo}</td>
              <td data-label="Remetente">{remetenteLabel(item)}</td>
              <td data-label="Destinatário" className="send-log-recipient">
                {item.destinatarioUsuarioId && item.canal !== 'whatsapp'
                  ? <Link to={getFormPath('users', item.destinatarioUsuarioId)} title="Abrir o cadastro">{destinatarioLabel(item)}</Link>
                  : destinatarioLabel(item)}
                {item.destinatarioEmail && <small>{item.destinatarioEmail}</small>}
              </td>
              <td data-label="Situação">
                <span className={`settings-audit-status send-log-status is-${item.status}`}>{situacaoLabel(item)}</span>
                {motivoLabel(item) && <small className="send-log-reason">{motivoLabel(item)}</small>}
              </td>
              <td data-label="Enviado em">{date(item.enviadoEmUtc)}</td>
              <td data-label="Ações" className="send-log-row-actions">
                {canResend(item) && <Button onClick={() => void resend(item)} disabled={resending !== null}
                  aria-label={`Reenviar convite para ${destinatarioLabel(item)}`}>
                  <Send size={15} aria-hidden="true" />{resending === item.id ? 'Reenviando...' : 'Reenviar'}
                </Button>}
              </td>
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
