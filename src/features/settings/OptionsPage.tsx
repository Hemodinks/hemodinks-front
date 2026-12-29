import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { IdentityChangedHandler } from '../../shared/identityChange';
import { Activity, BarChart3, Handshake, History, Mail, Shield, SlidersHorizontal, Users } from 'lucide-react';
import type { Theme } from '../../appTypes';
import type { AuthSession } from '../../types';
import { MonitoringPage } from './MonitoringPage';
import { SystemSettingsPage } from './SystemSettingsPage';
import { SecurityMonitoringPanel } from './SecurityMonitoringPanel';
import { SendLogPanel } from './SendLogPanel';
import { ActiveSessionsPanel } from './ActiveSessionsPanel';
import { SettingsAuditPanel } from './SettingsAuditPanel';
import { AgreedValueSettingsPanel } from './AgreedValueSettingsPanel';
import { AppealTextsPanel } from './AppealTextsPanel';
import { ConvenioRulesPanel } from './ConvenioRulesPanel';
import { SystemUsagePanel } from './SystemUsagePanel';
import { trackScreen } from '../usage/usageTracker';
import { getResumoRegistrosEnvio, type ResumoRegistrosEnvio, type UsageKey } from '../../services';
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatterConstants';
import './settings.css';
import './options-layout.css';

type OptionsPageProps = {
  session: AuthSession;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onPasswordChanged: IdentityChangedHandler;
  // Nome da clínica no cabeçalho da planilha de uso do sistema.
  companyName?: string;
};

type OptionsSection = 'configuracoes' | 'convenios' | 'auditoria' | 'monitoramento' | 'seguranca' | 'envios' | 'sessoes' | 'uso';
// "Geral" e não "Clínica": não confundir com o item Clínicas do menu principal.
type OptionsGroup = 'Geral' | 'Segurança e auditoria' | 'Plataforma';
// Escopo dito na tela, sem mudar a autorização (a API decide). Monitoramento e Eventos de segurança já dizem o escopo no painel.
type OptionsScope = 'clinica' | 'global';
const GROUPS: OptionsGroup[] = ['Geral', 'Segurança e auditoria', 'Plataforma'];
const SCOPE_TEXT: Record<OptionsScope, string> = {
  clinica: 'Mostra só a clínica atual.',
  global: 'Visão global: inclui todas as clínicas da plataforma.',
};

// Uso do sistema: cada aba de Opções conta como uma tela.
const SECTION_USAGE: Record<OptionsSection, UsageKey> = {
  configuracoes: 'tela:opcoes-configuracoes', convenios: 'tela:opcoes-convenios', auditoria: 'tela:opcoes-auditoria',
  monitoramento: 'tela:opcoes-monitoramento', seguranca: 'tela:opcoes-seguranca', envios: 'tela:opcoes-envios', sessoes: 'tela:opcoes-sessoes',
  uso: 'tela:opcoes-uso-sistema',
};

