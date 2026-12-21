import { useState } from 'react';
import { CheckCircle2, ChevronDown, ClipboardList, Info, ReceiptText, TriangleAlert, Wallet } from 'lucide-react';
import { AlertMessage } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { BillingSummaryCard } from './BillingPageComponents';
import type { summarizeBillingRecords } from './billingUtils';

type BillingSummary = ReturnType<typeof summarizeBillingRecords>;

// Aviso de valores sem formato monetário. Celular: texto curto, o completo abre ao tocar.
export function BillingDataFormatAlert({ summary }: { summary: BillingSummary }) {
  const [alertExpanded, setAlertExpanded] = useState(false);
  if (summary.nonNumericPaymentCount === 0 && summary.nonNumericGlosaCount === 0) return null;
  return (
    <AlertMessage type="warning" icon={<TriangleAlert size={17} />}>
      <span className={`billing-data-alert ${alertExpanded ? 'is-expanded' : ''}`}>
        <span className="billing-data-alert-short">
          {pluralize(summary.nonNumericPaymentCount + summary.nonNumericGlosaCount, 'valor sem formato monetário', 'valores sem formato monetário')}.
        </span>
        <span className="billing-data-alert-full">
          {summary.nonNumericPaymentCount > 0 && `${pluralize(summary.nonNumericPaymentCount, 'registro tem', 'registros têm')} pagamento preenchido sem valor monetário estruturado. `}
          {summary.nonNumericGlosaCount > 0 && `${pluralize(summary.nonNumericGlosaCount, 'registro tem', 'registros têm')} glosa preenchida sem valor monetário estruturado.`}
        </span>
        <button type="button" className="billing-data-alert-toggle" aria-expanded={alertExpanded} onClick={() => setAlertExpanded((current) => !current)}>
          {alertExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}
        </button>
      </span>
    </AlertMessage>
  );
}

// Indicadores do faturamento. Celular: só Faturado e Líquido à vista; os outros abrem ao tocar.
export function BillingKpiGrid({ summary, pendingChecklistItems, onOpenChecklist }: {
  summary: BillingSummary;
  pendingChecklistItems: number;
  onOpenChecklist: () => void;
}) {
  const [showAllKpis, setShowAllKpis] = useState(false);
  return (
    <>
      <section id="billing-summary-grid" className={`billing-summary-grid ${showAllKpis ? '' : 'is-collapsed'}`} aria-label="Resumo financeiro" data-tour="billing-summary">
        <BillingSummaryCard
          title="Valor faturado"
          value={formatCurrency(summary.totalGrossAmount)}
          caption={pluralize(summary.totalRecords, 'cirurgia considerada', 'cirurgias consideradas')}
          tone="gross"
          icon={<Wallet size={18} />}
        />
        <BillingSummaryCard
          title="Valor líquido"
          value={formatCurrency(summary.totalNetAmount)}
          caption="Faturado menos glosas informadas"
          tone="net"
          icon={<ReceiptText size={18} />}
        />
        <BillingSummaryCard
          title="Glosas"
          value={formatCurrency(summary.totalGlosaAmount)}
          caption={pluralize(summary.glosaCasesCount, 'cirurgia com glosa', 'cirurgias com glosa')}
          tone="glosa"
          icon={<TriangleAlert size={18} />}
        />
        <BillingSummaryCard
          title="Cirurgias"
          value={String(summary.totalRecords)}
          caption={`${summary.particularCount} particulares · ${summary.convenioCount} convênio · ${summary.authorizationCount} com autorização · ${summary.attachmentCount} com anexos`}
          tone="records"
          icon={<ClipboardList size={18} />}
        />
        <BillingSummaryCard
          title="Pagamentos pendentes"
          value={String(summary.pendingCount)}
          caption={`${summary.paidCount} pagos · ${summary.missingAmountCount} sem valor informado`}
          tone="paid"
          icon={<CheckCircle2 size={18} />}
        />
        <BillingSummaryCard
          title="Checklist incompleto"
          value={`${summary.recordsWithPendingItems} de ${summary.totalRecords}`}
          caption={pluralize(pendingChecklistItems, 'item pendente', 'itens pendentes')}
          tone={summary.recordsWithPendingItems > 0 ? 'attention' : 'records'}
          icon={<Info size={18} />}
          onClick={onOpenChecklist}
          actionLabel="Ver motivos"
        />
      </section>
      <button type="button" className="billing-kpis-toggle" aria-expanded={showAllKpis} aria-controls="billing-summary-grid" onClick={() => setShowAllKpis((current) => !current)}>
        {showAllKpis ? 'Mostrar menos indicadores' : `Ver mais indicadores (${summary.recordsWithPendingItems > 0 ? 3 : 4})`}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
    </>
  );
}
