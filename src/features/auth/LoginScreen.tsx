import { lazy, Suspense, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, LoaderCircle, LogIn, Mail, PlayCircle, Send } from 'lucide-react';
import type { Theme } from '../../appTypes';
import type { PublicClinic } from '../../types';
import { CompanyLogo } from '../../shared/components/CompanyLogo';
import { LoadingOverlay } from '../../shared/components/LoadingOverlay';
import { PasswordInput } from '../../shared/components/PasswordInput';
import { TechCredit } from '../../shared/components/TechCredit';
import { AppearanceMenu } from '../appearance/AppearanceMenu';
import { AlertMessage, ToastMessage } from '../../shared/components/ui';
import { focusFirstInvalidFormField } from '../../shared/utils/focusInvalidFormField';
import { LegalFooter } from '../legal/LegalFooter';
import { MAX_EMAIL_LENGTH, MAX_PASSWORD_LENGTH } from '../../shared/utils/formatters';
import './auth.css';
import { LoginLoadingOverlay } from './LoginLoadingOverlay';
import { AuthWaitMessage } from './AuthWaitMessage';

// Sob demanda: o menu de suporte (e o CSS do PopoverMenu) fica fora do carregamento inicial da tela de login.
const SupportMenu = lazy(() => import('../../shared/components/SupportMenu').then((module) => ({ default: module.SupportMenu })));

type LoginScreenProps = {
  companyName: string;
  companyPhoto?: string | null;
  isBusy: boolean;
  theme: Theme;
  loginEmail: string;
  loginPassword: string;
  recoveryClinics: PublicClinic[];
  recoveryClinicValue: string;
  loginError: string;
  loginInfo: string;
  loginLoading: boolean;
  loginPreparing?: boolean;
  sessionRestoring?: boolean;
  loginWaitSeconds?: number;
  loginWaitMessage?: string;
  recoveryWaitSeconds?: number;
  recoveryWaitMessage?: string;
  resetPasswordLoading: boolean;
  onThemeToggle: () => void;
  onLoginEmailChange: (value: string) => void;
  onLoginPasswordChange: (value: string) => void;
  onRecoveryClinicChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onResetPassword: () => void;
  // Tela "Recuperar senha": troca o formulário de login pelo de envio de instruções.
  recoveryMode?: boolean;
  onOpenRecovery?: () => void;
  onCloseRecovery?: () => void;
  onStartTutorial: () => void;
  onCancelLogin: () => void;
};

