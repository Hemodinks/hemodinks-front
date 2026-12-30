import { AlarmClock, ArrowRight, TriangleAlert } from 'lucide-react';
import type { DashboardSurgicalBilling } from '../../types';
import { toDisplayDate } from '../../shared/utils/dateFormatters';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';

type Props = {
  recursos: DashboardSurgicalBilling['recursosGlosa'];
  /** Sem acesso a pacientes a lista só informa, sem abrir o cadastro. */
  onOpenPatient?: (pacienteId: number) => void;
};

// #515: recursos de glosa sem envio registrado, vencidos ou vencendo em até 7 dias (mais urgentes primeiro, pela API).
// Vencido ou não aparece em texto e ícone, nunca só pela cor.
export function DashboardGlosaDeadlines({ recursos, onOpenPatient }: Props) {
  if (!recursos.itens.length) return null;
  const resumo = [
    recursos.vencidos > 0 && pluralize(recursos.vencidos, 'vencido', 'vencidos'),
    recursos.aVencer > 0 && `${pluralize(recursos.aVencer, 'vencendo', 'vencendo')} em até 7 dias`,
  ].filter(Boolean).join(' · ');

  return <section className="dashboard-section dashboard-pending-section" aria-labelledby="dashboard-glosa-title">
    <h3 id="dashboard-glosa-title"><AlarmClock size={21} aria-hidden="true" />Prazos de recurso de glosa</h3>
    <p className="dashboard-glosa-summary">{resumo}</p>
    <div className="dashboard-pending">
      <ul>{recursos.itens.map((item) => {
        const Icon = item.vencido ? TriangleAlert : AlarmClock;
        const prazo = toDisplayDate(item.prazoRecursoGlosa);
        const label = [
          item.nomePaciente,
          item.convenio,
          item.valorGlosa != null ? formatCurrency(item.valorGlosa) : null,
          item.vencido ? `Venceu em ${prazo}` : `Vence em ${prazo}`,
        ].filter(Boolean).join(' · ');
        const content = <><Icon size={20} aria-hidden="true" /><span>{label}</span></>;
        return <li key={item.pacienteId}>
          {onOpenPatient
            ? <button type="button" onClick={() => onOpenPatient(item.pacienteId)}>{content}<ArrowRight size={18} aria-hidden="true" /></button>
            : <div className="dashboard-pending-item">{content}</div>}
        </li>;
      })}</ul>
    </div>
  </section>;
}
