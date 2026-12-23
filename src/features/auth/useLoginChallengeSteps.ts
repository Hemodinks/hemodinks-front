import { type FormEvent, type MutableRefObject, useState } from 'react';
import { completeMfaLogin, identifyTeamOperator } from '../../services';
import { ApiError } from '../../services/api';
import { queryClient } from '../../queryClient';
import type { AuthSession, MfaLoginChallenge, TeamLoginChallenge } from '../../types';
import { buildSessionFromLogin, shouldOpenDashboardAfterLogin } from '../../app/appSession';
import { getLoginErrorMessage } from './loginFeedback';
import { useAuthWait } from './useAuthWait';
import { formatMfaCode, isCompleteMfaCode } from '../../shared/utils/mfaCode';

// #413: etapas depois da senha (funcionário da equipe e MFA), extraídas de useLoginFlow sem mudar comportamento.
// As refs de requisição continuam únicas e vêm do fluxo principal.
export type LoginChallengeContext = {
  session: AuthSession | null;
  sessionRestoring: boolean;
  persistSession: (session: AuthSession) => void;
  pendingRef: MutableRefObject<boolean>;
  requestVersionRef: MutableRefObject<number>;
  activeRequestRef: MutableRefObject<AbortController | null>;
  challengeClinicRef: MutableRefObject<string>;
  invalidateRequest: () => void;
  clearClinicSelection: () => void;
  setLoginError: (value: string) => void;
  setLoginLoading: (value: boolean) => void;
  setLoginPreparing: (value: boolean) => void;
  setOpenDashboardAfterLogin: (value: boolean) => void;
};

export function useLoginChallengeSteps({
  session,
  sessionRestoring,
  persistSession,
  pendingRef,
  requestVersionRef,
  activeRequestRef,
  challengeClinicRef,
  invalidateRequest,
  clearClinicSelection,
  setLoginError,
  setLoginLoading,
  setLoginPreparing,
  setOpenDashboardAfterLogin,
}: LoginChallengeContext) {
  const [teamChallenge, setTeamChallenge] = useState<TeamLoginChallenge | null>(null);
  const [teamOperatorId, updateTeamOperatorId] = useState('');
  const [teamPin, setTeamPin] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState<MfaLoginChallenge | null>(null);
  const [mfaCode, updateMfaCode] = useState('');
  const teamWait = useAuthWait(`${teamChallenge?.token ?? ''}:${teamOperatorId}`);
  const mfaWait = useAuthWait(`mfa:${mfaChallenge?.token ?? ''}`);

  const clearTeamState = () => {
    setTeamChallenge(null);
    updateTeamOperatorId('');
    setTeamPin('');
    setMfaChallenge(null);
    updateMfaCode('');
    challengeClinicRef.current = '';
  };

  const setMfaCode = (value: string) => {
    if (pendingRef.current) return;
    updateMfaCode(formatMfaCode(value));
    setLoginError('');
  };

  const setTeamOperatorId = (value: string) => {
    if (pendingRef.current) return;
    updateTeamOperatorId(value);
    setTeamPin('');
    setLoginError('');
  };

  const handleTeamIdentification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionRestoring || session || pendingRef.current || teamWait.isWaiting() || !teamChallenge || !teamOperatorId || !challengeClinicRef.current) return;
    const operator = teamChallenge.operadores.find(candidate => String(candidate.id) === teamOperatorId);
    if (!operator) return;
    if (new Date(teamChallenge.expiraEm).getTime() <= Date.now()) {
      clearTeamState();
      clearClinicSelection();
      setLoginError('O prazo para identificar o funcionário terminou. Entre novamente.');
      return;
    }
    if (operator.exigePin && !/^[0-9]{6}$/.test(teamPin)) {
      setLoginError('Informe o PIN de 6 dígitos.');
      return;
    }

    pendingRef.current = true;
    const version = ++requestVersionRef.current;
    setLoginLoading(true);
    setLoginError('');
    const controller = new AbortController();
    activeRequestRef.current = controller;
    try {
      const result = await identifyTeamOperator(
        teamChallenge.token,
        Number(teamOperatorId),
        operator.exigePin ? teamPin : null,
        challengeClinicRef.current,
        controller.signal,
      );
      if (version !== requestVersionRef.current) return;
      const nextSession = buildSessionFromLogin(result);
      queryClient.clear();
      persistSession(nextSession);
      clearTeamState();
      clearClinicSelection();
    } catch (error) {
      if (version === requestVersionRef.current) {
        teamWait.record(error);
        setLoginError(getLoginErrorMessage(error));
      }
    } finally {
      if (version === requestVersionRef.current) {
        activeRequestRef.current = null;
        pendingRef.current = false;
        setTeamPin('');
        setLoginPreparing(false);
        setLoginLoading(false);
      }
    }
  };

  const handleMfaVerification = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionRestoring || session || pendingRef.current || mfaWait.isWaiting() || !mfaChallenge || !challengeClinicRef.current) return;
    const code = mfaCode.trim();
    if (!isCompleteMfaCode(code)) {
      setLoginError('Informe o código de 6 dígitos do aplicativo ou um código de recuperação.');
      return;
    }

    pendingRef.current = true;
    const version = ++requestVersionRef.current;
    setLoginLoading(true);
    setLoginError('');
    const controller = new AbortController();
    activeRequestRef.current = controller;
    try {
      const result = await completeMfaLogin(mfaChallenge.token, code, challengeClinicRef.current, controller.signal);
      if (version !== requestVersionRef.current) return;
      const nextSession = buildSessionFromLogin(result);
      queryClient.clear();
      setOpenDashboardAfterLogin(shouldOpenDashboardAfterLogin(nextSession.user.perfilId));
      persistSession(nextSession);
      clearTeamState();
      clearClinicSelection();
    } catch (error) {
      if (version === requestVersionRef.current) {
        mfaWait.record(error);
        setLoginError(error instanceof ApiError && error.status === 401
          ? 'Código inválido ou expirado. Confira o aplicativo e tente de novo.'
          : getLoginErrorMessage(error));
      }
    } finally {
      if (version === requestVersionRef.current) {
        activeRequestRef.current = null;
        pendingRef.current = false;
        updateMfaCode('');
        setLoginLoading(false);
      }
    }
  };

  const cancelTeamIdentification = () => {
    invalidateRequest();
    clearTeamState();
    clearClinicSelection();
    setLoginError('');
  };

  return {
    teamChallenge,
    setTeamChallenge,
    teamOperatorId,
    updateTeamOperatorId,
    setTeamOperatorId,
    teamPin,
    setTeamPin,
    mfaChallenge,
    setMfaChallenge,
    mfaCode,
    updateMfaCode,
    setMfaCode,
    teamWait,
    mfaWait,
    clearTeamState,
    handleTeamIdentification,
    handleMfaVerification,
    cancelTeamIdentification,
  };
}
