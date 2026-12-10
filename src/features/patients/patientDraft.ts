import type { PacienteFormData } from '../../types';
import { emptyPacienteForm } from './patientUtils';

// Rascunho do "Novo paciente" (#371): só no sessionStorage desta aba (some ao fechar), separado por clínica e
// usuário, apagado ao salvar, cancelar ou sair. Foto e anexos não entram (arquivos não cabem no storage).
const PREFIX = 'hemodinks.patients.draft:';
// Campos preenchidos automaticamente ao abrir o formulário: sozinhos não contam como rascunho.
const DEFAULT_FIELDS = new Set<keyof PacienteFormData>(['medicoUserId', 'medico']);
const EXCLUDED_FIELDS = new Set<keyof PacienteFormData>(['fotoPerfil', 'dataAtendimentoOriginal']);

const keyOf = (scope: string) => `${PREFIX}${scope}`;

function storage() {
  try { return window.sessionStorage; } catch { return null; }
}

function toStorable(data: PacienteFormData) {
  return Object.fromEntries(Object.entries(data).filter(([field]) => !EXCLUDED_FIELDS.has(field as keyof PacienteFormData)));
}

export function hasPatientDraftContent(data: PacienteFormData) {
  return (Object.keys(emptyPacienteForm) as (keyof PacienteFormData)[]).some((field) => {
    if (DEFAULT_FIELDS.has(field) || EXCLUDED_FIELDS.has(field)) return false;
    return JSON.stringify(data[field] ?? null) !== JSON.stringify(emptyPacienteForm[field] ?? null);
  });
}

export function savePatientDraft(scope: string, data: PacienteFormData) {
  const store = storage();
  if (!store) return;
  try {
    if (hasPatientDraftContent(data)) store.setItem(keyOf(scope), JSON.stringify(toStorable(data)));
    else store.removeItem(keyOf(scope));
  } catch { /* Sem espaço ou storage desativado: o rascunho fica só na tela. */ }
}

export function loadPatientDraft(scope: string): PacienteFormData | null {
  const raw = (() => { try { return storage()?.getItem(keyOf(scope)) ?? null; } catch { return null; } })();
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const draft: PacienteFormData = { ...emptyPacienteForm };
    const target = draft as Record<string, unknown>;
    for (const [field, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!(field in emptyPacienteForm) || EXCLUDED_FIELDS.has(field as keyof PacienteFormData)) continue;
      const expected = emptyPacienteForm[field as keyof PacienteFormData];
      const matches = Array.isArray(expected) ? Array.isArray(value)
        : expected === null ? value === null || typeof value === 'number'
        : typeof value === typeof expected;
      if (matches) target[field] = value;
    }
    return hasPatientDraftContent(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function clearPatientDraft(scope: string) {
  try { storage()?.removeItem(keyOf(scope)); } catch { /* Storage desativado. */ }
}

// Ao sair: apaga o rascunho de qualquer usuário/clínica desta aba.
export function clearAllPatientDrafts() {
  const store = storage();
  if (!store) return;
  try {
    const keys = Array.from({ length: store.length }, (_, index) => store.key(index)).filter((key): key is string => Boolean(key?.startsWith(PREFIX)));
    keys.forEach((key) => store.removeItem(key));
  } catch { /* Storage desativado. */ }
}
