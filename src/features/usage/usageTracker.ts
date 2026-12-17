import type { AppView, ModuleMode } from '../../appTypes';
import { sendUsageEvents, type UsageEvent, type UsageKey } from '../../services';
import { setUsageSignalListener } from '../../services/usageSignal';

// Uso do sistema: junta telas abertas e ações em memória e envia em lote (no máximo a cada 30 s, ou quando a aba
// fica oculta). Só a chave do catálogo sai do navegador: nada de id de registro, filtro ou dado de paciente.
// Falhas não são exibidas nem repetidas; depois de algumas seguidas, o envio para até a próxima sessão.
export const USAGE_FLUSH_INTERVAL_MS = 30_000;
const MAX_EVENTS_PER_BATCH = 40;
const MAX_QUANTITY = 50;
const MAX_CONSECUTIVE_FAILURES = 3;
// Remontagens (StrictMode, troca de modo sem trocar de tela) não contam a mesma tela duas vezes seguidas.
const SAME_SCREEN_DEDUP_MS = 2_000;

type TokenProvider = () => string | null;

let tokenProvider: TokenProvider | null = null;
let pending = new Map<UsageKey, number>();
let timer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;
let lastScreen: { key: UsageKey; at: number } | null = null;
let listening = false;

function onVisibilityChange() {
  if (document.visibilityState === 'hidden') void flushUsage();
}

export function configureUsageTracking(provider: TokenProvider | null) {
  tokenProvider = provider;
  failures = 0;
  lastScreen = null;
  if (!provider) {
    pending = new Map();
    if (timer) clearTimeout(timer);
    timer = null;
  }
  if (typeof document !== 'undefined' && provider && !listening) {
    document.addEventListener('visibilitychange', onVisibilityChange);
    listening = true;
  } else if (typeof document !== 'undefined' && !provider && listening) {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    listening = false;
  }
}

// Encerra a contagem da sessão atual: o que estava anotado sai num último envio e o estado é limpo na hora
// (síncrono). Assim uma nova configuração logo em seguida (remontagem, troca de clínica) não é desfeita depois.
export function stopUsageTracking() {
  const token = tokenProvider?.();
  const eventos: UsageEvent[] = [...pending].slice(0, MAX_EVENTS_PER_BATCH).map(([chave, quantidade]) => ({ chave, quantidade }));
  configureUsageTracking(null);
  if (token && eventos.length > 0) sendUsageEvents(eventos, token).catch(() => undefined);
}

export function trackUsage(key: UsageKey) {
  if (!tokenProvider || failures >= MAX_CONSECUTIVE_FAILURES) return;
  pending.set(key, Math.min(MAX_QUANTITY, (pending.get(key) ?? 0) + 1));
  if (!timer) timer = setTimeout(() => { timer = null; void flushUsage(); }, USAGE_FLUSH_INTERVAL_MS);
}

export function trackScreen(key: UsageKey | null, now = Date.now()) {
  if (!key) return;
  if (lastScreen?.key === key && now - lastScreen.at < SAME_SCREEN_DEDUP_MS) return;
  lastScreen = { key, at: now };
  trackUsage(key);
}

export async function flushUsage() {
  const token = tokenProvider?.();
  if (!token || pending.size === 0) return;
  if (timer) { clearTimeout(timer); timer = null; }
  const eventos: UsageEvent[] = [...pending].slice(0, MAX_EVENTS_PER_BATCH).map(([chave, quantidade]) => ({ chave, quantidade }));
  eventos.forEach((item) => pending.delete(item.chave));
  try {
    await sendUsageEvents(eventos, token);
    failures = 0;
  } catch {
    failures += 1;
  }
  if (pending.size > 0 && failures < MAX_CONSECUTIVE_FAILURES && !timer)
    timer = setTimeout(() => { timer = null; void flushUsage(); }, USAGE_FLUSH_INTERVAL_MS);
}

// Salvamentos de paciente, usuário, grupo médico e evento da agenda: os serviços avisam depois da resposta de sucesso.
setUsageSignalListener((key) => trackUsage(key));

// Telas do menu. Opções conta por aba (OptionsPage), por isso fica de fora aqui.
export function screenUsageKey(view: AppView, mode: ModuleMode): UsageKey | null {
  const form = mode === 'form';
  switch (view) {
    case 'dashboard': return 'tela:painel-inicial';
    case 'users': return form ? 'tela:usuarios-formulario' : 'tela:usuarios';
    case 'profile': return 'tela:meu-cadastro';
    case 'patients': return form ? 'tela:pacientes-formulario' : 'tela:pacientes';
    case 'patientAudit': return 'tela:auditoria-pacientes';
    case 'billing': return 'tela:faturamento-medico';
    case 'billingHistory': return 'tela:historico-faturamento';
    case 'reports': return 'tela:relatorios';
    case 'tutorials': return 'tela:tutoriais';
    case 'medicalGroups': return form ? 'tela:grupos-medicos-formulario' : 'tela:grupos-medicos';
    case 'agenda': return 'tela:agenda';
    case 'clinics': return 'tela:clinicas';
    case 'settings': return null;
    default: return null;
  }
}
