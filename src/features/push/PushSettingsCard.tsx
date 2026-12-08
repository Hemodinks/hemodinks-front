import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { CheckboxField, DataPanel } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from '../settings/SettingsCardHeading';
import { disableDevicePush, enableDevicePush, getCurrentPushSubscription, getPushPublicKey, isPushSupported, needsIosHomeScreenInstall, subscriptionMatchesKey, type DevicePushState } from './devicePush';

type Props = { token: string };
type State = { status: DevicePushState | 'loading' | 'hidden' | 'ios-install'; publicKey: string | null };

// "Notificações neste dispositivo" (#460). Só aparece quando o navegador suporta push e a API tem VAPID configurado
// (a rota também exige o módulo Agenda; sem acesso o cartão some). No iPhone/iPad fora da tela de início (#386) o push
// não existe no Safari: o cartão explica como instalar em vez de sumir.
const BROWSER_REFUSED_MESSAGE =
  'Este navegador não permitiu ativar os avisos. Verifique a permissão de notificações ou tente outro navegador.';

export function PushSettingsCard({ token }: Props) {
  const [iosInstall] = useState(() => needsIosHomeScreenInstall());
  const [state, setState] = useState<State>({ status: isPushSupported() || iosInstall ? 'loading' : 'hidden', publicKey: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (iosInstall) {
      let active = true;
      getPushPublicKey(token)
        .then((publicKey) => { if (active) setState({ status: publicKey ? 'ios-install' : 'hidden', publicKey: null }); })
        .catch(() => { if (active) setState({ status: 'hidden', publicKey: null }); });
      return () => { active = false; };
    }
    if (!isPushSupported()) return;
    let active = true;
    Promise.all([getPushPublicKey(token), getCurrentPushSubscription().catch(() => null)])
      .then(([publicKey, subscription]) => {
        if (!active) return;
        if (!publicKey) { setState({ status: 'hidden', publicKey: null }); return; }
        const status: DevicePushState = Notification.permission === 'denied' ? 'denied' : subscription && subscriptionMatchesKey(subscription, publicKey) ? 'on' : 'off';
        setState({ status, publicKey });
      })
      .catch(() => { if (active) setState({ status: 'hidden', publicKey: null }); });
    return () => { active = false; };
  }, [token, iosInstall]);

  if (state.status === 'hidden') return null;

  const toggle = async (enabled: boolean) => {
    if (!state.publicKey) return;
    setBusy(true);
    setError('');
    try {
      const status = enabled ? await enableDevicePush(token, state.publicKey) : await disableDevicePush(token);
      setState((current) => ({ ...current, status }));
      if (status === 'unavailable') setError('Não foi possível ativar agora. Recarregue a página e tente de novo.');
    } catch (failure) {
      // Erro do próprio navegador (ex.: "Registration failed - permission denied") vem em inglês e sem orientação.
      setError(failure instanceof DOMException ? BROWSER_REFUSED_MESSAGE : getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return <DataPanel className="system-settings-panel">
    <SettingsCardHeading icon={<BellRing size={19} />} eyebrow="Agenda" title="Notificações neste dispositivo"
      description="Avisa quando alguém enviar um aviso da agenda para você, mesmo com o HemoDinks fechado." />
    {state.status === 'loading' ? <p className="helper-text" role="status">Verificando este dispositivo…</p>
      : state.status === 'ios-install' ? <p className="helper-text">
        Para receber avisos no iPhone ou iPad, adicione o HemoDinks à tela de início: toque em <strong>Compartilhar</strong> e
        depois em <strong>Adicionar à Tela de Início</strong>. Abra o HemoDinks pelo ícone criado e ative os avisos aqui.</p>
      : state.status === 'denied' ? <p className="helper-text">As notificações estão bloqueadas neste navegador. Libere nas configurações do site para ativar.</p>
      : <CheckboxField label="Receber avisos da agenda neste dispositivo" checked={state.status === 'on'} disabled={busy}
        onCheckedChange={(value) => { void toggle(value); }} />}
    {error && <p className="helper-text" role="alert">{error}</p>}
    <p className="helper-text">O aviso não mostra paciente nem detalhes do evento: só indica que há algo novo na agenda. Vale para este navegador; ao sair do sistema ele é desligado.</p>
  </DataPanel>;
}
