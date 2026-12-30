import { useSyncExternalStore } from 'react';
import { Activity, BarChart3, Handshake, History, Mail, Shield, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatterConstants';

// Seções de Opções: ficam no submenu "Opções" do menu principal (antes, num menu "Seções" dentro da página, que
// apertava o conteúdo). A seção fica no endereço (?aba=) para recarregar ou voltar sem perder o lugar.
export type OptionsSectionId = 'configuracoes' | 'convenios' | 'auditoria' | 'monitoramento' | 'seguranca' | 'envios' | 'sessoes' | 'uso';
// "Geral" e não "Clínica": não confundir com o item Clínicas do menu principal.
export type OptionsGroup = 'Geral' | 'Segurança e auditoria' | 'Plataforma';
// Escopo dito na tela, sem mudar a autorização (a API decide). Monitoramento e Eventos de segurança já dizem o escopo no painel.
export type OptionsScope = 'clinica' | 'global';
type Audience = 'todos' | 'administrativo' | 'superAdmin';

export type OptionsSection = {
  id: OptionsSectionId;
  label: string;
  title: string;
  group: OptionsGroup;
  scope?: OptionsScope;
  icon: LucideIcon;
  tint: string;
  audience: Audience;
};

export const OPTIONS_GROUPS: OptionsGroup[] = ['Geral', 'Segurança e auditoria', 'Plataforma'];
export const DEFAULT_OPTIONS_SECTION: OptionsSectionId = 'configuracoes';

// Monitoramento e Eventos de segurança só aparecem para Administrador e SuperAdministrador (a API já recusa os demais).
// Configurações é de todos os perfis com acesso a Opções (todos, menos Paciente); a auditoria de configurações é só de
// Administrador/SuperAdmin. Convênios (#541: valor combinado e preços; #515: dias para recurso de glosa) também, como o PUT da API.
// Cor de cada seção por token do Visual do sistema (uma por seção, claro e escuro), usada no submenu como as de Faturamento:
// fundo leve em "Cores padrão", ícone e filete em "Cores neutras". Nome curto no menu e o completo na dica (title).
export const OPTIONS_SECTIONS: OptionsSection[] = [
  { id: 'configuracoes', label: 'Configurações', title: 'Configurações', group: 'Geral', icon: SlidersHorizontal, tint: 'var(--teal)', audience: 'todos' },
  { id: 'convenios', label: 'Convênios', title: 'Convênios', group: 'Geral', scope: 'clinica', icon: Handshake, tint: 'var(--amber)', audience: 'administrativo' },
  { id: 'auditoria', label: 'Auditoria', title: 'Auditoria de configurações', group: 'Segurança e auditoria', scope: 'clinica', icon: History, tint: 'var(--hue-violet)', audience: 'administrativo' },
  { id: 'monitoramento', label: 'Monitoramento', title: 'Monitoramento', group: 'Segurança e auditoria', icon: Activity, tint: 'var(--hue-blue)', audience: 'administrativo' },
  { id: 'seguranca', label: 'Segurança', title: 'Eventos de segurança', group: 'Segurança e auditoria', icon: Shield, tint: 'var(--blood)', audience: 'administrativo' },
  // Log de envios (e-mails, avisos da agenda, push e WhatsApp) da clínica ativa: só Administrador/SuperAdmin, como a API.
  { id: 'envios', label: 'Envios', title: 'Envios de e-mail e notificações', group: 'Segurança e auditoria', scope: 'clinica', icon: Mail, tint: 'var(--hue-pink)', audience: 'administrativo' },
  { id: 'sessoes', label: 'Sessões', title: 'Sessões ativas', group: 'Plataforma', scope: 'global', icon: Users, tint: 'var(--hue-sky)', audience: 'superAdmin' },
  { id: 'uso', label: 'Uso do sistema', title: 'Uso do sistema', group: 'Plataforma', scope: 'global', icon: BarChart3, tint: 'var(--hue-indigo)', audience: 'superAdmin' },
];

export function getVisibleOptionsSections(perfilId: number): OptionsSection[] {
  const isSuperAdmin = perfilId === SUPER_ADMIN_PROFILE_ID;
  const isAdministrative = perfilId === ADMIN_PROFILE_ID || isSuperAdmin;
  return OPTIONS_SECTIONS.filter((section) => section.audience === 'todos'
    || (section.audience === 'administrativo' && isAdministrative)
    || (section.audience === 'superAdmin' && isSuperAdmin));
}

/** Seção pedida no endereço, se o perfil pode vê-la; senão, Configurações. */
export function resolveOptionsSection(search: string, perfilId: number): OptionsSectionId {
  const requested = new URLSearchParams(search).get('aba');
  return getVisibleOptionsSections(perfilId).find((section) => section.id === requested)?.id ?? DEFAULT_OPTIONS_SECTION;
}

export function optionsSectionSearch(id: OptionsSectionId): string {
  return id === DEFAULT_OPTIONS_SECTION ? '' : `?aba=${id}`;
}

export function groupOptionsSections(sections: OptionsSection[]) {
  return OPTIONS_GROUPS.map((group) => ({ group, sections: sections.filter((section) => section.group === group) }))
    .filter((item) => item.sections.length > 0);
}

// Falhas de envio nas últimas 24 h, para o selo de "Envios" no menu principal. Quem publica é a página de Opções, que já
// busca o resumo dos envios (nenhuma consulta a mais); ao sair da página o selo some, como antes.
let sendFailures24h = 0;
const listeners = new Set<() => void>();

export function publishSendFailures24h(value: number) {
  if (value === sendFailures24h) return;
  sendFailures24h = value;
  listeners.forEach((listener) => listener());
}

export function useSendFailures24h() {
  return useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    () => sendFailures24h,
    () => 0,
  );
}

export function sendFailuresLabel(title: string, failures: number) {
  return failures > 0 ? `${title}, ${failures} ${failures === 1 ? 'falha' : 'falhas'} nas últimas 24 horas` : title;
}
