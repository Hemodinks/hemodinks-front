import type { Dispatch, SetStateAction } from 'react';
import type { AgendaMedicalUser } from '../../types';
import { CheckboxField, SelectField } from '../../shared/components/ui';
import { formatPersonName } from '../../shared/utils/formatters';
import { AgendaFormSection } from './AgendaFormSection';
import type { AgendaFormData } from './agendaUtils';

const PERIODS = [['15', 'A cada 15 minutos'], ['60', 'A cada 1 hora'], ['360', 'A cada 6 horas'], ['720', 'A cada 12 horas'],
  ['1440', 'A cada 1 dia'], ['2880', 'A cada 2 dias'], ['10080', 'A cada 7 dias']] as const;

type Props = { formData: AgendaFormData; medicalUsers: AgendaMedicalUser[]; setFormData: Dispatch<SetStateAction<AgendaFormData>> };
// Dois interruptores com legenda curta (antes "Receber lembretes" e "Enviar lembretes aos médicos" pareciam a mesma
// coisa); a repetição só aparece com algum lembrete ligado e a explicação longa virou uma linha.
export function AgendaReminderSettings({ formData, medicalUsers, setFormData }: Props) {
  const set = (patch: Partial<AgendaFormData>) => setFormData((current) => ({ ...current, ...patch }));
  const anyReminder = formData.notifyUser || formData.notifyMedicalProfile;
  const period = PERIODS.find(([value]) => value === formData.reminderPeriodMinutes)?.[1] ?? `A cada ${formData.reminderPeriodMinutes} minutos`;
  const summary = anyReminder ? [formData.notifyUser && 'Para você', formData.notifyMedicalProfile && 'Para os médicos', period.toLowerCase()]
    .filter(Boolean).join(' · ') : 'Sem lembretes';
  return <AgendaFormSection className="agenda-reminder-section" title="Notificações e lembretes" summary={summary}>
    <div className="agenda-switch">
      <CheckboxField className="agenda-switch-input" label="Receber lembretes" checked={formData.notifyUser}
        aria-describedby="agenda-reminder-self-hint" onCheckedChange={(checked) => set({ notifyUser: checked })} />
      <small id="agenda-reminder-self-hint">Você recebe os lembretes deste evento.</small>
    </div>
    <div className="agenda-switch">
      <CheckboxField className="agenda-switch-input" label="Enviar lembretes aos médicos" checked={formData.notifyMedicalProfile}
        aria-describedby="agenda-reminder-medical-hint" onCheckedChange={(checked) => set({ notifyMedicalProfile: checked })} />
      <small id="agenda-reminder-medical-hint">Somente médicos ativos da clínica (no acesso por equipe, os da equipe).</small>
    </div>

    {formData.notifyMedicalProfile && (
      <SelectField className="agenda-compact-field" label="Médicos que receberão lembretes" value={formData.medicalUserId}
        onChange={(event) => set({ medicalUserId: event.target.value })}>
        <option value="">Todos os médicos disponíveis para você</option>
        {medicalUsers.map((user) => <option key={user.id} value={user.id}>{formatPersonName(user.nome)}</option>)}
      </SelectField>
    )}

    {anyReminder && (
      <div className="agenda-reminder-details">
        <SelectField className="agenda-compact-field" label="Repetir lembrete" value={formData.reminderPeriodMinutes}
          aria-describedby="agenda-reminder-period-hint" onChange={(event) => set({ reminderPeriodMinutes: event.target.value })}>
          {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          {formData.reminderPeriodMinutes && !PERIODS.some(([value]) => value === formData.reminderPeriodMinutes) &&
            <option value={formData.reminderPeriodMinutes}>A cada {formData.reminderPeriodMinutes} minutos</option>}
        </SelectField>
        <small id="agenda-reminder-period-hint">
          Começam 2 dias antes do evento (ou no próximo processamento, se essa data já passou) e se repetem até ele ser concluído.
          {formData.isAllDay && ` No dia inteiro, contam a partir do primeiro instante válido da data no fuso ${formData.timeZoneId}; a antecedência continua sendo de 48 horas.`}
          {!formData.notifyUser && ' Você não receberá lembretes; a repetição vale para os médicos escolhidos.'}
        </small>
      </div>
    )}
  </AgendaFormSection>;
}
