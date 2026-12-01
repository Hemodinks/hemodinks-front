import { CheckCircle2, ClipboardList, Info, PackageSearch, ReceiptText, TriangleAlert, Wallet } from 'lucide-react';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { BillingSummaryCard } from '../billing/BillingPageComponents';
import type { ReportSummary } from './reportTypes';

// Mesmos nomes e legendas da Gestão de faturamento ("cirurgias", "Valor faturado"...), mais o indicador de OPME.
export function ReportsSummary({ summary, pendingItemsCount, onOpenChecklist }: { summary: ReportSummary; pendingItemsCount: number; onOpenChecklist: () => void }) {
  return (
    <section className="billing-summary-grid" aria-label="Indicadores dos relatórios" data-tour="reports-summary">
      <BillingSummaryCard title="Valor faturado" value={formatCurrency(summary.totalGrossAmount)} caption={pluralize(summary.totalRecords, 'cirurgia no período', 'cirurgias no período')} tone="gross" icon={<Wallet size={18} />} />
      <BillingSummaryCard title="Valor líquido" value={formatCurrency(summary.totalNetAmount)} caption="Faturado menos glosas informadas" tone="net" icon={<ReceiptText size={18} />} />
      <BillingSummaryCard title="Glosas" value={formatCurrency(summary.totalGlosaAmount)} caption={pluralize(summary.glosaCasesCount, 'cirurgia com glosa', 'cirurgias com glosa')} tone="glosa" icon={<TriangleAlert size={18} />} />
      <BillingSummaryCard title="Cirurgias" value={String(summary.totalRecords)} caption={`${summary.particularCount} particulares · ${summary.convenioCount} convênio · ${summary.attachmentCount} com anexos`} tone="records" icon={<ClipboardList size={18} />} />
      <BillingSummaryCard title="Pagamentos pendentes" value={String(summary.pendingCount)} caption={`${summary.paidCount} pagos · ${summary.missingAmountCount} sem valor informado`} tone="paid" icon={<CheckCircle2 size={18} />} />
      <BillingSummaryCard title="Checklist incompleto" value={`${summary.recordsWithPendingItems} de ${summary.totalRecords}`} caption={pluralize(pendingItemsCount, 'item pendente', 'itens pendentes')}
        tone={summary.recordsWithPendingItems > 0 ? 'attention' : 'records'} icon={<Info size={18} />} onClick={onOpenChecklist} actionLabel="Ver motivos" />
      <BillingSummaryCard title="OPME" value={String(summary.opmeCount)} caption={`${pluralize(summary.opmeCount, 'cirurgia', 'cirurgias')} com OPME informado`} tone="records" icon={<PackageSearch size={18} />} />
    </section>
  );
}
