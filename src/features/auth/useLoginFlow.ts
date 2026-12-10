import { isLoginPreparationEnabled, prepareLoginApi } from '../../services/loginPreparationService';
import { type FormEvent, useEffect, useEffectEvent, useRef, useState } from 'react';
import { authenticate, resolveLoginClinics, type LoginClinicOption } from '../../services';
import { queryClient } from '../../queryClient';
import { isValidEmail } from '../../shared/utils/formatters';
import type { AuthSession } from '../../types';
import { buildSessionFromLogin, shouldOpenDashboardAfterLogin } from '../../app/appSession';
import { getLoginErrorMessage } from './loginFeedback';
import { useAuthWait } from './useAuthWait';
import { useLoginChallengeSteps } from './useLoginChallengeSteps';
import { usePasswordRecovery } from './usePasswordRecovery';

type UseLoginFlowOptions = {
  session: AuthSession | null;
  sessionRestoring?: boolean;
  persistSession: (session: AuthSession) => void;
};

// Etapas: senha e clínica aqui; equipe/MFA em useLoginChallengeSteps; recuperação de senha em usePasswordRecovery (#413).
export function useLoginFlow({ session, persistSession, sessionRestoring = false }: UseLoginFlowOptions) {
  const [loginEmail, updateLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginClinicOptions, setLoginClinicOptions] = useState<LoginClinicOption[]>([]);
  const [activeLoginClinic, setActiveLoginClinic] = useState<LoginClinicOption | null>(null);
  const [loginError, setLoginError] = useState('');
  const [loginInfo, setLoginInfo] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginPreparing, setLoginPreparing] = useState(false);
  const [resetPasswordLoading, setResetPasswordLoading] = useState(false);
  const [openDashboardAfterLogin, setOpenDashboardAfterLogin] = useState(false);
  const requestVersion = useRef(0);
  const pending = useRef(false);
  const challengeClinic = useRef('');
  const activeRequest = useRef<AbortController | null>(null);
  const identity = loginEmail.trim().toLowerCase();
  const loginWait = useAuthWait(identity);

  const clearClinicSelection = () => {
    setLoginClinicOptions([]);
    setActiveLoginClinic(null);
  };

  const invalidateRequest = () => {
    activeRequest.current?.abort();
    activeRequest.current = null;
    requestVersion.current++;
    pending.current = false;
    setLoginPreparing(false);
    setLoginLoading(false);
    setResetPasswordLoading(false);
  };

  const challenge = useLoginChallengeSteps({
    session, sessionRestoring, persistSession, pendingRef: pending, requestVersionRef: requestVersion,
    activeRequestRef: activeRequest, challengeClinicRef: challengeClinic, invalidateRequest, clearClinicSelection,
    setLoginError, setLoginLoading, setLoginPreparing,
    setOpenDashboardAfterLogin,
  });
  const clearTeamState = () => challenge.clearTeamState();
  const recovery = usePasswordRecovery({
    session, sessionRestoring, loginEmail, identity, pendingRef: pending, requestVersionRef: requestVersion,
    setLoginPassword, setLoginError, setLoginInfo, setResetPasswordLoading,
  });
  const { clearRecoveryState } = recovery;

  const setLoginEmail = (value: string) => {
    invalidateRequest();
    clearTeamState();
    clearClinicSelection();
    clearRecoveryState();
    setLoginError('');
    setLoginInfo('');
    updateLoginEmail(value);
  };

  // Prazos dos desafios de equipe e MFA: o timer depende só do desafio; a expiração usa as funções atuais do fluxo.
  const expireTeamChallenge = useEffectEvent(() => {
    invalidateRequest();
    clearTeamState();
    clearClinicSelection();
    setLoginPassword('');
    setLoginError('O prazo para identificar o funcionário terminou. Entre novamente.');
  });
  const expireMfaChallenge = useEffectEvent(() => {
    invalidateRequest();
    clearTeamState();
    clearClinicSelection();
    setLoginError('O prazo para informar o código terminou. Entre novamente.');
  });
  const { teamChallenge, mfaChallenge } = challenge;

  useEffect(() => {
    if (!teamChallenge) return;
    const remaining = new Date(teamChallenge.expiraEm).getTime() - Date.now();
    const timer = window.setTimeout(() => expireTeamChallenge(), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [teamChallenge]);

  useEffect(() => {
    if (!mfaChallenge) return;
    const remaining = new Date(mfaChallenge.expiraEm).getTime() - Date.now();
    const timer = window.setTimeout(() => expireMfaChallenge(), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [mfaChallenge]);

  useEffect(() => () => { requestVersion.current++; activeRequest.current?.abort(); }, []);

  const completeAuthentication = async (clinic: LoginClinicOption, version: number, signal: AbortSignal) => {
    const result = await authenticate(loginEmail.trim(), loginPassword, clinic.slug, signal);
    if (version !== requestVersion.current) return;

    setActiveLoginClinic(clinic);
    setLoginClinicOptions([]);
    setLoginPassword('');

    if (result.mfaDesafio) {
      challenge.setMfaChallenge(result.mfaDesafio);
      challengeClinic.current = clinic.slug;
      challenge.updateMfaCode('');
      return;
    }

    if (result.equipeDesafio) {
      challenge.setTeamChallenge(result.equipeDesafio);
      challengeClinic.current = clinic.slug;
      challenge.updateTeamOperatorId('');
      challenge.setTeamPin('');
      return;
    }

    const nextSession = buildSessionFromLogin(result);
    queryClient.clear();
    setOpenDashboardAfterLogin(shouldOpenDashboardAfterLogin(nextSession.user.perfilId));
    persistSession(nextSession);
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Also guard programmatic submission while bootstrap can still rotate the cookie.
    if (sessionRestoring || session || pending.current || loginWait.isWaiting()) return;
    setLoginError('');
    setLoginInfo('');
    clearTeamState();
    clearClinicSelection();
    clearRecoveryState();

    if (!isValidEmail(loginEmail)) {
      setLoginError('Informe um email valido.');
      return;
    }

    if (!loginPassword) {
      setLoginError('Informe a senha.');
      return;
    }

    pending.current = true;
    const version = ++requestVersion.current;
    setLoginLoading(true);

    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      if (isLoginPreparationEnabled()) {
        setLoginPreparing(true);
        await prepareLoginApi(controller.signal);
        if (version !== requestVersion.current || controller.signal.aborted) return;
        setLoginPreparing(false);
      }
      const context = await resolveLoginClinics(loginEmail.trim(), loginPassword, controller.signal);
      if (version !== requestVersion.current) return;

      const clinics = Array.isArray(context.clinicas) ? context.clinicas : [];
      if (clinics.length === 0) {
        throw new Error('Credenciais invalidas.');
      }

      if (clinics.length === 1) {
        await completeAuthentication(clinics[0], version, controller.signal);
        return;
      }

      setLoginClinicOptions(clinics);
      setActiveLoginClinic(null);
      // A senha permanece apenas em memória até a escolha da clínica.
      // Não é persistida em localStorage/sessionStorage.
    } catch (error) {
      if (version === requestVersion.current) {
        setLoginPassword('');
        loginWait.record(error);
        setLoginError(getLoginErrorMessage(error));
      }
    } finally {
      if (version === requestVersion.current) {
        activeRequest.current = null;
        pending.current = false;
        setLoginPreparing(false);
        setLoginLoading(false);
      }
    }
  };

  const selectLoginClinic = async (clinicaId: number) => {
    if (pending.current || loginWait.isWaiting() || loginClinicOptions.length < 2) return;
    const clinic = loginClinicOptions.find(candidate => candidate.clinicaId === clinicaId);
    if (!clinic || !loginPassword) {
      setLoginError('Sua autenticação expirou. Entre novamente.');
      setLoginPassword('');
      clearClinicSelection();
      return;
    }

    pending.current = true;
    const version = ++requestVersion.current;
    setLoginLoading(true);
    setLoginError('');
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      // A escolha do browser nunca é tratada como autorização: o endpoint
      // tenant-scoped existente autentica novamente a mesma credencial.
      await completeAuthentication(clinic, version, controller.signal);
    } catch (error) {
      if (version === requestVersion.current) {
        setLoginPassword('');
        clearClinicSelection();
        loginWait.record(error);
        setLoginError(getLoginErrorMessage(error));
      }
    } finally {
      if (version === requestVersion.current) {
        activeRequest.current = null;
        pending.current = false;
        setLoginPreparing(false);
        setLoginLoading(false);
      }
    }
  };

  const cancelClinicSelection = () => {
    invalidateRequest();
    clearClinicSelection();
    clearTeamState();
    setLoginPassword('');
    setLoginError('');
  };

  const cancelPendingLogin = () => {
    cancelClinicSelection();
    setLoginInfo('Tentativa de acesso cancelada. Você pode entrar novamente quando quiser.');
  };

  const resetLoginState = (infoMessage = '') => {
    invalidateRequest();
    clearTeamState();
    clearClinicSelection();
    clearRecoveryState();
    recovery.setRecoveryMode(false);
    updateLoginEmail('');
    setLoginError('');
    setLoginInfo(infoMessage);
    setLoginPassword('');
  };

  return {
    sessionRestoring,
    loginWaitSeconds: loginWait.seconds,
    loginWaitMessage: loginWait.message,
    recoveryWaitSeconds: recovery.recoveryWait.seconds,
    recoveryWaitMessage: recovery.recoveryWait.message,
    teamWaitSeconds: challenge.teamWait.seconds,
    teamWaitMessage: challenge.teamWait.message,
    mfaWaitSeconds: challenge.mfaWait.seconds,
    mfaWaitMessage: challenge.mfaWait.message,
    mfaChallenge: challenge.mfaChallenge,
    mfaCode: challenge.mfaCode,
    setMfaCode: challenge.setMfaCode,
    handleMfaVerification: challenge.handleMfaVerification,
    loginEmail,
    loginPassword,
    loginClinicOptions,
    activeLoginClinic,
    recoveryClinics: recovery.recoveryClinics,
    recoveryClinicValue: recovery.recoveryClinicValue,
    recoveryMode: recovery.recoveryMode,
    openPasswordRecovery: recovery.openPasswordRecovery,
    closePasswordRecovery: recovery.closePasswordRecovery,
    loginError,
    loginInfo,
    loginLoading,
    loginPreparing,
    resetPasswordLoading,
    openDashboardAfterLogin,
    teamChallenge: challenge.teamChallenge,
    teamOperatorId: challenge.teamOperatorId,
    teamPin: challenge.teamPin,
    setLoginEmail,
    setLoginPassword,
    setRecoveryClinicValue: recovery.setRecoveryClinicValue,
    setLoginError,
    setOpenDashboardAfterLogin,
    setTeamOperatorId: challenge.setTeamOperatorId,
    setTeamPin: challenge.setTeamPin,
    handleLogin,
    selectLoginClinic,
    cancelClinicSelection,
    cancelPendingLogin,
    handleTeamIdentification: challenge.handleTeamIdentification,
    handleResetPassword: recovery.handleResetPassword,
    resetLoginState,
    cancelTeamIdentification: challenge.cancelTeamIdentification,
  };
}

export type LoginFlowState = ReturnType<typeof useLoginFlow>;
