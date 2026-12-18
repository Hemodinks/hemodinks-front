import { useState } from "react";
import type { IdentityChangedHandler } from "../../shared/identityChange";
import { AtSign, Calculator, CheckCircle2, KeyRound, Moon, Palette, Sun, SwatchBook } from "lucide-react";
import { useOptionalColorStylePreference } from "../appearance/ColorStylePreferenceProvider";
import type { Theme } from "../../appTypes";
import type { AuthSession } from "../../types";
import { PasswordForm } from "../../shared/components/PasswordForm";
import { EmailChangeAction } from "../../shared/components/EmailChangeAction";
import { CheckboxField, DataPanel, ToastMessage } from "../../shared/components/ui";
import { useCalculatorPreference } from "../calculator/CalculatorPreferenceProvider";
import { WeatherSettingsCard } from "../weather/WeatherSettingsCard";
import { NewsSettingsCard } from "../news/NewsSettingsCard";
import { PushSettingsCard } from "../push/PushSettingsCard";
import { ClockSettingsCard } from "../clock/ClockSettingsCard";
import { SettingsSaveProvider, useSettingsSave } from "./SettingsSaveFeedback";
import { ADMIN_PROFILE_ID, SUPER_ADMIN_PROFILE_ID, TEAM_PROFILE_ID } from "../../shared/utils/formatterConstants";
import { MfaSettingsPanel } from "./MfaSettingsPanel";
import { AuditSettingsPanel } from "./AuditSettingsPanel";
import { SurgeryReadinessSettingsPanel } from "./SurgeryReadinessSettingsPanel";
import { WhatsappMessagesSettingsPanel } from "./WhatsappMessagesSettingsPanel";
import { SettingsCardHeading, SettingsGroup } from "./SettingsCardHeading";
import "./settings.css";
import "./settings-layout.css";

type SystemSettingsPageProps = {
  session: AuthSession;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  onPasswordChanged: IdentityChangedHandler;
};

// Valores da auditoria de configurações (lista fechada na API).
const themeValue = (theme: Theme) => theme === "dark" ? "escuro" : "claro";
const colorValue = (style: string) => style === "neutral" ? "neutras" : "padrao";

export function SystemSettingsPage(props: SystemSettingsPageProps) {
  return <SettingsSaveProvider token={props.session.token}><SystemSettingsContent {...props} /></SettingsSaveProvider>;
}

