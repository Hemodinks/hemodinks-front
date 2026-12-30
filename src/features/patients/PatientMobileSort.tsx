import { ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-react';
import { IconButton, SelectField } from '../../shared/components/ui';
import type { PatientListProps } from './patientListTypes';

type Props = Pick<PatientListProps, 'sortBy' | 'sortDirection' | 'onSortChange'>;

const options: [string, string][] = [
  ['cadastro', 'Ordem de cadastro'],
  ['nome', 'Paciente'],
  ['data', 'Data da solicitação'],
  ['dataAtendimento', 'Data da consolidação'],
  ['medico', 'Cirurgião'],
  ['status', 'Status do pagamento'],
];

// Celular: um seletor "Ordenar por" e um botão que inverte a ordem, no lugar dos cabeçalhos da tabela
// (que viravam botões soltos acima dos cartões). Mesma ordenação e mesmo callback da tabela.
export function PatientMobileSort({ sortBy, sortDirection, onSortChange }: Props) {
  const ascending = sortDirection === 'asc';
  return <div className="patient-mobile-sort">
    <SelectField label="Ordenar por" value={sortBy} onChange={event => { if (event.target.value) onSortChange(event.target.value); }}>
      {!sortBy && <option value="">Mais recentes</option>}
      {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </SelectField>
    <IconButton label={ascending ? 'Ordem crescente. Inverter ordem' : 'Ordem decrescente. Inverter ordem'}
      title={ascending ? 'Crescente' : 'Decrescente'} onClick={() => onSortChange(sortBy)} disabled={!sortBy}>
      {ascending ? <ArrowUpNarrowWide size={18} aria-hidden="true" /> : <ArrowDownWideNarrow size={18} aria-hidden="true" />}
    </IconButton>
  </div>;
}
