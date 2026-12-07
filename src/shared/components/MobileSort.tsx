import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';
import { IconButton, SelectField } from './ui';

type Props = {
  sortBy: string; sortDirection: 'asc' | 'desc'; onSortChange: (field: string) => void;
  /** [valor, rótulo] na ordem do seletor. */
  options: [string, string][];
  className: string;
};

// Celular: o cabeçalho da tabela some nos cartões; "Ordenar por" e o botão de inverter a ordem ocupam o lugar dele
// (mesmo callback da tabela). O CSS de cada tela só o mostra em telas estreitas.
export function MobileSort({ sortBy, sortDirection, onSortChange, options, className }: Props) {
  const ascending = sortDirection === 'asc';
  return <div className={className}>
    <SelectField label="Ordenar por" value={sortBy} onChange={event => onSortChange(event.target.value)}>
      {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </SelectField>
    <IconButton label={ascending ? 'Ordem crescente. Inverter ordem' : 'Ordem decrescente. Inverter ordem'}
      title={ascending ? 'Crescente' : 'Decrescente'} onClick={() => onSortChange(sortBy)}>
      {ascending ? <ArrowUpNarrowWide size={18} aria-hidden="true" /> : <ArrowDownWideNarrow size={18} aria-hidden="true" />}
    </IconButton>
  </div>;
}
