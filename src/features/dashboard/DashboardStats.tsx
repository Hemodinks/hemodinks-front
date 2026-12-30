import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

type Stat = { label: string; value: number; icon: LucideIcon; color: string; detail?: string; onOpen?: () => void; openLabel?: string };
export function DashboardStats({ items, loading, available }: { items: Stat[]; loading: boolean; available: boolean }) {
  if (!items.length) return null;
  return <section className="dashboard-stats" data-tour="dashboard-stats" aria-label="Indicadores da clínica" aria-busy={loading}>
    {items.map(({ label, value, detail, color, icon: Icon, onOpen, openLabel }) => {
      const content = <>
        <Icon size={20} aria-hidden="true" />
        <span>{label}</span>
        {loading ? <span className="dashboard-skeleton" role="status" aria-label="Carregando indicador" />
          : <strong>{available ? value.toLocaleString('pt-BR') : <span role="status" aria-label="Indicador indisponível">—</span>}</strong>}
        {detail && available && !loading && <small className="dashboard-stat-detail">{detail}</small>}
      </>;
      const style = { '--stat-color': color } as CSSProperties;
      // Com destino, o card é o atalho (antes repetido em "Pendências"); o nome acessível diz para onde vai.
      return onOpen
        ? <button type="button" className="dashboard-stat dashboard-stat-action" key={label} style={style} onClick={onOpen} title={openLabel}>{content}</button>
        : <div className="dashboard-stat" key={label} style={style}>{content}</div>;
    })}
  </section>;
}
