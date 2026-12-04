import { Newspaper } from 'lucide-react';
import { CheckboxField, DataPanel } from '../../shared/components/ui';
import { SettingsCardHeading } from '../settings/SettingsCardHeading';
import { useNewsPreference } from './NewsPreferenceProvider';
import { useSettingsSave } from '../settings/SettingsSaveFeedback';

// Opções → Painel inicial e ferramentas: exibir ou não as notícias de saúde no Painel inicial.
export function NewsSettingsCard() {
  const preference = useNewsPreference();
  const notifySaved = useSettingsSave();
  if (!preference) return null;
  return <DataPanel className="system-settings-panel">
    <SettingsCardHeading icon={<Newspaper size={19} />} eyebrow="Painel inicial" title="Notícias de saúde"
      description="Manchetes da Agência Brasil e do Ministério da Saúde, com filtro para cirurgia e hospitais e para ANS e planos." />
    <CheckboxField label="Exibir notícias de saúde no Painel inicial" checked={preference.visible}
      onCheckedChange={value => { notifySaved('preferência das notícias', { chave: 'noticias', de: preference.visible ? 'exibir' : 'ocultar', para: value ? 'exibir' : 'ocultar' }); preference.setVisible(value); }} />
    <p className="helper-text">Vale só para você, neste navegador. As notícias abrem no site de origem.</p>
  </DataPanel>;
}
