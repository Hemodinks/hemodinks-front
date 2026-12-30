import { ChevronLeft, ChevronRight, RefreshCw, Shield } from 'lucide-react';
import type { AuthSession } from '../../types';
import { AlertMessage, DataPanel, IconButton } from '../../shared/components/ui';
import { pluralize } from '../../shared/utils/pluralize';
import { useSecurityObservations } from './useSecurityObservations';
import { SettingsCardHeading } from './SettingsCardHeading';
import { securityEventLabels, securityEventTone, securityLabel, securityOperationLabels, securityReasonLabels } from './securityObservationLabels';

const formatTimestamp = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }).format(new Date(value));

// Tabela compacta (antes um cartão alto por evento): data e hora, evento com etiqueta pelo tipo (sucesso, recusa,
// alerta), operação, motivo e, na visão global do SuperAdministrador, a clínica.
export function SecurityMonitoringPanel({ session }: { session: AuthSession }) {
  const state = useSecurityObservations(session);
  const result = state.result;
  if (!state.allowed) return <AlertMessage type="error">Acesso aos eventos de segurança não permitido.</AlertMessage>;
  const columns = state.global ? 5 : 4;
  // Mesmo padrão visual das abas Auditoria e Envios: cabeçalho com ícone, tabela compacta (cartões no celular) e paginação.
  return (
    <DataPanel className="system-settings-panel settings-audit-panel security-monitoring" aria-labelledby="security-monitoring-title" data-private="true">
      <div className="settings-audit-header" data-tour="security-events-overview">
        <SettingsCardHeading icon={<Shield size={19} />} eyebrow={state.global ? 'Observabilidade · todas as clínicas' : 'Observabilidade · clínica atual'}
          title="Eventos de segurança" titleId="security-monitoring-title"
          description={`${state.global ? 'Visão global da plataforma' : 'Eventos da clínica atual'}. Os padrões apresentados são observacionais e não bloqueiam o acesso.`} />
        <IconButton label="Atualizar eventos" title="Atualizar" disabled={state.loading} onClick={state.reload}>
          <RefreshCw size={17} className={state.loading ? 'is-spinning' : ''} />
        </IconButton>
      </div>
      {state.error && <AlertMessage type="error">{state.error}</AlertMessage>}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="settings-audit-table-wrap" data-tour="security-events-list" role="region" aria-label="Lista de eventos de segurança" tabIndex={0} aria-live="polite" aria-busy={state.loading}>
        <table className="settings-audit-table security-events-table" aria-label="Eventos de segurança">
          <thead><tr><th scope="col">Data e hora</th><th scope="col">Evento</th><th scope="col">Operação</th><th scope="col">Motivo</th>{state.global && <th scope="col">Clínica</th>}</tr></thead>
          <tbody>
            {state.loading ? <tr><td colSpan={columns} className="settings-audit-empty">Carregando eventos de segurança...</td></tr>
              : !state.error && result?.items.length === 0 ? <tr><td colSpan={columns} className="settings-audit-empty">Nenhum evento de segurança nesta página.</td></tr>
              : !state.error && result?.items.map((item, index) => (
                <tr key={`${item.timestamp}-${index}`}>
                  <td data-label="Data e hora"><time dateTime={item.timestamp}>{formatTimestamp(item.timestamp)}</time></td>
                  <td data-label="Evento"><span className={`security-event-badge is-${securityEventTone(item.kind)}`}>
                    {securityLabel(securityEventLabels, item.kind, 'Evento não identificado')}
                  </span></td>
                  <td data-label="Operação">{securityLabel(securityOperationLabels, item.operation, 'Não especificada')}</td>
                  <td data-label="Motivo">{securityLabel(securityReasonLabels, item.reason, 'Não especificado')}</td>
                  {state.global && <td data-label="Clínica">{item.clinicId === null ? 'Plataforma / pré-login' : `Clínica ${item.clinicId}`}</td>}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!state.loading && !state.error && result && (
        <nav className="settings-audit-pager" aria-label="Paginação dos eventos de segurança">
          <span className="send-log-total">Página {result.page} · {pluralize(result.items.length, 'evento nesta página', 'eventos nesta página')}</span>
          <IconButton label="Página anterior de eventos" disabled={state.page <= 1} onClick={() => state.setPage(page => page - 1)}><ChevronLeft size={17} /></IconButton>
          <IconButton label="Próxima página de eventos" disabled={result.items.length < result.pageSize || state.page >= 100} onClick={() => state.setPage(page => page + 1)}><ChevronRight size={17} /></IconButton>
        </nav>
      )}
    </DataPanel>
  );
}
