import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Info, LoaderCircle } from 'lucide-react';
import { useConsent } from '../privacy/ConsentProvider';
import { registrarAlteracaoConfiguracao, type ConfiguracaoAlteracao } from '../../services';

// Retorno visível ao mudar uma preferência em Opções → Configurações: "Salvando…" e depois "salva".
// As preferências desta tela ficam no navegador; sem o consentimento de preferências valem só na sessão, e o aviso diz isso.
type Phase = { kind: 'saving' | 'saved'; label: string; id: number } | null;
type Notify = (label: string, alteracao?: ConfiguracaoAlteracao) => void;
const SettingsSaveContext = createContext<Notify | null>(null);

export const SAVING_MS = 450;
export const SAVED_MS = 2600;

// Com `alteracao`, a mudança também vai para a auditoria de configurações da clínica (falha ali não afeta o usuário).
export function SettingsSaveProvider({ token, children }: { token?: string; children: ReactNode }) {
  const { consent } = useConsent();
  const persisted = consent?.preferences === true;
  const [phase, setPhase] = useState<Phase>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; };
  useEffect(() => clearTimers, []);

  const notify = useCallback<Notify>((label, alteracao) => {
    if (token && alteracao && alteracao.de !== alteracao.para) {
      void Promise.resolve().then(() => registrarAlteracaoConfiguracao(token, alteracao)).catch(() => undefined);
    }
    clearTimers();
    const id = Date.now();
    setPhase({ kind: 'saving', label, id });
    timers.current.push(window.setTimeout(() => setPhase({ kind: 'saved', label, id }), SAVING_MS));
    timers.current.push(window.setTimeout(() => setPhase(current => current?.id === id ? null : current), SAVING_MS + SAVED_MS));
  }, [token]);

  return <SettingsSaveContext.Provider value={notify}>
    {children}
    {/* No body: a área de conteúdo corta elementos fixos. */}
    {createPortal(<div className="settings-save-status" role="status" aria-live="polite">
      {phase && <span className={`settings-save-pill is-${phase.kind}${!persisted && phase.kind === 'saved' ? ' is-session' : ''}`}>
        {phase.kind === 'saving' ? <LoaderCircle size={16} className="settings-save-spinner" aria-hidden="true" />
          : persisted ? <CheckCircle2 size={16} aria-hidden="true" /> : <Info size={16} aria-hidden="true" />}
        {phase.kind === 'saving' ? `Salvando ${phase.label}…`
          : persisted ? `${capitalize(phase.label)} salva neste navegador.`
          : `${capitalize(phase.label)} aplicada só nesta sessão (o navegador não está autorizado a guardar preferências).`}
      </span>}
    </div>, document.body)}
  </SettingsSaveContext.Provider>;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Sem o provider (ex.: componente usado fora de Opções) vira no-op.
export function useSettingsSave() {
  return useContext(SettingsSaveContext) ?? noop;
}
const noop = () => {};
