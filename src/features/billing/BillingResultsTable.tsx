import { ChevronLeft, ChevronRight, ClipboardList, Eye, FileText, Paperclip } from 'lucide-react';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { IconButton } from '../../shared/components/ui';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { pluralize } from '../../shared/utils/pluralize';
import { BillingMobileSort } from './BillingMobileSort';
import { CHECKLIST_COUNT_DESCRIPTION } from './BillingPendingItemsModal';
import type { BillingSortField } from './billingPageUtils';
import { AgreedValueCell } from './AgreedValueParts';
import type { AgreedValues } from './useAgreedValues';
import type { BillingRecord } from './billingTypes';

type Props = {
  records: BillingRecord[];
  totalRecords: number;
  /** #541: coluna "Pago x combinado", só para quem vê valores negociados. */
  agreedValues?: AgreedValues;
  isPending: boolean;
  sortBy: BillingSortField;
  sortDirection: 'asc' | 'desc';
  visibleStart: number;
  visibleEnd: number;
  visiblePage: number;
  totalPages: number;
  onSortChange: (field: BillingSortField) => void;
  onPageChange: (update: (page: number) => number) => void;
  onOpenSummary: (record: BillingRecord) => void;
  onOpenDetail: (record: BillingRecord) => void;
  onOpenChecklist: (record: BillingRecord) => void;
};

// Resumo e Visualizar numa coluna "Ações"; anexos e pendências do checklist viram selos junto ao nome, só quando existem.
export function BillingResultsTable(props: Props) {
  const header = (field: BillingSortField, label: string) => (
    <SortableTableHeader field={field} label={label} activeField={props.sortBy} direction={props.sortDirection} onSortChange={props.onSortChange} />
  );
  const agreedValues = props.agreedValues?.allowed ? props.agreedValues : null;
  const COLUMN_COUNT = agreedValues ? 7 : 6;
  return <>
    <BillingMobileSort sortBy={props.sortBy} sortDirection={props.sortDirection} onSortChange={props.onSortChange} />
    <div className="table-wrap billing-table-wrap">
      <table className={`billing-table ${agreedValues ? 'has-agreed-values' : ''}`.trim()}>
        <thead>
          <tr>
            {header('patient', 'Paciente')}{header('doctor', 'Cirurgião')}{header('status', 'Status')}
            {header('paymentDate', 'Data do pagamento')}{agreedValues && <th>Pago x combinado</th>}<th>Tipo de cirurgia</th><th className="billing-actions-col">Ações</th>
          </tr>
        </thead>
        <tbody>
          {props.isPending ? (
            <tr><td colSpan={COLUMN_COUNT} className="empty-row">Carregando faturamento médico...</td></tr>
          ) : props.records.length ? props.records.map((record) => (
            <tr key={record.id}>
              <td data-label="Paciente">
                <div className="billing-patient-cell">
                  <strong>{record.patientName}</strong>
                  {(record.filesCount > 0 || record.pendingChecklistItems > 0) && <span className="billing-row-badges">
                    {record.filesCount > 0 && <span className="billing-row-badge"><Paperclip size={13} aria-hidden="true" />{pluralize(record.filesCount, 'anexo', 'anexos')}</span>}
                    {record.pendingChecklistItems > 0 && <button type="button" className="billing-row-badge billing-checklist-count" title={CHECKLIST_COUNT_DESCRIPTION}
                      aria-label={`Itens pendentes do checklist de ${record.patientName}: ${record.pendingChecklistItems}`} onClick={() => props.onOpenChecklist(record)}>
                      <ClipboardList size={13} aria-hidden="true" />{pluralize(record.pendingChecklistItems, 'pendência', 'pendências')}</button>}
                  </span>}
                </div>
              </td>
              <td data-label="Cirurgião">
                <strong>{record.doctorName}</strong>
                <span>{record.assistantNames.length ? `Auxiliares: ${record.assistantNames.join(', ')}` : 'Sem auxiliares informados'}</span>
              </td>
              <td data-label="Status">
                <span className={`status-pill ${record.status === 'paid' ? 'ok' : record.status === 'pending' ? 'warning' : 'inactive'}`}>{record.statusLabel}</span>
              </td>
              <td data-label="Data do pagamento">{record.paymentDateLabel === '-' ? <span className="billing-date-missing">Não informada</span> : record.paymentDateLabel}</td>
              {agreedValues && <td data-label="Pago x combinado"><AgreedValueCell values={agreedValues} patientId={record.id} /></td>}
              <td data-label="Tipo de cirurgia">{getSurgeryTypeLabel(record.paciente.tipoCirurgia)}</td>
              <td data-label="Ações">
                <div className="row-actions billing-row-actions">
                  <IconButton className="billing-row-action" label={`Informações resumidas de ${record.patientName}`} title="Informações resumidas" onClick={() => props.onOpenSummary(record)}>
                    <FileText size={18} aria-hidden="true" /><span className="billing-row-action-text" aria-hidden="true">Resumo</span>
                  </IconButton>
                  <IconButton className="billing-row-action" label={`Visualizar faturamento de ${record.patientName}`} title="Visualizar faturamento" onClick={() => props.onOpenDetail(record)}>
                    <Eye size={18} aria-hidden="true" /><span className="billing-row-action-text" aria-hidden="true">Detalhes</span>
                  </IconButton>
                </div>
              </td>
            </tr>
          )) : (
            <tr><td colSpan={COLUMN_COUNT} className="empty-row">Nenhuma cirurgia encontrada para os filtros informados.</td></tr>
          )}
        </tbody>
      </table>
    </div>
    <div className="pagination-bar">
      <span>{props.visibleStart}-{props.visibleEnd} de {props.totalRecords}</span>
      <div className="pagination-actions">
        <IconButton label="Página anterior do faturamento" title="Página anterior" onClick={() => props.onPageChange((page) => Math.max(1, page - 1))} disabled={props.visiblePage === 1}>
          <ChevronLeft size={18} />
        </IconButton>
        <span className="page-indicator">Página {props.visiblePage} de {props.totalPages}</span>
        <IconButton label="Próxima página do faturamento" title="Próxima página" onClick={() => props.onPageChange((page) => Math.min(props.totalPages, page + 1))} disabled={props.visiblePage === props.totalPages}>
          <ChevronRight size={18} />
        </IconButton>
      </div>
    </div>
  </>;
}
