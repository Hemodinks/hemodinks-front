import { useEffect, useState } from 'react';
import { CloudSun, MapPin } from 'lucide-react';
import { getClimaMunicipios, type MunicipioClima } from '../../services';
import { CheckboxField, DataPanel, SelectField } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from '../settings/SettingsCardHeading';
import { useWeatherPreference } from './WeatherPreferenceProvider';
import './weather.css';

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR',
  'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
type CitiesState = { uf: string; items: MunicipioClima[]; error: string };

// Opções → Aparência e preferências: exibir ou não o clima no Painel inicial e a cidade da previsão.
export function WeatherSettingsCard({ token }: { token: string }) {
  const preference = useWeatherPreference();
  const [uf, setUf] = useState(preference?.city?.uf ?? '');
  const [cities, setCities] = useState<CitiesState | null>(null);

  useEffect(() => {
    if (!uf) return;
    let active = true;
    Promise.resolve().then(() => getClimaMunicipios(token, uf))
      .then(items => { if (active) setCities({ uf, items: items ?? [], error: '' }); })
      .catch(error => { if (active) setCities({ uf, items: [], error: getErrorMessage(error) }); });
    return () => { active = false; };
  }, [token, uf]);

  if (!preference) return null;
  const loaded = cities?.uf === uf ? cities : null;
  const selected = preference.city?.uf === uf ? String(preference.city.codigo) : '';

  return <DataPanel className="system-settings-panel">
    <SettingsCardHeading icon={<CloudSun size={19} />} eyebrow="Painel inicial" title="Clima e tempo"
      description="Previsão oficial do INMET para a sua cidade, ao lado da saudação." />
    <CheckboxField label="Exibir clima e tempo no Painel inicial" checked={preference.enabled} onCheckedChange={preference.setEnabled} />
    {preference.enabled && <>
      <div className="weather-settings-fields">
        <SelectField label="Estado" value={uf} onChange={event => setUf(event.target.value)}>
          <option value="">UF</option>
          {UFS.map(item => <option key={item} value={item}>{item}</option>)}
        </SelectField>
        <SelectField label="Cidade" value={selected} disabled={!uf || !loaded || loaded.items.length === 0}
          onChange={event => {
            const city = loaded?.items.find(item => String(item.codigo) === event.target.value);
            preference.setCity(city ? { codigo: city.codigo, nome: city.nome, uf } : null);
          }}>
          <option value="">{!uf ? 'Escolha o estado' : !loaded ? 'Carregando cidades...' : 'Escolha a cidade'}</option>
          {loaded?.items.map(item => <option key={item.codigo} value={item.codigo}>{item.nome}</option>)}
        </SelectField>
      </div>
      {loaded?.error && <p className="helper-text" role="alert">{loaded.error}</p>}
      {preference.city && <p className="weather-settings-current"><MapPin size={14} aria-hidden="true" />{preference.city.nome}, {preference.city.uf}</p>}
    </>}
    <p className="helper-text">Vale só para você, neste navegador. Dados do INMET e do IBGE.</p>
  </DataPanel>;
}