function SystemSettingsContent({
  session,
  theme,
  onThemeChange,
  onPasswordChanged,
}: SystemSettingsPageProps) {
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const colorStylePreference = useOptionalColorStylePreference();
  const { visible, setVisible } = useCalculatorPreference();
  const notifySaved = useSettingsSave();

  const isAdmin = session.user.perfilId === ADMIN_PROFILE_ID || session.user.perfilId === SUPER_ADMIN_PROFILE_ID;
  // Equipe é um login compartilhado: senha e email da conta coletiva ficam com o administrador que gerencia a equipe.
  const isTeam = session.user.perfilId === TEAM_PROFILE_ID;

  return (
    <section className="workspace system-settings-workspace">
      {/* Sem o cartão "Opções / Configurações", que repetia o título da página e a aba. */}
      <h2 className="sr-only">Configurações</h2>
      <SettingsGroup id="settings-group-preferences" title="Aparência"
        description="Tema e cores do sistema. Valem só para você, neste navegador.">
        <div className="settings-group-grid settings-appearance-grid" data-tour="settings-appearance">
          <DataPanel className="system-settings-panel">
            <SettingsCardHeading icon={<Palette size={19} />} eyebrow="Aparência" title="Tema"
              description="Escolha o visual claro ou escuro do sistema." />
            <div className="theme-choice-grid" role="group" aria-label="Tema do sistema">
              <button type="button" className={`theme-choice ${theme === "light" ? "active" : ""}`}
                aria-pressed={theme === "light"} onClick={() => { onThemeChange("light"); notifySaved("preferência de tema", { chave: "tema", de: themeValue(theme), para: "claro" }); }}>
                <Sun size={21} />
                <strong>Claro</strong>
              </button>
              <button type="button" className={`theme-choice ${theme === "dark" ? "active" : ""}`}
                aria-pressed={theme === "dark"} onClick={() => { onThemeChange("dark"); notifySaved("preferência de tema", { chave: "tema", de: themeValue(theme), para: "escuro" }); }}>
                <Moon size={21} />
                <strong>Escuro</strong>
              </button>
            </div>
          </DataPanel>

          {colorStylePreference && <DataPanel className="system-settings-panel">
            <SettingsCardHeading icon={<SwatchBook size={19} />} eyebrow="Aparência" title="Cores do Hemodinks"
              description="Cores padrão mantêm as cores de cada tela e componente; cores neutras deixam o sistema em tons neutros, com cor só onde ela indica algo." />
            <div className="theme-choice-grid" role="group" aria-label="Cores do Hemodinks">
              <button type="button" className={`theme-choice ${colorStylePreference.colorStyle === "default" ? "active" : ""}`}
                aria-pressed={colorStylePreference.colorStyle === "default"} onClick={() => { const de = colorValue(colorStylePreference.colorStyle); colorStylePreference.setColorStyle("default"); notifySaved("preferência de cores", { chave: "cores", de, para: "padrao" }); }}>
                <Palette size={21} />
                <strong>Cores padrão</strong>
              </button>
              <button type="button" className={`theme-choice ${colorStylePreference.colorStyle === "neutral" ? "active" : ""}`}
                aria-pressed={colorStylePreference.colorStyle === "neutral"} onClick={() => { const de = colorValue(colorStylePreference.colorStyle); colorStylePreference.setColorStyle("neutral"); notifySaved("preferência de cores", { chave: "cores", de, para: "neutras" }); }}>
                <SwatchBook size={21} />
                <strong>Cores neutras</strong>
              </button>
            </div>
          </DataPanel>}
        </div>
      </SettingsGroup>

      <SettingsGroup id="settings-group-dashboard" title="Painel inicial e ferramentas"
        description="O que aparece no Painel inicial e os atalhos flutuantes. Valem só para você, neste navegador.">
        <div className="settings-group-grid settings-preferences-grid" data-tour="settings-tools">
          <WeatherSettingsCard token={session.token} />

          <NewsSettingsCard />

          <DataPanel className="system-settings-panel">
            <SettingsCardHeading icon={<Calculator size={19} />} eyebrow="Ferramentas" title="Calculadora"
              description="Atalho flutuante para cálculos rápidos em qualquer tela." />
            <CheckboxField label="Exibir calculadora flutuante" checked={visible} onCheckedChange={value => { setVisible(value); notifySaved("preferência da calculadora", { chave: "calculadora", de: visible ? "exibir" : "ocultar", para: value ? "exibir" : "ocultar" }); }} />
            <p className="helper-text">Fica salva neste navegador quando o armazenamento de preferências está autorizado; sem isso, vale só nesta sessão.</p>
          </DataPanel>

          <ClockSettingsCard />

          <PushSettingsCard token={session.token} />
        </div>
      </SettingsGroup>

      {!isTeam && <SettingsGroup id="settings-group-security" title="Segurança da conta"
        description="Senha, verificação em duas etapas e email usado no login.">
        <div className="settings-group-grid settings-security-grid" data-tour="settings-account-security">
          <DataPanel className="system-settings-panel system-settings-password-panel">
            <SettingsCardHeading icon={<KeyRound size={19} />} eyebrow="Segurança" title="Alterar senha"
              description="Use uma senha forte, que você não use em outros sites." />
            {passwordSuccess && (
              <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>
                {passwordSuccess}
              </ToastMessage>
            )}
            <PasswordForm
              session={session}
              onChanged={(message) => {
                setPasswordSuccess(message);
                onPasswordChanged(message);
              }}
            />
          </DataPanel>
          <div className="settings-stack">
            {isAdmin && <MfaSettingsPanel session={session} onIdentityChanged={onPasswordChanged} />}
            <DataPanel className="system-settings-panel">
              <SettingsCardHeading icon={<AtSign size={19} />} eyebrow="Segurança" title="Alterar email de autenticação"
                description="O email que você usa para entrar no sistema." />
              <EmailChangeAction session={session} onChanged={onPasswordChanged} />
            </DataPanel>
          </div>
        </div>
      </SettingsGroup>}

      {isAdmin && (
        <SettingsGroup id="settings-group-clinic" title="Clínica"
          description="Valem para todos os usuários da clínica ativa.">
          <AuditSettingsPanel session={session} />
          <SurgeryReadinessSettingsPanel session={session} />
          <WhatsappMessagesSettingsPanel session={session} />
        </SettingsGroup>
      )}
    </section>
  );
}
