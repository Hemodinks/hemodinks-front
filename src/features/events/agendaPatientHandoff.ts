// "Agendar na agenda" a partir da ficha do paciente (#461): o paciente passa em memória (sem nome na URL,
// histórico ou logs) e a agenda abre o cadastro já vinculado. Lido uma única vez.
export type AgendaPatientHandoff = { id: number; nome: string; procedimento?: string | null };

let pending: AgendaPatientHandoff | null = null;

export function setPendingAgendaPatient(patient: AgendaPatientHandoff) { pending = patient; }

// Leitura sem apagar (o StrictMode chama inicializadores de estado duas vezes); a agenda apaga depois de montar.
export function peekPendingAgendaPatient() { return pending; }

export function clearPendingAgendaPatient() { pending = null; }
