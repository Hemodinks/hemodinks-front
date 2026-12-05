import { useState } from 'react';
import { CheckCircle2, ChevronDown, ClipboardList, Info, PackageSearch, ReceiptText, TriangleAlert, Wallet } from 'lucide-react';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { BillingSummaryCard } from '../billing/BillingPageComponents';
import type { ReportSummary } from './reportTypes';

// Mesmos nomes e legendas da Gestão de faturamento ("cirurgias", "Valor faturado"...), mais o indicador de OPME.
// Celular: só Faturado, Líquido e (com pendências) Checklist incompleto à vista; os demais em "Ver mais indicadores".
export function ReportsSummary({ summary, pendingItemsCount, onOpenChecklist }: { summary: ReportSummary; pendingItemsCount: number; onOpenChecklist: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const hiddenCount = summary.recordsWithPendingItems > 0 ? 4 : 5;
  return (<>
    <section id="reports-summary-grid" className={`billing-summary-grid reports-summary-grid ${showAll ? '' : 'is-collapsed'}`} aria-label="Indicadores dos relatórios" data-tour="reports-summary">
      <BillingSummaryCard title="Valor faturado" value={formatCurrency(summary.totalGrossAmount)} caption={pluralize(summary.totalRecords, 'cirurgia no período', 'cirurgias no período')} tone="gross" icon={<Wallet size={18} />} />
      <BillingSummaryCard title="Valor líquido" value={formatCurrency(summary.totalNetAmount)} caption="Faturado menos glosas informadas" tone="net" icon={<ReceiptText size={18} />} />
      <BillingSummaryCard title="Glosas" value={formatCurrency(summary.totalGlosaAmount)} caption={pluralize(summary.glosaCasesCount, 'cirurgia com glosa', 'cirurgias com glosa')} tone="glosa" icon={<TriangleAlert size={18} />} />
      <BillingSummaryCard title="Cirurgias" value={String(summary.totalRecords)} caption={`${summary.particularCount} particulares · ${summary.convenioCount} convênio · ${summary.attachmentCount} com anexos`} tone="records" icon={<ClipboardList size={18} />} />
      <BillingSummaryCard title="Pagamentos pendentes" value={String(summary.pendingCount)} caption={`${summary.paidCount} pagos · ${summary.missingAmountCount} sem valor informado`} tone="paid" icon={<CheckCircle2 size={18} />} />
      <BillingSummaryCard title="Checklist incompleto" value={`${summary.recordsWithPendingItems} de ${summary.totalRecords}`} caption={pluralize(pendingItemsCount, 'item pendente', 'itens pendentes')}
        tone={summary.recordsWithPendingItems > 0 ? 'attention' : 'records'} icon={<Info size={18} />} onClick={onOpenChecklist} actionLabel="Ver motivos" />
      <BillingSummaryCard title="OPME" value={String(summary.opmeCount)} caption={`${pluralize(summary.opmeCount, 'cirurgia', 'cirurgias')} com OPME informado`} tone="records" icon={<PackageSearch size={18} />} />
    </section>
    <button type="button" className="billing-kpis-toggle" aria-expanded={showAll} aria-controls="reports-summary-grid" onClick={() => setShowAll((current) => !current)}>
      {showAll ? 'Mostrar menos indicadores' : `Ver mais indicadores (${hiddenCount})`}
      <ChevronDown size={16} aria-hidden="true" />
    </button>
  </>);
}
