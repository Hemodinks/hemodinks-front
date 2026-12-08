import { X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Modal } from '../../shared/components/Modal';
import { IconButton } from '../../shared/components/ui';
import { BillingChecklist } from './BillingPageComponents';
import type { BillingRecord } from './billingTypes';
import { pluralize } from '../../shared/utils/pluralize';

export const CHECKLIST_COUNT_DESCRIPTION = 'Quantidade de itens cadastrais, documentais ou operacionais do checklist; não representa atendimentos ou pagamentos em aberto.';

export function BillingPendingItemsModal({ records, individual = false, onClose }: {
  records: BillingRecord[];
  individual?: boolean;
  onClose: () => void;
}) {
  const pendingRecords = records.filter((record) => record.pendingChecklistItems > 0);
  // Dados do atendimento num bloco (status como selo, igual à tabela) e os itens em aberto em grade abaixo.
  const renderRecord = (record: BillingRecord) => {
    const openItems = record.billingChecklist.filter((item) => item.status !== 'ok');
    return (
      <>
        <div className="billing-pending-facts">
          <p className="billing-pending-meta">Atendimento #{record.id} · {record.surgeryDateLabel} · {record.hospitalName}</p>
          <p className="billing-pending-status">
            <span>Status financeiro:</span>
            <strong className={`status-pill ${record.status === 'paid' ? 'ok' : record.status === 'pending' ? 'warning' : 'inactive'}`}>{record.statusLabel}</strong>
            <span>{record.status === 'paid'
              ? 'Pagamentos pendentes: 0'
              : record.status === 'pending' ? 'Pagamento pendente de quitação declarada' : 'Sem valor informado; quitação não declarada'}</span>
          </p>
        </div>
        {openItems.length > 0 && <h4 className="billing-pending-items-title">{pluralize(openItems.length, 'item em aberto', 'itens em aberto')}</h4>}
        <BillingChecklist items={openItems} />
        {!record.pendingChecklistItems && <p>Nenhuma pendência encontrada no checklist.</p>}
      </>
    );
  };
  return createPortal(
    <Modal titleId="billing-pending-title" descriptionId="billing-pending-description" className="billing-pending-modal" backdropClassName="billing-pending-backdrop" onClose={onClose}>
      <div className="billing-pending-header">
        <div className="panel-title">
          <h2 id="billing-pending-title">Itens pendentes do checklist</h2>
          <IconButton label="Fechar itens pendentes do checklist" title="Fechar" onClick={onClose}><X size={18} /></IconButton>
        </div>
        <p id="billing-pending-description" className="billing-pending-intro">{CHECKLIST_COUNT_DESCRIPTION}</p>
      </div>
      <div className="billing-pending-body">
        {individual ? records.map((record) => (
          <section key={record.id} className="billing-pending-section" aria-label={`Checklist de ${record.patientName}`}>
            <h3>{record.patientName}</h3>{renderRecord(record)}
          </section>
        )) : <>
          <p>{pendingRecords.length} atendimento(s) com checklist incompleto no filtro atual. Abra um atendimento para ver os motivos.</p>
          {pendingRecords.map((record) => (
            <details key={record.id} className="billing-pending-record">
              <summary tabIndex={0}>{record.patientName} · #{record.id} · {record.pendingChecklistItems} itens pendentes do checklist</summary>
              {renderRecord(record)}
            </details>
          ))}
          {!pendingRecords.length && <p>Nenhuma pendência encontrada no checklist.</p>}
        </>}
      </div>
    </Modal>, document.body,
  );
}
