import { useState } from 'react';
import { Bookmark, BookmarkPlus, Trash2 } from 'lucide-react';
import type { PacienteFilters } from '../../appTypes';
import { Button, IconButton, SelectField, TextField } from '../../shared/components/ui';
import { hasPreferenceConsent } from '../../shared/privacy/consentStorage';
import './styles/saved-filters.css';
import { deletePatientFilter, MAX_SAVED_FILTER_NAME, readSavedPatientFilters, savePatientFilter } from './savedPatientFilters';

type Props = { scope: string; filters: PacienteFilters; onApply: (filters: PacienteFilters) => void };

// Aplicar, salvar e excluir combinações de filtros com nome (#372). A busca por texto não entra (pode ter nome de paciente).
export function PatientSavedFilters({ scope, filters, onApply }: Props) {
  const [saved, setSaved] = useState(() => readSavedPatientFilters(scope));
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const current = saved.find(item => item.name === selected);

  return <div className="patient-saved-filters" role="group" aria-label="Filtros salvos">
    <SelectField className="filter-field" label="Filtros salvos" value={selected} disabled={!saved.length}
      onChange={event => {
        const item = saved.find(entry => entry.name === event.target.value);
        setSelected(event.target.value);
        if (item) { onApply(item.filters); setMessage(`Filtro "${item.name}" aplicado.`); }
      }}>
      <option value="">{saved.length ? 'Escolha um filtro salvo' : 'Nenhum filtro salvo'}</option>
      {saved.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
    </SelectField>
    {current && <IconButton label={`Excluir o filtro salvo ${current.name}`} title="Excluir filtro salvo" tone="muted"
      onClick={() => { setSaved(deletePatientFilter(scope, current.name)); setSelected(''); setMessage(`Filtro "${current.name}" excluído.`); }}>
      <Trash2 size={17} aria-hidden="true" />
    </IconButton>}
    <form className="patient-saved-filters-new" onSubmit={event => {
      event.preventDefault();
      const next = savePatientFilter(scope, name, filters);
      setSaved(next);
      setSelected(name.trim().slice(0, MAX_SAVED_FILTER_NAME));
      setMessage(`Filtros atuais salvos como "${name.trim().slice(0, MAX_SAVED_FILTER_NAME)}".`);
      setName('');
    }}>
      <TextField className="filter-field" label="Salvar filtros atuais como" value={name} maxLength={MAX_SAVED_FILTER_NAME}
        placeholder="Ex.: Pendentes do mês" onValueChange={value => setName(value.slice(0, MAX_SAVED_FILTER_NAME))} />
      <Button type="submit" variant="ghost" disabled={!name.trim()}><BookmarkPlus size={17} aria-hidden="true" />Salvar</Button>
    </form>
    <p className="patient-saved-filters-hint" role="status">
      {message || (hasPreferenceConsent() ? <><Bookmark size={14} aria-hidden="true" /> Ficam salvos neste navegador.</>
        : 'Sem o consentimento de preferências, os filtros salvos valem só até sair do sistema.')}
    </p>
  </div>;
}
