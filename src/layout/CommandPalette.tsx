import { useEffect, useId, useMemo, useState, type KeyboardEvent } from 'react';
import { Search, UserRound } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { getPacientes } from '../services';
import type { Paciente } from '../types';
import { Modal } from '../shared/components/Modal';
import { formatPersonName } from '../shared/utils/formatters';
import './styles/command-palette.css';
import { trackUsage } from '../features/usage/usageTracker';

export type CommandPaletteModule = { id: string; label: string; icon: LucideIcon; onOpen: () => void };
type Props = {
  token: string;
  modules: CommandPaletteModule[];
  /** Ausente quando o perfil não acessa Pacientes: a busca fica só nos módulos. */
  onOpenPatient?: (id: number) => void;
  onClose: () => void;
};
type Option = { key: string; label: string; detail?: string; icon: LucideIcon; run: () => void };
type PatientState = { term: string; items: Paciente[]; failed: boolean };

const MIN_PATIENT_TERM = 2;
const PATIENT_LIMIT = 6;
const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const formatDay = (value?: string | null) => value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10).split('-').reverse().join('/') : '';

// Busca rápida (Ctrl+K / ⌘K): módulos que o perfil já vê no menu e, para quem acessa Pacientes, busca por nome
// na mesma API da lista (mesmo escopo e permissões). Padrão combobox + listbox: setas, Enter e Esc (#372).
export function CommandPalette({ token, modules, onOpenPatient, onClose }: Props) {
  const ids = useId();
  // Uso do sistema: a paleta monta ao abrir.
  useEffect(() => { trackUsage('acao:paleta-comandos'); }, []);
  const [term, setTerm] = useState('');
  const [active, setActive] = useState(0);
  const [patients, setPatients] = useState<PatientState>({ term: '', items: [], failed: false });
  const query = term.trim();
  const searchPatients = Boolean(onOpenPatient) && query.length >= MIN_PATIENT_TERM;

  useEffect(() => {
    if (!searchPatients) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      getPacientes(token, { search: query, page: 1, pageSize: PATIENT_LIMIT })
        .then(result => { if (alive) setPatients({ term: query, items: Array.isArray(result?.items) ? result.items.slice(0, PATIENT_LIMIT) : [], failed: false }); })
        .catch(() => { if (alive) setPatients({ term: query, items: [], failed: true }); });
    }, 250);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [query, searchPatients, token]);

  const close = (run: () => void) => { onClose(); run(); };
  const options = useMemo<Option[]>(() => {
    const needle = normalize(query);
    const moduleOptions = modules.filter(module => !needle || normalize(module.label).includes(needle))
      .map(module => ({ key: `m-${module.id}`, label: module.label, detail: 'Ir para', icon: module.icon, run: module.onOpen }));
    const patientOptions = searchPatients && onOpenPatient && patients.term === query ? patients.items.map(patient => ({
      key: `p-${patient.id}`, label: formatPersonName(patient.nomePaciente), icon: UserRound,
      detail: ['Paciente', formatDay(patient.data), patient.procedimento].filter(Boolean).join(' · '),
      run: () => onOpenPatient(patient.id),
    })) : [];
    return [...moduleOptions, ...patientOptions];
  }, [modules, onOpenPatient, patients, query, searchPatients]);

  const current = Math.min(active, Math.max(options.length - 1, 0));
  const listId = `${ids}-list`;
  const optionId = (index: number) => `${ids}-opt-${index}`;
  const waiting = searchPatients && patients.term !== query;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!options.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current + step + options.length) % options.length);
    } else if (event.key === 'Enter' && options[current]) {
      event.preventDefault();
      close(options[current].run);
    }
  };

  return <Modal titleId={`${ids}-title`} className="command-palette" backdropClassName="command-palette-backdrop" onClose={onClose}>
    <h2 id={`${ids}-title`} className="sr-only">Busca rápida</h2>
    <div className="command-palette-input">
      <Search size={18} aria-hidden="true" />
      <input type="text" role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
        aria-activedescendant={options.length ? optionId(current) : undefined}
        aria-label={onOpenPatient ? 'Buscar módulo ou paciente' : 'Buscar módulo'}
        placeholder={onOpenPatient ? 'Ir para módulo ou buscar paciente pelo nome…' : 'Ir para módulo…'}
        value={term} onChange={event => { setTerm(event.target.value); setActive(0); }} onKeyDown={onKeyDown} autoComplete="off" spellCheck={false} />
      <kbd>Esc</kbd>
    </div>
    <ul id={listId} role="listbox" aria-label="Resultados" className="command-palette-list">
      {options.map((option, index) => {
        const Icon = option.icon;
        // Teclado fica no combobox (setas + Enter via aria-activedescendant); o clique é o atalho do mouse.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events
        return <li key={option.key} id={optionId(index)} role="option" aria-selected={index === current}
          className={index === current ? 'is-active' : undefined}
          onMouseMove={() => { if (index !== current) setActive(index); }}
          onMouseDown={event => event.preventDefault()} onClick={() => close(option.run)}>
          <Icon size={18} aria-hidden="true" />
          <span className="command-palette-label">{option.label}</span>
          {option.detail && <small>{option.detail}</small>}
        </li>;
      })}
    </ul>
    <p className="command-palette-status" role="status">
      {waiting ? 'Buscando pacientes…'
        : searchPatients && patients.failed ? 'Não foi possível buscar pacientes agora.'
        : !options.length ? 'Nada encontrado.'
        : onOpenPatient && query.length < MIN_PATIENT_TERM ? 'Digite ao menos 2 letras para buscar pacientes.'
        : `${options.length} ${options.length === 1 ? 'resultado' : 'resultados'}`}
    </p>
  </Modal>;
}
