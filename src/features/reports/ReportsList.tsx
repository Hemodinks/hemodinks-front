import { Fragment, useState } from 'react';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatus, getSurgeryStatusLabel } from '../../shared/surgeryStatus';
import { ChevronDown, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { Button, DataPanel, IconButton } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { BillingChecklist, BillingProcedureList } from '../billing/BillingPageComponents';
import { AgreedValueCell, AgreedValueSection } from '../billing/AgreedValueParts';
import type { AgreedValues } from '../billing/useAgreedValues';
import type { ReportRecord } from './reportTypes';
import { CHECKLIST_COUNT_DESCRIPTION } from '../billing/BillingPendingItemsModal';

type Props = {
  records: ReportRecord[];
  agreedValues?: AgreedValues;
  isPending: boolean;
  currentPage: number;
  totalPages: number;
  visibleStart: number;
  visibleEnd: number;
  totalRecords: number;
  individualExportLoadingId: number | null;
  exportBlocked?: boolean;
  onPageChange: (page: number) => void;
  onExportIndividualPdf: (record: ReportRecord) => void;
  onOpenChecklist: (record: ReportRecord) => void;
};

function tags(values: string[], fallback: string) {
  return values.length ? values.join(', ') : fallback;
}

function statusTone(record: ReportRecord) {
  return record.status === 'paid' ? 'ok' : record.status === 'pending' ? 'warning' : 'inactive';
}

// Tabela com linha expansível (antes um card por cirurgia com dois acordeões: ~5 por tela). Os dados, valores,
// procedimentos e checklist continuam todos disponíveis ao expandir "Detalhes".
export function ReportsList(props: Props) {
  const agreedValues = props.agreedValues?.allowed ? props.agreedValues : null;
  const COLUMN_COUNT = agreedValues ? 8 : 7;
  const [expandedId, setExpandedId] = useState<number | null>(null);
  return (
    <DataPanel className="reports-results-panel" data-tour="reports-results">
      <div className="billing-section-heading">
        <div><span className="eyebrow">Resultados</span><h3>Cirurgias e faturamento <span className="billing-results-count">· {props.totalRecords}</span></h3></div>
        <span className="billing-inline-note">Somente dados necessários à análise financeira e operacional.</span>
      </div>

      <div className="table-wrap reports-table-wrap">
        <table className={`reports-table ${agreedValues ? 'has-agreed-values' : ''}`.trim()} aria-label="Cirurgias e faturamento">
          <thead>
            <tr><th>Data</th><th>Paciente</th><th>Cirurgião</th><th>Convênio</th><th className="reports-amount-col">Faturado</th>{agreedValues && <th>Pago x combinado</th>}<th>Status</th><th className="reports-actions-col">Ações</th></tr>
          </thead>
          <tbody>
            {props.isPending ? (
              <tr><td colSpan={COLUMN_COUNT} className="empty-row"><span role="status">Carregando relatórios...</span></td></tr>
            ) : props.records.length ? props.records.map((record) => {
              const expanded = expandedId === record.id;
              const detailsId = `report-details-${record.id}`;
              return <Fragment key={record.id}>
                <tr className={expanded ? 'is-expanded' : undefined}>
                  <td data-label="Data">{record.surgeryDateLabel}</td>
                  <td data-label="Paciente"><strong>{record.patientName}</strong><span className="reports-cell-note">{record.hospitalName}</span></td>
                  <td data-label="Cirurgião">{record.doctorName}</td>
                  <td data-label="Convênio">{record.convenioName}</td>
                  <td data-label="Faturado" className="reports-amount-col">{record.paymentHasNumericValue ? formatCurrency(record.paymentAmount) : record.paymentRaw || '-'}</td>
                  {agreedValues && <td data-label="Pago x combinado"><AgreedValueCell values={agreedValues} patientId={record.id} /></td>}
                  <td data-label="Status"><span className={`status-pill ${statusTone(record)}`}>{record.statusLabel}</span></td>
                  <td data-label="Ações">
                    <div className="row-actions reports-row-actions">
                      <button type="button" className="ghost-button reports-details-toggle" aria-expanded={expanded} aria-controls={detailsId}
                        aria-label={`Detalhes de ${record.patientName}`} onClick={() => setExpandedId(expanded ? null : record.id)}>
                        Detalhes<ChevronDown size={15} aria-hidden="true" className={expanded ? 'is-open' : undefined} />
                      </button>
                      <Button className="reports-individual-pdf" type="button" aria-label={`PDF de ${record.patientName}`}
                        disabled={props.exportBlocked || props.individualExportLoadingId != null} onClick={() => props.onExportIndividualPdf(record)}>
                        <FileText size={16} />{props.individualExportLoadingId === record.id ? 'Gerando...' : 'PDF'}
                      </Button>
                    </div>
                  </td>
                </tr>
                {expanded && (
                  <tr className="reports-details-row">
                    <td colSpan={COLUMN_COUNT} id={detailsId}>
                      <div className="report-record-info-content">
                        <dl className="report-record-grid">
                          <div><dt>Tipo de cirurgia</dt><dd>{getSurgeryTypeLabel(record.paciente.tipoCirurgia)}</dd></div>
                          <div><dt>Status da cirurgia</dt><dd>{getSurgeryStatusLabel(getSurgeryStatus(record.paciente))}</dd></div>
                          <div><dt>Equipe</dt><dd>{tags(record.teamNames, 'Não vinculada')}</dd></div>
                          <div><dt>Grupo médico</dt><dd>{tags(record.medicalGroupNames, 'Não vinculado')}</dd></div>
                          <div><dt>Auxiliares</dt><dd>{tags(record.assistantNames, 'Não informados')}</dd></div>
                          <div><dt>Fornecedor OPME</dt><dd>{record.opmeSupplier}</dd></div>
                          <div><dt>Autorização</dt><dd>{record.authorizationCode || 'Não informada'}</dd></div>
                          <div><dt>Data do pagamento</dt><dd>{record.paymentDateLabel}</dd></div>
                          <div><dt>Anexos</dt><dd>{record.filesCount}</dd></div>
                          <div><dt>Itens pendentes do checklist</dt><dd><button type="button" className="billing-checklist-count" title={CHECKLIST_COUNT_DESCRIPTION} aria-label={`Itens pendentes do checklist de ${record.patientName}: ${record.pendingChecklistItems}`} onClick={() => props.onOpenChecklist(record)}>{record.pendingChecklistItems} · Ver motivos</button></dd></div>
                        </dl>
                        <section className="report-financial-grid" aria-label={`Valores de ${record.patientName}`}>
                          <div><span>Faturado</span><strong>{record.paymentHasNumericValue ? formatCurrency(record.paymentAmount) : record.paymentRaw || '-'}</strong></div>
                          <div><span>Glosa</span><strong>{record.glosaHasNumericValue ? formatCurrency(record.glosaAmount) : record.glosaRaw || '-'}</strong></div>
                          <div><span>Líquido</span><strong>{formatCurrency(record.netAmount)}</strong></div>
                        </section>
                        {agreedValues && <AgreedValueSection values={agreedValues} patientId={record.id} />}
                        <div className="report-record-details-content">
                          <section>
                            <h4>Procedimentos</h4>
                            {record.procedures.length ? <BillingProcedureList procedures={record.procedures} /> : <p>Nenhum procedimento informado.</p>}
                          </section>
                          <section>
                            <h4>Checklist</h4>
                            <BillingChecklist items={record.billingChecklist} groupConferred />
                          </section>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>;
            }) : (
              <tr><td colSpan={COLUMN_COUNT} className="empty-row">Nenhuma cirurgia encontrada para os filtros selecionados.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <span>{props.visibleStart}-{props.visibleEnd} de {props.totalRecords}</span>
        <div className="pagination-actions">
          <IconButton label="Página anterior dos relatórios" title="Página anterior" onClick={() => props.onPageChange(Math.max(1, props.currentPage - 1))} disabled={props.currentPage === 1}><ChevronLeft size={18} /></IconButton>
          <span className="page-indicator">Página {props.currentPage} de {props.totalPages}</span>
          <IconButton label="Próxima página dos relatórios" title="Próxima página" onClick={() => props.onPageChange(Math.min(props.totalPages, props.currentPage + 1))} disabled={props.currentPage === props.totalPages}><ChevronRight size={18} /></IconButton>
        </div>
      </div>
    </DataPanel>
  );
}
