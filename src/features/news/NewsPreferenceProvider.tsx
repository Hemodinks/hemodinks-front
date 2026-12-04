import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthSession } from '../../types';
import { useConsent } from '../privacy/ConsentProvider';

// Notícias de saúde no Painel inicial: exibir ou não. Preferência de cada usuário neste navegador,
// gravada só com o consentimento de preferências (mesmo modelo da calculadora e do clima).
const STORAGE_KEY = 'hemodinks.news.visibility';
const STORAGE_VERSION = 1;
type Preference = { visible: boolean; setVisible: (visible: boolean) => void };
const NewsPreferenceContext = createContext<Preference | null>(null);

function readScopes(): Record<string, boolean> {
  try {
    const record: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!record || typeof record !== 'object' || (record as { version?: unknown }).version !== STORAGE_VERSION) return {};
    const scopes = (record as { scopes?: unknown }).scopes;
    if (!scopes || typeof scopes !== 'object' || Array.isArray(scopes)) return {};
    return Object.fromEntries(Object.entries(scopes as Record<string, unknown>)
      .filter(([key, value]) => /^(?:none|\d+):\d+$/.test(key) && typeof value === 'boolean')) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function NewsPreferenceProvider({ session, children }: { session: AuthSession; children: ReactNode }) {
  const scope = `${session.user.clinicaId ?? 'none'}:${session.user.id}`;
  return <ScopedNewsPreference key={scope} scope={scope}>{children}</ScopedNewsPreference>;
}

function ScopedNewsPreference({ scope, children }: { scope: string; children: ReactNode }) {
  const { consent } = useConsent();
  const canPersist = consent?.preferences === true;
  const [visible, setVisible] = useState(() => canPersist ? readScopes()[scope] ?? true : true);

  useEffect(() => {
    try {
      if (!canPersist) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, scopes: { ...readScopes(), [scope]: visible } }));
    } catch {
      // Armazenamento indisponível: a preferência continua valendo em memória.
    }
  }, [canPersist, scope, visible]);

  const value = useMemo(() => ({ visible, setVisible }), [visible]);
  return <NewsPreferenceContext.Provider value={value}>{children}</NewsPreferenceContext.Provider>;
}

export function useNewsPreference() {
  return useContext(NewsPreferenceContext);
}
