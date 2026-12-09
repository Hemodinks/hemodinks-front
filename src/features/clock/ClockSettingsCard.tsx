import { Clock3 } from 'lucide-react';
import { CheckboxField, DataPanel, SelectField } from '../../shared/components/ui';
import { SettingsCardHeading } from '../settings/SettingsCardHeading';
import { useSettingsSave } from '../settings/SettingsSaveFeedback';
import { useClockPreference } from './ClockPreferenceProvider';
import { CLOCK_TIME_ZONES, isClockTimeZone } from './clockTime';

// Opções → Configurações: relógio do cabeçalho (exibir, fuso e horário de verão manual).
export function ClockSettingsCard() {
  const preference = useClockPreference();
  const notifySaved = useSettingsSave();
  if (!preference) return null;

  return <DataPanel className="system-settings-panel">
    <SettingsCardHeading icon={<Clock3 size={19} />} eyebrow="Ferramentas" title="Horário"
      description="Relógio no topo da tela, ao lado do seu nome." />
    <CheckboxField label="Exibir horário atual" checked={preference.visible}
      onCheckedChange={value => { preference.update({ visible: value }); notifySaved('preferência de horário'); }} />
    <SelectField label="Fuso horário" value={preference.timeZone}
      onChange={event => {
        if (!isClockTimeZone(event.target.value)) return;
        preference.update({ timeZone: event.target.value });
        notifySaved('fuso horário');
      }}>
      {CLOCK_TIME_ZONES.map(zone => <option key={zone.id} value={zone.id}>{zone.label}</option>)}
    </SelectField>
    <CheckboxField label="Horário de verão (+1 hora)" checked={preference.daylightSaving}
      onCheckedChange={value => { preference.update({ daylightSaving: value }); notifySaved('preferência de horário de verão'); }} />
    <p className="helper-text">O Brasil não adota horário de verão desde 2019; marque só se ele voltar a valer no seu fuso.</p>
  </DataPanel>;
}
