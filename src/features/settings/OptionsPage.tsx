import type { CSSProperties, ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { IdentityChangedHandler } from '../../shared/identityChange';
import { Activity, Handshake, History, Shield, SlidersHorizontal, Users } from 'lucide-react';
import type { Theme } from '../../appTypes';
import type { AuthSession } from '../../types';
import { MonitoringPage } from './MonitoringPage';
import { SystemSettingsPage } from './SystemSettingsPage';
import { SecurityMonitoringPanel } from './SecurityMonitoringPanel';
import { ActiveSessionsPanel } from './ActiveSessionsPanel';
import { SettingsAuditPanel } from './SettingsAuditPanel';
import { AgreedValueSettingsPanel } from './AgreedValueSettingsPanel';
import { AppealTextsPanel } from './AppealTextsPanel';
import { ConvenioRulesPanel } from './ConvenioRulesPanel';
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID } from '../../shared/utils/formatterConstants';
import './settings.css';
import './options-layout.css';

type OptionsPageProps = {
  session: AuthSession;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onPasswordChanged: IdentityChangedHandler;
};

type OptionsSection = 'configuracoes' | 'convenios' | 'auditoria' | 'monitoramento' | 'seguranca' | 'sessoes';

// Abas num seletor segmentado único (antes quatro botões coloridos). A aba fica no endereço (?aba=) para recarregar
// ou voltar sem perder o lugar. Monitoramento e Eventos de segurança só aparecem para Administrador e
// SuperAdministrador (a API já recusa os demais; antes a aba aparecia e mostrava só um erro). Configurações é de todos
// os perfis com acesso a Opções (todos, menos Paciente); a auditoria de configurações é só de Administrador/SuperAdmin.
// Convênios (#541: valor combinado e preços; #515: dias para recurso de glosa) também é só de Administrador/SuperAdmin, como o PUT da API.
export function OptionsPage(props: OptionsPageProps) {
  const isSuperAdmin = props.session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const isAdministrative = props.session.user.perfilId === ADMIN_PROFILE_ID || isSuperAdmin;
  // Cor de cada aba por token do Visual do sistema (mesmo padrão das abas do Histórico).
  const tabs: Array<{ id: OptionsSection; label: string; icon: ReactNode; visible: boolean; tint: string }> = [
    { id: 'configuracoes', label: 'Configurações', icon: <SlidersHorizontal size={17} aria-hidden="true" />, visible: true, tint: 'var(--teal)' },
    { id: 'convenios', label: 'Convênios', icon: <Handshake size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--amber)' },
    { id: 'auditoria', label: 'Auditoria de configurações', icon: <History size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--hue-violet)' },
    { id: 'monitoramento', label: 'Monitoramento', icon: <Activity size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--hue-blue)' },
    { id: 'seguranca', label: 'Eventos de segurança', icon: <Shield size={17} aria-hidden="true" />, visible: isAdministrative, tint: 'var(--blood)' },
    { id: 'sessoes', label: 'Sessões ativas', icon: <Users size={17} aria-hidden="true" />, visible: isSuperAdmin, tint: 'var(--hue-sky)' },
  ];
  const visibleTabs = tabs.filter((tab) => tab.visible);
  const location = useLocation();
  const navigate = useNavigate();
  const requested = new URLSearchParams(location.search).get('aba');
  const section: OptionsSection = visibleTabs.some((tab) => tab.id === requested) ? requested as OptionsSection : 'configuracoes';
  // Caminho explícito: o AppContent fica numa rota "*", e um destino só com "?aba=" seria resolvido a partir de "/".
  const select = (id: OptionsSection) => navigate(
    { pathname: location.pathname, search: id === 'configuracoes' ? '' : `?aba=${id}` }, { replace: true });

  return (
    <section className="workspace options-workspace">
      {visibleTabs.length > 1 && <nav className="options-navigation" aria-label="Seções de opções">
        {visibleTabs.map((tab) => (
          <button key={tab.id} type="button" data-tour={`options-tab-${tab.id}`} className={section === tab.id ? 'active' : ''}
            aria-current={section === tab.id ? 'page' : undefined} style={{ '--tab-tint': tab.tint } as CSSProperties} onClick={() => select(tab.id)}>
            {tab.icon}{tab.label}
          </button>
        ))}
      </nav>}

      {section === 'sessoes' ? <ActiveSessionsPanel session={props.session} />
        : section === 'convenios' ? <div className="options-convenios">
            <AgreedValueSettingsPanel session={props.session} />
            <ConvenioRulesPanel session={props.session} />
            <AppealTextsPanel session={props.session} />
          </div>
        : section === 'auditoria' ? <SettingsAuditPanel session={props.session} />
        : section === 'seguranca' ? <SecurityMonitoringPanel session={props.session} />
        : section === 'monitoramento' ? <MonitoringPage session={props.session} />
        : <SystemSettingsPage {...props} />}
    </section>
  );
}
