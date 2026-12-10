import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import type { AuthSession } from '../../types';
import { useConsent } from '../privacy/ConsentProvider';

// Clima no Painel inicial: exibir ou não e a cidade escolhida. Preferência de cada usuário neste navegador,
// guardada só com o consentimento de preferências (mesmo modelo da calculadora).
const STORAGE_KEY = 'hemodinks.weather';
const STORAGE_VERSION = 1;

export type WeatherCity = { codigo: number; nome: string; uf: string };
type WeatherSettings = { enabled: boolean; city: WeatherCity | null };
type Preference = WeatherSettings & { setEnabled: (enabled: boolean) => void; setCity: (city: WeatherCity | null) => void };
const defaults: WeatherSettings = { enabled: true, city: null };
const WeatherPreferenceContext = createContext<Preference | null>(null);

function isCity(value: unknown): value is WeatherCity {
  if (!value || typeof value !== 'object') return false;
  const city = value as Record<string, unknown>;
  return typeof city.codigo === 'number' && city.codigo >= 1_100_000 && city.codigo <= 5_399_999
    && typeof city.nome === 'string' && city.nome.length > 0 && city.nome.length <= 80
    && typeof city.uf === 'string' && /^[A-Z]{2}$/.test(city.uf);
}

function readScopes(): Record<string, WeatherSettings> {
  try {
    const record: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (!record || typeof record !== 'object' || (record as { version?: unknown }).version !== STORAGE_VERSION) return {};
    const scopes = (record as { scopes?: unknown }).scopes;
    if (!scopes || typeof scopes !== 'object' || Array.isArray(scopes)) return {};
    return Object.fromEntries(Object.entries(scopes as Record<string, unknown>)
      .filter(([key, value]) => /^(?:none|\d+):\d+$/.test(key) && !!value && typeof value === 'object'
        && typeof (value as { enabled?: unknown }).enabled === 'boolean')
      .map(([key, value]) => {
        const item = value as { enabled: boolean; city?: unknown };
        return [key, { enabled: item.enabled, city: isCity(item.city) ? item.city : null }];
      }));
  } catch {
    return {};
  }
}

export function WeatherPreferenceProvider({ session, children }: { session: AuthSession; children: ReactNode }) {
  const scope = `${session.user.clinicaId ?? 'none'}:${session.user.id}`;
  return <ScopedWeatherPreference key={scope} scope={scope}>{children}</ScopedWeatherPreference>;
}

function ScopedWeatherPreference({ scope, children }: { scope: string; children: ReactNode }) {
  const { consent } = useConsent();
  const canPersist = consent?.preferences === true;
  const [settings, setSettings] = useState<WeatherSettings>(() => canPersist ? readScopes()[scope] ?? defaults : defaults);

  useEffect(() => {
    try {
      if (!canPersist) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, scopes: { ...readScopes(), [scope]: settings } }));
    } catch {
      // Armazenamento indisponível: a preferência continua valendo em memória.
    }
  }, [canPersist, scope, settings]);

  const value = useMemo<Preference>(() => ({
    ...settings,
    setEnabled: (enabled) => setSettings(current => ({ ...current, enabled })),
    setCity: (city) => setSettings(current => ({ ...current, city })),
  }), [settings]);
  return <WeatherPreferenceContext.Provider value={value}>{children}</WeatherPreferenceContext.Provider>;
}

export function useWeatherPreference() {
  return useContext(WeatherPreferenceContext);
}
