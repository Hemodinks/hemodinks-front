import { type MutableRefObject, useState } from 'react';
import { listPublicClinics, resetPassword } from '../../services';
import { getErrorMessage, isValidEmail } from '../../shared/utils/formatters';
import type { AuthSession, PublicClinic } from '../../types';
import { useAuthWait } from './useAuthWait';

// #413: tela "Recuperar senha", extraída de useLoginFlow sem mudar comportamento.
// As refs de requisição continuam únicas e vêm do fluxo principal.
export type PasswordRecoveryContext = {
  session: AuthSession | null;
  sessionRestoring: boolean;
  loginEmail: string;
  identity: string;
  pendingRef: MutableRefObject<boolean>;
  requestVersionRef: MutableRefObject<number>;
  setLoginPassword: (value: string) => void;
  setLoginError: (value: string) => void;
  setLoginInfo: (value: string) => void;
  setResetPasswordLoading: (value: boolean) => void;
};

export function usePasswordRecovery({
  session,
  sessionRestoring,
  loginEmail,
  identity,
  pendingRef,
  requestVersionRef,
  setLoginPassword,
  setLoginError,
  setLoginInfo,
  setResetPasswordLoading,
}: PasswordRecoveryContext) {
  // Tela de "Recuperar senha" separada do login: só email (e clínica) e o botão "Enviar instruções".
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryClinics, setRecoveryClinics] = useState<PublicClinic[]>([]);
  const [recoveryClinicValue, setRecoveryClinicValue] = useState('');
  const recoveryWait = useAuthWait(identity);

  const clearRecoveryState = () => {
    setRecoveryClinics([]);
    setRecoveryClinicValue('');
  };

  const openPasswordRecovery = () => {
    setLoginError('');
    setLoginInfo('');
    setRecoveryMode(true);
  };

  // Volta ao login mantendo o email; a confirmação de envio continua visível.
  const closePasswordRecovery = () => {
    setLoginError('');
    clearRecoveryState();
    setRecoveryMode(false);
  };

  const executePasswordReset = async (clinic: PublicClinic, version: number) => {
    const result = await resetPassword(loginEmail.trim(), clinic.slug);
    if (version !== requestVersionRef.current) return;
    clearRecoveryState();
    setLoginPassword('');
    if (result.mode === 'default-password') {
      // Senha temporária: o próximo passo é entrar, então volta para a tela de login.
      setRecoveryMode(false);
      setLoginInfo('A senha foi redefinida. Use a credencial temporária fornecida pela clínica e altere-a após entrar.');
      return;
    }
    setLoginInfo(result.message || 'Se o email estiver cadastrado, enviaremos as instrucoes para redefinir a senha.');
  };

  const handleResetPassword = async () => {
    if (sessionRestoring || session || pendingRef.current || recoveryWait.isWaiting()) return;
    setLoginError('');
    setLoginInfo('');

    if (!isValidEmail(loginEmail)) {
      setLoginError('Informe um email valido para resetar a senha.');
      return;
    }

    pendingRef.current = true;
    const version = ++requestVersionRef.current;
    setResetPasswordLoading(true);
    try {
      if (recoveryClinics.length > 1) {
        const selected = recoveryClinics.find(item => String(item.id) === recoveryClinicValue);
        if (!selected) {
          setLoginError('Selecione a clínica para redefinir a senha.');
          return;
        }
        await executePasswordReset(selected, version);
        return;
      }

      const clinics = await listPublicClinics();
      if (version !== requestVersionRef.current) return;
      if (clinics.length === 1) {
        await executePasswordReset(clinics[0], version);
        return;
      }
      if (clinics.length > 1) {
        setRecoveryClinics(clinics);
        setRecoveryClinicValue('');
        return;
      }

      // Mantém resposta não enumerável quando não há contexto recuperável.
      setLoginInfo('Se o email estiver cadastrado, enviaremos as instrucoes para redefinir a senha.');
    } catch (error) {
      if (version === requestVersionRef.current) {
        recoveryWait.record(error);
        setLoginError(getErrorMessage(error));
      }
    } finally {
      if (version === requestVersionRef.current) {
        pendingRef.current = false;
        setResetPasswordLoading(false);
      }
    }
  };

  return {
    recoveryMode,
    setRecoveryMode,
    recoveryClinics,
    recoveryClinicValue,
    setRecoveryClinicValue,
    recoveryWait,
    clearRecoveryState,
    openPasswordRecovery,
    closePasswordRecovery,
    handleResetPassword,
  };
}