export function LoginScreen({
  companyName,
  companyPhoto,
  isBusy,
  theme,
  loginEmail,
  loginPassword,
  recoveryClinics,
  recoveryClinicValue,
  loginError,
  loginInfo,
  loginLoading,
  loginPreparing = false,
  sessionRestoring = false,
  loginWaitSeconds = 0,
  loginWaitMessage = '',
  recoveryWaitSeconds = 0,
  recoveryWaitMessage = '',
  resetPasswordLoading,
  onThemeToggle,
  onLoginEmailChange,
  onLoginPasswordChange,
  onRecoveryClinicChange,
  onSubmit,
  onResetPassword,
  recoveryMode = false,
  onOpenRecovery = onResetPassword,
  onCloseRecovery = () => {},
  onStartTutorial,
  onCancelLogin,
}: LoginScreenProps) {
  const waitDescribedBy = loginWaitMessage || recoveryWaitMessage ? 'auth-wait-status' : undefined;
  const recoverySent = recoveryMode && Boolean(loginInfo);
  const loginReady = !recoveryMode && !sessionRestoring && loginWaitSeconds <= 0;
  const submitForm = (event: FormEvent<HTMLFormElement>) => {
    if (!recoveryMode) return onSubmit(event);
    event.preventDefault();
    onResetPassword();
  };

  return (
    <main className="auth-screen">
      <LoginLoadingOverlay active={loginLoading} onCancel={onCancelLogin}
        stage={loginPreparing ? "Preparando o ambiente…" : undefined} />
      <LoadingOverlay active={isBusy && !loginLoading} />
      <AppearanceMenu theme={theme} onToggle={onThemeToggle} floating />
      <section className="auth-panel login-panel" data-tour="login-overview" inert={isBusy} aria-busy={loginLoading}>
        <div className="brand-block">
          <CompanyLogo companyName={companyName} photo={companyPhoto} className="brand-mark" />
          <div>
            <span className="eyebrow">{companyName}</span>
            <h1>{recoveryMode ? 'Recuperar senha' : 'Acesso ao sistema'}</h1>
          </div>
        </div>

        {recoveryMode && (
          <p className="login-recovery-intro">
            <KeyRound size={18} aria-hidden="true" />
            <span>Informe o email de acesso e clique em <strong>Enviar instruções</strong>. Enviaremos um link para você criar uma nova senha.</span>
          </p>
        )}

        <form className="stack" onSubmit={submitForm} onInvalid={focusFirstInvalidFormField}
          aria-label={recoveryMode ? 'Recuperar senha' : 'Acesso ao sistema'}>
          <label data-tour="login-email">
            Email
            <input
              type="email"
              value={loginEmail}
              onChange={(event) => onLoginEmailChange(event.target.value.slice(0, MAX_EMAIL_LENGTH))}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              name="email"
              maxLength={MAX_EMAIL_LENGTH}
              required
            />
          </label>

          {!recoveryMode && <div data-tour="login-password"><PasswordInput
            id="login-password"
            label="Senha"
            value={loginPassword}
            onChange={onLoginPasswordChange}
            autoComplete="current-password"
            maxLength={MAX_PASSWORD_LENGTH}
            required
            warnCapsLock
          /></div>}

          {recoveryMode && recoveryClinics.length > 1 && (
            <label data-tour="password-reset-clinic">
              Clínica para recuperação de senha
              <select
                required
                value={recoveryClinicValue}
                onChange={(event) => onRecoveryClinicChange(event.target.value)}
              >
                <option value="">Selecione uma clínica</option>
                {recoveryClinics.map((clinic) => (
                  <option key={clinic.id} value={String(clinic.id)}>{clinic.nome}</option>
                ))}
              </select>
            </label>
          )}

          {loginError && <AlertMessage type="error">{loginError}</AlertMessage>}
          {loginInfo && <ToastMessage type="success">{loginInfo}</ToastMessage>}

          {/* "Você já pode clicar em Entrar." só para leitores de tela; na tela aparece quando há algo a esperar. */}
          {!recoverySent && <p id="login-session-status" className={`login-session-status${loginReady ? ' sr-only' : ''}`} role="status" aria-live="polite" aria-atomic="true">
            {recoveryMode
              ? recoveryClinics.length > 1
                ? 'Selecione a clínica e clique em Enviar instruções.'
                : 'Confira o email e clique em Enviar instruções.'
              : sessionRestoring
                ? 'Verificando sessão… O botão Entrar será liberado ao terminar. Você já pode preencher email e senha.'
                : loginWaitSeconds > 0 ? 'Aguarde antes de entrar novamente.' : 'Você já pode clicar em Entrar.'}
          </p>}
          <AuthWaitMessage message={[
            loginWaitMessage && `Acesso: ${loginWaitMessage}`,
            recoveryWaitMessage && `Recuperação de senha: ${recoveryWaitMessage}`,
          ].filter(Boolean).join(' ')} />

          {recoveryMode ? (
            <div className="login-entry-actions">
              {!recoverySent && (
                <button className="primary-action" type="submit"
                  disabled={sessionRestoring || resetPasswordLoading || loginLoading || recoveryWaitSeconds > 0}
                  aria-describedby={waitDescribedBy ? 'login-session-status auth-wait-status' : 'login-session-status'}
                  aria-busy={resetPasswordLoading}>
                  {resetPasswordLoading ? <LoaderCircle className="login-session-spinner" size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                  {resetPasswordLoading ? 'Enviando instruções...' : 'Enviar instruções'}
                </button>
              )}
              <button type="button" className={recoverySent ? 'primary-action' : 'ghost-button login-help-link login-back-link'}
                onClick={onCloseRecovery} disabled={resetPasswordLoading}>
                <ArrowLeft size={18} aria-hidden="true" />Voltar para o login
              </button>
            </div>
          ) : (
            <div className="login-entry-actions">
              <button className="primary-action" type="submit" disabled={sessionRestoring || loginLoading || resetPasswordLoading || loginWaitSeconds > 0} aria-describedby={waitDescribedBy ? 'login-session-status auth-wait-status' : 'login-session-status'} aria-busy={sessionRestoring || loginLoading} data-tour="login-submit">
                {sessionRestoring ? <LoaderCircle className="login-session-spinner" size={18} aria-hidden="true" /> : <LogIn size={18} aria-hidden="true" />}
                {sessionRestoring ? 'Verificando sessão…' : loginLoading ? 'Entrando...' : 'Entrar'}
              </button>
              <button type="button" className="ghost-button login-help-link" data-tour="login-forgot" onClick={onOpenRecovery} disabled={sessionRestoring || loginLoading} aria-describedby={waitDescribedBy}>
                Esqueci minha senha
              </button>
            </div>
          )}
        </form>
        {/* Ajuda: tutorial do primeiro acesso e suporte, sem o quadro separado. */}
        <p className="login-help" data-tour="login-help">
          <button type="button" className="ghost-button login-help-link" onClick={onStartTutorial}>
            <span className="login-support-label"><PlayCircle size={16} aria-hidden="true" />Tutorial de acesso</span>
          </button>
          <Suspense fallback={(
            <button type="button" className="ghost-button login-help-link" aria-busy="true">
              <span className="login-support-label"><Mail size={16} aria-hidden="true" />Falar com o suporte</span>
            </button>
          )}>
            <SupportMenu
              triggerClassName="ghost-button login-help-link"
              align="center"
              trigger={<span className="login-support-label"><Mail size={16} aria-hidden="true" />Falar com o suporte</span>}
              getContext={() => ({ screen: recoveryMode ? 'Recuperar senha' : 'Login' })}
            />
          </Suspense>
        </p>
        <LegalFooter className="login-legal-footer" />
      </section>
      <TechCredit />
    </main>
  );
}
