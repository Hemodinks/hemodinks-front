import { useEffect, useMemo, useRef, useState } from 'react';
import { CloudSun, MapPin } from 'lucide-react';
import { getClimaMunicipios, type MunicipioClima } from '../../services';
import { CheckboxField, DataPanel, SelectField } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from '../settings/SettingsCardHeading';
import { useWeatherPreference } from './WeatherPreferenceProvider';
import { useSettingsSave } from '../settings/SettingsSaveFeedback';
import './weather.css';

// Capitais por UF (código IBGE): sugeridas ao trocar o estado.
export const CAPITAIS: Record<string, number> = {
  AC: 1200401, AL: 2704302, AM: 1302603, AP: 1600303, BA: 2927408, CE: 2304400, DF: 5300108, ES: 3205309, GO: 5208707,
  MA: 2111300, MG: 3106200, MS: 5002704, MT: 5103403, PA: 1501402, PB: 2507507, PE: 2611606, PI: 2211001, PR: 4106902,
  RJ: 3304557, RN: 2408102, RO: 1100205, RR: 1400100, RS: 4314902, SC: 4205407, SE: 2800308, SP: 3550308, TO: 1721000,
};
const UFS = Object.keys(CAPITAIS).sort();
type CitiesState = { uf: string; items: MunicipioClima[]; error: string };

const initial = (name: string) => name.normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toUpperCase();

// Cidades agrupadas pela letra inicial (sem acento), na ordem alfabética do IBGE.
export function groupByInitial(items: MunicipioClima[]) {
  const groups = new Map<string, MunicipioClima[]>();
  for (const item of items) {
    const letter = initial(item.nome);
    groups.set(letter, [...(groups.get(letter) ?? []), item]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
}

// Opções → Painel inicial e ferramentas: exibir ou não o clima no Painel inicial e a cidade da previsão.
export function WeatherSettingsCard({ token }: { token: string }) {
  const preference = useWeatherPreference();
  const notifySaved = useSettingsSave();
  const notifyRef = useRef(notifySaved);
  useEffect(() => { notifyRef.current = notifySaved; });
  const [uf, setUf] = useState(preference?.city?.uf ?? '');
  const [cities, setCities] = useState<CitiesState | null>(null);
  // Estado recém-escolhido pelo usuário: quando a lista dele chegar, sugere a capital.
  const suggestFor = useRef('');
  const setCityRef = useRef(preference?.setCity);
  const cityRef = useRef(preference?.city ?? null);
  useEffect(() => { setCityRef.current = preference?.setCity; cityRef.current = preference?.city ?? null; });

  useEffect(() => {
    if (!uf) return;
    let active = true;
    Promise.resolve().then(() => getClimaMunicipios(token, uf))
      .then(items => {
        if (!active) return;
        const list = items ?? [];
        setCities({ uf, items: list, error: '' });
        if (suggestFor.current !== uf) return;
        suggestFor.current = '';
        const capital = list.find(item => item.codigo === CAPITAIS[uf]);
        if (capital) {
          const anterior = cityRef.current ? `${cityRef.current.nome}/${cityRef.current.uf}` : null;
          setCityRef.current?.({ codigo: capital.codigo, nome: capital.nome, uf });
          notifyRef.current('cidade do clima', { chave: 'clima-cidade', de: anterior, para: `${capital.nome}/${uf}` });
        }
      })
      .catch(error => { if (active) setCities({ uf, items: [], error: getErrorMessage(error) }); });
    return () => { active = false; };
  }, [token, uf]);

  const loaded = cities?.uf === uf ? cities : null;
  const groups = useMemo(() => groupByInitial(loaded?.items ?? []), [loaded]);
  if (!preference) return null;
  const selected = preference.city?.uf === uf ? String(preference.city.codigo) : '';
  const capitalCode = CAPITAIS[uf];

  return <DataPanel className="system-settings-panel weather-settings-card">
    <div className="weather-settings-intro">
      <SettingsCardHeading icon={<CloudSun size={19} />} eyebrow="Painel inicial" title="Clima e tempo"
        description="Previsão e avisos oficiais do INMET para a sua cidade, ao lado da saudação." />
      <CheckboxField label="Exibir clima e tempo no Painel inicial" checked={preference.enabled}
        onCheckedChange={value => { notifySaved('preferência do clima', { chave: 'clima', de: preference.enabled ? 'exibir' : 'ocultar', para: value ? 'exibir' : 'ocultar' }); preference.setEnabled(value); }} />
      <p className="helper-text">Vale só para você, neste navegador. Dados do INMET e do IBGE.</p>
    </div>

    {preference.enabled && <div className="weather-settings-location">
      <div className="weather-settings-fields">
        <SelectField label="Estado" value={uf} onChange={event => { suggestFor.current = event.target.value; setUf(event.target.value); }}>
          <option value="">UF</option>
          {UFS.map(item => <option key={item} value={item}>{item}</option>)}
        </SelectField>
        <SelectField label="Cidade" value={selected} disabled={!uf || !loaded || loaded.items.length === 0}
          onChange={event => {
            const city = loaded?.items.find(item => String(item.codigo) === event.target.value);
            const anterior = preference.city ? `${preference.city.nome}/${preference.city.uf}` : null;
            preference.setCity(city ? { codigo: city.codigo, nome: city.nome, uf } : null);
            notifySaved('cidade do clima', city ? { chave: 'clima-cidade', de: anterior, para: `${city.nome}/${uf}` } : undefined);
          }}>
          <option value="">{!uf ? 'Escolha o estado' : !loaded ? 'Carregando…' : 'Escolha a cidade'}</option>
          {groups.map(([letter, items]) => <optgroup key={letter} label={letter}>
            {items.map(item => <option key={item.codigo} value={item.codigo}>{item.nome}{item.codigo === capitalCode ? ' (capital)' : ''}</option>)}
          </optgroup>)}
        </SelectField>
      </div>
      {loaded?.error && <p className="helper-text" role="alert">{loaded.error}</p>}
      <p className={`weather-settings-current${preference.city ? '' : ' is-empty'}`}>
        <MapPin size={15} aria-hidden="true" />
        <span>{preference.city ? <>Previsão de <strong>{preference.city.nome}, {preference.city.uf}</strong></> : 'Nenhuma cidade escolhida'}</span>
      </p>
    </div>}
  </DataPanel>;
}
