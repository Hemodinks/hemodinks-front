import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';
import { IconButton, SelectField } from '../../shared/components/ui';
import type { BillingSortField } from './billingPageUtils';

type Props = {
  sortBy: BillingSortField;
  sortDirection: 'asc' | 'desc';
  onSortChange: (field: BillingSortField) => void;
};

const options: [BillingSortField, string][] = [
  ['patient', 'Paciente'],
  ['doctor', 'Cirurgião'],
  ['status', 'Status'],
  ['paymentDate', 'Data do pagamento'],
];

// Celular: os cabeçalhos da tabela ficam fora da tela, então a ordenação vem por este seletor e pelo botão
// que inverte a ordem (mesmo callback da tabela, como em Pacientes).
export function BillingMobileSort({ sortBy, sortDirection, onSortChange }: Props) {
  const ascending = sortDirection === 'asc';
  return <div className="billing-mobile-sort">
    <SelectField label="Ordenar por" value={sortBy} onChange={(event) => onSortChange(event.target.value as BillingSortField)}>
      {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </SelectField>
    <IconButton label={ascending ? 'Ordem crescente. Inverter ordem' : 'Ordem decrescente. Inverter ordem'}
      title={ascending ? 'Crescente' : 'Decrescente'} onClick={() => onSortChange(sortBy)}>
      {ascending ? <ArrowUpNarrowWide size={18} aria-hidden="true" /> : <ArrowDownWideNarrow size={18} aria-hidden="true" />}
    </IconButton>
  </div>;
}
