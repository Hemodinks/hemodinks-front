import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthSession } from '../../types';
import { useConsent } from '../privacy/ConsentProvider';
import { type ClockTimeZone, detectClockTimeZone, isClockTimeZone } from './clockTime';

// Horário do Painel inicial: exibir ou não, fuso e horário de verão manual. Mesmo armazenamento da calculadora
// (por clínica e usuário, só com o consentimento de preferências; sem ele vale só na sessão).
const STORAGE_KEY = 'hemodinks.clock.preference';
const STORAGE_VERSION = 1;

export type ClockSettings = { visible: boolean; timeZone: ClockTimeZone; daylightSaving: boolean };
type Preference = ClockSettings & { update: (changes: Partial<ClockSettings>) => void };
type SettingsMap = Record<string, ClockSettings>;
const ClockPreferenceContext = createContext<Preference | null>(null);

const defaults = (): ClockSettings => ({ visible: true, timeZone: detectClockTimeZone(), daylightSaving: false });

function isSettings(value: unknown): value is ClockSettings {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return typeof record.visible === 'boolean' && typeof record.daylightSaving === 'boolean' && isClockTimeZone(record.timeZone);
}

function readSettings(): SettingsMap {
  try {
    const record: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!record || typeof record !== 'object' || !('version' in record) || record.version !== STORAGE_VERSION
      || !('scopes' in record) || !record.scopes || typeof record.scopes !== 'object' || Array.isArray(record.scopes)) return {};
    return Object.fromEntries(Object.entries(record.scopes)
      .filter((entry): entry is [string, ClockSettings] => /^(?:none|\d+):\d+$/.test(entry[0]) && isSettings(entry[1])));
  } catch {
    return {};
  }
}

export function ClockPreferenceProvider({ session, children }: { session: AuthSession; children: ReactNode }) {
  const scope = `${session.user.clinicaId ?? 'none'}:${session.user.id}`;
  return <ScopedClockPreference key={scope} scope={scope}>{children}</ScopedClockPreference>;
}

function ScopedClockPreference({ scope, children }: { scope: string; children: ReactNode }) {
  const { consent } = useConsent();
  const canPersist = consent?.preferences === true;
  const [settings, setSettings] = useState<ClockSettings>(() => (canPersist ? readSettings()[scope] : undefined) ?? defaults());

  useEffect(() => {
    try {
      if (!canPersist) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, scopes: { ...readSettings(), [scope]: settings } }));
    } catch {
      // Armazenamento indisponível ou cheio: a preferência continua valendo em memória.
    }
  }, [canPersist, scope, settings]);

  const value = useMemo<Preference>(() => ({
    ...settings,
    update: changes => setSettings(current => ({ ...current, ...changes })),
  }), [settings]);
  return <ClockPreferenceContext.Provider value={value}>{children}</ClockPreferenceContext.Provider>;
}

// Fora do provider (telas públicas, testes isolados) o relógio fica oculto.
export function useClockPreference() {
  return useContext(ClockPreferenceContext);
}