// Seções num menu lateral agrupado (no celular, no topo; antes três fileiras de abas). A aba fica no endereço (?aba=) para recarregar
// ou voltar sem perder o lugar. Monitoramento e Eventos de segurança só aparecem para Administrador e
// SuperAdministrador (a API já recusa os demais; antes a aba aparecia e mostrava só um erro). Configurações é de todos
// os perfis com acesso a Opções (todos, menos Paciente); a auditoria de configurações é só de Administrador/SuperAdmin.
// Convênios (#541: valor combinado e preços; #515: dias para recurso de glosa) também é só de Administrador/SuperAdmin, como o PUT da API.
export function OptionsPage(props: OptionsPageProps) {
  const isSuperAdmin = props.session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const isAdministrative = props.session.user.perfilId === ADMIN_PROFILE_ID || isSuperAdmin;
  // Cor de cada aba por token do Visual do sistema (mesmo padrão das abas do Histórico).
  // Nome curto na aba e o completo na dica (title), agrupados por assunto.
  const tabs: Array<{ id: OptionsSection; label: string; title: string; group: OptionsGroup; scope?: OptionsScope; icon: ReactNode; visible: boolean; tint: string }> = [
    { id: 'configuracoes', label: 'Configurações', title: 'Configurações', group: 'Geral', icon: <SlidersHorizontal size={17} aria-hidden="true" />, visible: true, tint: 'var(--teal)' },
    { id: 'convenios', label: 'Convênios', title: 'Convênios', group: 'Geral', scope: 'clinica', icon: <Handshake size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--amber)' },
    { id: 'auditoria', label: 'Auditoria', title: 'Auditoria de configurações', group: 'Segurança e auditoria', scope: 'clinica', icon: <History size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--hue-violet)' },
    { id: 'monitoramento', label: 'Monitoramento', title: 'Monitoramento', group: 'Segurança e auditoria', icon: <Activity size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--hue-blue)' },
    { id: 'seguranca', label: 'Segurança', title: 'Eventos de segurança', group: 'Segurança e auditoria', icon: <Shield size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--blood)' },
    // Log de envios (e-mails, avisos da agenda, push e WhatsApp) da clínica ativa: só Administrador/SuperAdmin, como a API.
    { id: 'envios', label: 'Envios', title: 'Envios de e-mail e notificações', group: 'Segurança e auditoria', scope: 'clinica', icon: <Mail size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--hue-violet)' },
    { id: 'sessoes', label: 'Sessões', title: 'Sessões ativas', group: 'Plataforma', scope: 'global', icon: <Users size={17} aria-hidden="true" />, visible: isSuperAdmin, tint: 'var(--hue-sky)' },
    { id: 'uso', label: 'Uso do sistema', title: 'Uso do sistema', group: 'Plataforma', scope: 'global', icon: <BarChart3 size={17} aria-hidden="true" />, visible: isSuperAdmin, tint: 'var(--teal)' },
  ];
  const visibleTabs = tabs.filter((tab) => tab.visible);
  const location = useLocation();
  const navigate = useNavigate();
  const requested = new URLSearchParams(location.search).get('aba');
  const section: OptionsSection = visibleTabs.some((tab) => tab.id === requested) ? requested as OptionsSection : 'configuracoes';
  // Caminho explícito: o AppContent fica numa rota "*", e um destino só com "?aba=" seria resolvido a partir de "/".
  const select = (id: OptionsSection) => navigate(
    { pathname: location.pathname, search: id === 'configuracoes' ? '' : `?aba=${id}` }, { replace: true });
  useEffect(() => { trackScreen(SECTION_USAGE[section]); }, [section]);

  // Resumo dos envios (7 dias): selo de falhas das últimas 24 h na aba e cartões dentro dela. Só para quem vê a aba.
  const [sendSummary, setSendSummary] = useState<ResumoRegistrosEnvio | null>(null);
  const [summaryReload, setSummaryReload] = useState(0);
  const token = props.session.token;
  useEffect(() => {
    if (!isAdministrative) return undefined;
    let active = true;
    Promise.resolve().then(() => getResumoRegistrosEnvio(token))
      .then(data => { if (active) setSendSummary(data ?? null); }).catch(() => { /* selo é opcional */ });
    return () => { active = false; };
  }, [isAdministrative, token, summaryReload]);
  const reloadSummary = useCallback(() => setSummaryReload(value => value + 1), []);
  const failures24h = sendSummary?.falhasUltimas24h ?? 0;
  const current = visibleTabs.find((tab) => tab.id === section);
  const groups = GROUPS.map((group) => ({ group, tabs: visibleTabs.filter((tab) => tab.group === group) })).filter((item) => item.tabs.length);

  return (
    <section className={`workspace options-workspace${visibleTabs.length > 1 ? ' has-options-menu' : ''}`}>
      {visibleTabs.length > 1 && <nav className="options-menu" aria-label="Seções de opções">
        <p className="options-menu-title" aria-hidden="true">Seções</p>
        {groups.map(({ group, tabs: groupTabs }) => (
          <div key={group} className="options-menu-group" role="group" aria-label={group}>
            {groups.length > 1 && <span className="options-menu-group-label" aria-hidden="true">{group}</span>}
            {groupTabs.map((tab) => (
              // Nome acessível = nome completo (contém o texto curto visível); o selo entra no nome para leitores de tela.
              <button key={tab.id} type="button" data-tour={`options-tab-${tab.id}`} className={section === tab.id ? 'active' : ''} title={tab.title}
                aria-label={tab.id === 'envios' && failures24h > 0 ? `${tab.title}, ${failures24h} ${failures24h === 1 ? 'falha' : 'falhas'} nas últimas 24 horas` : tab.title}
                aria-current={section === tab.id ? 'page' : undefined} style={{ '--tab-tint': tab.tint } as CSSProperties} onClick={() => select(tab.id)}>
                {tab.icon}<span className="options-menu-label">{tab.label}</span>
                {tab.id === 'envios' && failures24h > 0 && <span className="options-tab-badge" aria-hidden="true">{failures24h}</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>}
      <div className="options-content">
      {current?.scope && visibleTabs.length > 1 && <p className="options-scope-note">{SCOPE_TEXT[current.scope]}</p>}

      {section === 'sessoes' ? <ActiveSessionsPanel session={props.session} />
        : section === 'uso' ? <SystemUsagePanel session={props.session} companyName={props.companyName} />
        : section === 'convenios' ? <div className="options-convenios">
            <AgreedValueSettingsPanel session={props.session} />
            <ConvenioRulesPanel session={props.session} companyName={props.companyName} />
            <AppealTextsPanel session={props.session} />
          </div>
        : section === 'auditoria' ? <SettingsAuditPanel session={props.session} />
        : section === 'seguranca' ? <SecurityMonitoringPanel session={props.session} />
        : section === 'envios' ? <SendLogPanel session={props.session} companyName={props.companyName} summary={sendSummary} onChanged={reloadSummary} />
        : section === 'monitoramento' ? <MonitoringPage session={props.session} />
        : <SystemSettingsPage {...props} />}
      </div>
    </section>
  );
}
