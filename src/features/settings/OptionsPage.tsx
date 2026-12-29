import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { IdentityChangedHandler } from '../../shared/identityChange';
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
import { getVisibleOptionsSections, publishSendFailures24h, resolveOptionsSection, type OptionsScope, type OptionsSectionId } from './optionsSections';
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

const SCOPE_TEXT: Record<OptionsScope, string> = {
  clinica: 'Mostra só a clínica atual.',
  global: 'Visão global: inclui todas as clínicas da plataforma.',
};

// Uso do sistema: cada aba de Opções conta como uma tela.
const SECTION_USAGE: Record<OptionsSectionId, UsageKey> = {
  configuracoes: 'tela:opcoes-configuracoes', convenios: 'tela:opcoes-convenios', auditoria: 'tela:opcoes-auditoria',
  monitoramento: 'tela:opcoes-monitoramento', seguranca: 'tela:opcoes-seguranca', envios: 'tela:opcoes-envios', sessoes: 'tela:opcoes-sessoes',
  uso: 'tela:opcoes-uso-sistema',
};

// As seções ficam no submenu "Opções" do menu principal (optionsSections.ts); aqui só o conteúdo da seção escolhida, na largura toda.
export function OptionsPage(props: OptionsPageProps) {
  const isSuperAdmin = props.session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  const isAdministrative = props.session.user.perfilId === ADMIN_PROFILE_ID || isSuperAdmin;
  const visibleSections = getVisibleOptionsSections(props.session.user.perfilId);
  const location = useLocation();
  const section = resolveOptionsSection(location.search, props.session.user.perfilId);
  useEffect(() => { trackScreen(SECTION_USAGE[section]); }, [section]);

  // Resumo dos envios (7 dias): selo de falhas das últimas 24 h no menu e cartões na seção Envios. Só para quem vê Envios.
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
  // Selo de falhas no item Envios do menu principal; some ao sair de Opções.
  useEffect(() => { publishSendFailures24h(failures24h); }, [failures24h]);
  useEffect(() => () => publishSendFailures24h(0), []);
  const current = visibleSections.find((item) => item.id === section);

  return (
    <section className="workspace options-workspace">
      <div className="options-content">
      {current?.scope && visibleSections.length > 1 && <p className="options-scope-note">{SCOPE_TEXT[current.scope]}</p>}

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
