import { useMemo, useState } from 'react';
import type { IndicadorConvenio } from '../../services';
import { SortableTableHeader } from '../../shared/components/SortableTableHeader';
import { pluralize } from '../../shared/utils/pluralize';
import { ToneDot } from '../../shared/components/indicatorTone/ToneBadge';
import { toneForDays, toneForGlosa } from '../../shared/components/indicatorTone/indicatorTone';

type SortField = 'convenio' | 'cirurgias' | 'valorFaturado' | 'valorGlosado' | 'taxaGlosa' | 'diasMediosConsolidacaoRecebimento';
type Props = { convenios: IndicadorConvenio[] };

export const WORST_GLOSA_COUNT = 3;
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = (value: number | null) => value == null ? '—' : value.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const days = (value: number | null) => value == null ? '—' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${value === 1 ? 'dia' : 'dias'}`;
const key = (item: IndicadorConvenio) => `${item.convenioId ?? 'texto'}-${item.convenio}`;

// #517: indicadores da #462 quebrados por convênio, com ordenação e destaque (texto, não só cor) para os 3 de
// maior taxa de glosa. Valores nulos ficam sempre no fim, em qualquer direção.
export function DashboardInsurerIndicators({ convenios }: Props) {
  const [sort, setSort] = useState<{ field: SortField; direction: 'asc' | 'desc' }>({ field: 'valorFaturado', direction: 'desc' });
  const worst = useMemo(() => new Set(convenios
    .filter(item => (item.taxaGlosa ?? 0) > 0)
    .sort((a, b) => (b.taxaGlosa ?? 0) - (a.taxaGlosa ?? 0) || b.valorGlosado - a.valorGlosado)
    .slice(0, WORST_GLOSA_COUNT)
    .map(key)), [convenios]);
  const rows = useMemo(() => [...convenios].sort((a, b) => {
    const left = a[sort.field];
    const right = b[sort.field];
    if (left == null || right == null) return left == null ? (right == null ? 0 : 1) : -1;
    const order = typeof left === 'string'
      ? left.localeCompare(String(right), 'pt-BR', { sensitivity: 'base' })
      : left - Number(right);
    return sort.direction === 'asc' ? order : -order;
  }), [convenios, sort]);

  if (convenios.length === 0) return null;
  const changeSort = (field: SortField) => setSort(current => ({
    field,
    direction: current.field === field ? (current.direction === 'desc' ? 'asc' : 'desc') : (field === 'convenio' ? 'asc' : 'desc'),
  }));
  const header = (field: SortField, label: string) => <SortableTableHeader field={field} label={label}
    activeField={sort.field} direction={sort.direction} onSortChange={changeSort} />;

  return <div className="dashboard-insurers">
    <h4 id="dashboard-insurers-title">Por convênio</h4>
    {/* Rolagem horizontal no celular: a região precisa receber foco pelo teclado. */}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="dashboard-insurers-table" role="region" aria-labelledby="dashboard-insurers-title" tabIndex={0}>
      <table>
        <thead><tr>
          {header('convenio', 'Convênio')}
          {header('cirurgias', 'Cirurgias')}
          {header('valorFaturado', 'Faturado')}
          {header('valorGlosado', 'Glosado')}
          {header('taxaGlosa', 'Taxa de glosa')}
          {header('diasMediosConsolidacaoRecebimento', 'Até receber')}
        </tr></thead>
        <tbody>
          {rows.map(item => {
            const isWorst = worst.has(key(item));
            return <tr key={key(item)} className={isWorst ? 'is-worst' : undefined}>
              <th scope="row">{item.convenio}{isWorst && <span className="dashboard-insurers-badge">Maior glosa</span>}</th>
              <td data-label="Cirurgias">{item.cirurgias.toLocaleString('pt-BR')}</td>
              <td data-label="Faturado">{money(item.valorFaturado)}</td>
              <td data-label="Glosado">{money(item.valorGlosado)}</td>
              <td data-label="Taxa de glosa"><ToneDot tone={toneForGlosa(item.taxaGlosa)} />{percent(item.taxaGlosa)}</td>
              <td data-label="Até receber" title={item.amostraConsolidacaoRecebimento ? `Média de ${pluralize(item.amostraConsolidacaoRecebimento, 'cirurgia paga', 'cirurgias pagas')}` : undefined}>
                <ToneDot tone={toneForDays(item.diasMediosConsolidacaoRecebimento)} />{days(item.diasMediosConsolidacaoRecebimento)}
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <ul className="tone-legend" aria-label="Legenda das cores">
      <li><ToneDot tone="good" />Glosa até 3% · até 30 dias</li>
      <li><ToneDot tone="average" />Glosa até 7% · 31 a 60 dias</li>
      <li><ToneDot tone="bad" />Acima disso</li>
    </ul>
  </div>;
}
