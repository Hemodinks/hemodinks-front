import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';
import { IconButton, SelectField } from '../../shared/components/ui';

type Props = { sortBy: string; sortDirection: 'asc' | 'desc'; onSortChange: (field: string) => void };
const options: [string, string][] = [['recent', 'Mais recentes'], ['nome', 'Nome'], ['perfil', 'Perfil']];

// Celular: o cabeçalho da tabela some nos cartões; "Ordenar por" e o botão de inverter a ordem ocupam o lugar dele
// (mesmo callback da tabela, como em Pacientes).
export function UserMobileSort({ sortBy, sortDirection, onSortChange }: Props) {
  const ascending = sortDirection === 'asc';
  return <div className="users-mobile-sort">
    <SelectField label="Ordenar por" value={sortBy} onChange={event => onSortChange(event.target.value)}>
      {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </SelectField>
    <IconButton label={ascending ? 'Ordem crescente. Inverter ordem' : 'Ordem decrescente. Inverter ordem'}
      title={ascending ? 'Crescente' : 'Decrescente'} onClick={() => onSortChange(sortBy)}>
      {ascending ? <ArrowUpNarrowWide size={18} aria-hidden="true" /> : <ArrowDownWideNarrow size={18} aria-hidden="true" />}
    </IconButton>
  </div>;
}
