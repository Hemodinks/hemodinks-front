import { ArrowRight, ClipboardCheck } from 'lucide-react';
import type { DashboardPendenciaTipo, DashboardSurgeryReadiness as Readiness } from '../../types';
import { pluralize } from '../../shared/utils/pluralize';

type Props = {
  readiness: Readiness;
  /** Sem acesso a pacientes a lista só informa, sem abrir a ficha. */
  onOpenPatient?: (pacienteId: number) => void;
};

const LABELS: Record<DashboardPendenciaTipo, string> = { Guia: 'sem guia', Opme: 'sem OPME', Documento: 'sem documento' };
const dateTime = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const dateOnly = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

// Dia inteiro chega como data civil (sem fuso): monta a data local para não trocar de dia no fuso do navegador.
function formatWhen(value: string, diaInteiro: boolean) {
  if (diaInteiro) {
    const [year, month, day] = value.split('T')[0].split('-').map(Number);
    return dateOnly.format(new Date(year, month - 1, day));
  }
  const date = new Date(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`);
  return dateTime.format(date);
}

// #519: cirurgias da agenda nos próximos dias com guia, OPME ou documento faltando (mais próxima primeiro).
export function DashboardSurgeryReadiness({ readiness, onOpenPatient }: Props) {
  if (!readiness.itens.length) return null;
  const extra = readiness.total - readiness.itens.length;

  return <section className="dashboard-section dashboard-pending-section" aria-labelledby="dashboard-readiness-title">
    <h3 id="dashboard-readiness-title"><ClipboardCheck size={21} aria-hidden="true" />Antes da cirurgia</h3>
    <p className="dashboard-glosa-summary">
      {pluralize(readiness.total, 'cirurgia', 'cirurgias')} dos próximos {readiness.dias} dias com pendência
      {extra > 0 ? ` (mostrando ${readiness.itens.length})` : ''}
    </p>
    <div className="dashboard-pending">
      <ul>{readiness.itens.map((item) => {
        const label = [item.nomePaciente, formatWhen(item.dataCirurgia, item.diaInteiro), item.pendencias.map((tipo) => LABELS[tipo] ?? tipo).join(', ')]
          .join(' · ');
        const content = <><ClipboardCheck size={20} aria-hidden="true" /><span>{label}</span></>;
        return <li key={item.eventId}>
          {onOpenPatient
            ? <button type="button" onClick={() => onOpenPatient(item.pacienteId)}>{content}<ArrowRight size={18} aria-hidden="true" /></button>
            : <div className="dashboard-pending-item">{content}</div>}
        </li>;
      })}</ul>
    </div>
  </section>;
}
