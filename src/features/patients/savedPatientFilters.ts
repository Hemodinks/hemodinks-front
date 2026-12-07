import type { PacienteFilters } from '../../appTypes';
import { hasPreferenceConsent } from '../../shared/privacy/consentStorage';

// Filtros salvos da lista de pacientes (#372). Uma única chave de preferência (apagada quando o consentimento de
// preferências é revogado), com os filtros separados por clínica e usuário. Sem o consentimento, valem só na sessão.
export const SAVED_PATIENT_FILTERS_KEY = 'hemodinks.patients.saved-filters';
export const MAX_SAVED_FILTERS = 10;
export const MAX_SAVED_FILTER_NAME = 40;
export type SavedPatientFilter = { name: string; filters: PacienteFilters };
type Store = Record<string, SavedPatientFilter[]>;

const memory: Store = {};

function readStore(): Store {
  if (!hasPreferenceConsent()) return memory;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SAVED_PATIENT_FILTERS_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Store : {};
  } catch {
    return {};
  }
}

function writeStore(store: Store) {
  if (!hasPreferenceConsent()) return;
  try { localStorage.setItem(SAVED_PATIENT_FILTERS_KEY, JSON.stringify(store)); } catch { /* armazenamento cheio ou bloqueado */ }
}

const isFilter = (value: unknown): value is SavedPatientFilter => Boolean(value) && typeof (value as SavedPatientFilter).name === 'string'
  && Boolean((value as SavedPatientFilter).filters) && typeof (value as SavedPatientFilter).filters === 'object';

export function readSavedPatientFilters(scope: string): SavedPatientFilter[] {
  const list = readStore()[scope];
  return Array.isArray(list) ? list.filter(isFilter).slice(0, MAX_SAVED_FILTERS) : [];
}

// Salvar com o mesmo nome substitui; a pendência de consolidação (atalho temporário) não é guardada.
export function savePatientFilter(scope: string, name: string, filters: PacienteFilters): SavedPatientFilter[] {
  const cleanName = name.trim().slice(0, MAX_SAVED_FILTER_NAME);
  if (!cleanName) return readSavedPatientFilters(scope);
  const { pendenciaDataConsolidacao: _pending, ...kept } = filters;
  const next = [{ name: cleanName, filters: { ...kept } }, ...readSavedPatientFilters(scope).filter(item => item.name !== cleanName)]
    .slice(0, MAX_SAVED_FILTERS);
  const store = readStore();
  store[scope] = next;
  writeStore(store);
  return next;
}

export function deletePatientFilter(scope: string, name: string): SavedPatientFilter[] {
  const next = readSavedPatientFilters(scope).filter(item => item.name !== name);
  const store = readStore();
  if (next.length) store[scope] = next; else delete store[scope];
  writeStore(store);
  return next;
}
