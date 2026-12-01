import type { ComponentProps } from 'react';
import { CheckboxField, TextareaField, TextField } from '../../shared/components/ui';
import type { AgendaFormData } from './agendaUtils';
import { suggestAgendaEnd, type AgendaFieldErrors, type AgendaScheduleField } from './agendaDateTime';

type Props = {
  formData: AgendaFormData;
  errors: AgendaFieldErrors;
  onChange: (field: AgendaScheduleField, value: string) => void;
  onAllDayChange: (value: boolean) => void;
  onDescriptionChange: (value: string) => void;
};

const DURATIONS = [{ minutes: 30, label: '30 min' }, { minutes: 60, label: '1 h' }, { minutes: 120, label: '2 h' }];

function ScheduleField({ field, error, className, ...props }: ComponentProps<typeof TextField> & {
  field: AgendaScheduleField; error?: string;
}) {
  const errorId = `agenda-${field}-error`;
  return <div className={className}>
    <TextField {...props} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} />
    {error && <small id={errorId} className="agenda-field-error" role="alert">{error}</small>}
  </div>;
}

export function AgendaScheduleFields({ formData, errors, onChange, onDescriptionChange, onAllDayChange }: Props) {
  const applyDuration = (minutes: number) => {
    const end = suggestAgendaEnd(formData.startDate, formData.startTime, minutes);
    if (!end) return;
    onChange('endDate', end.endDate);
    onChange('endTime', end.endTime);
  };
  const currentDuration = DURATIONS.find(({ minutes }) => {
    const end = suggestAgendaEnd(formData.startDate, formData.startTime, minutes);
    return end?.endDate === formData.endDate && end.endTime === formData.endTime;
  })?.minutes;
  return <>
    <fieldset className="agenda-form-section" data-tour="agenda-details">
      <legend>Informações do evento</legend>
      <ScheduleField field="title" label="Título" value={formData.title} maxLength={255} required
        error={errors.title} onValueChange={value => onChange('title', value.slice(0, 255))} />
      <TextareaField label="Descrição" value={formData.description} maxLength={2000} rows={3}
        onValueChange={value => onDescriptionChange(value.slice(0, 2000))} />
    </fieldset>
    <fieldset className="agenda-form-section">
      <legend>Data e horário</legend>
      <CheckboxField label="Evento de dia inteiro" checked={formData.isAllDay} onCheckedChange={onAllDayChange} />
      {formData.isAllDay && <p className="agenda-form-hint">As datas inicial e final estão incluídas. Fuso registrado para os lembretes: {formData.timeZoneId}.</p>}
      {/* Cada linha junta data e hora (Início | Hora e Término | Hora), em vez de quatro campos esticados. */}
      <div className={formData.isAllDay ? 'agenda-datetime-grid is-all-day' : 'agenda-datetime-grid'}>
        <ScheduleField field="startDate" label="Início" type="date" value={formData.startDate} required
          error={errors.startDate} onValueChange={value => onChange('startDate', value)} />
        {!formData.isAllDay && <ScheduleField field="startTime" className="agenda-time-field" label="Hora" type="time" value={formData.startTime} required
          error={errors.startTime} onValueChange={value => onChange('startTime', value)} />}
        <ScheduleField field="endDate" label="Término" type="date" value={formData.endDate} required
          error={errors.endDate} onValueChange={value => onChange('endDate', value)} />
        {!formData.isAllDay && <ScheduleField field="endTime" className="agenda-time-field" label="Hora" type="time" value={formData.endTime} required
          error={errors.endTime} onValueChange={value => onChange('endTime', value)} />}
      </div>
      {!formData.isAllDay && <div className="agenda-duration" role="group" aria-label="Duração do evento">
        <span>Duração</span>
        {DURATIONS.map(({ minutes, label }) => <button key={minutes} type="button" className="agenda-duration-chip"
          aria-pressed={currentDuration === minutes} onClick={() => applyDuration(minutes)}>{label}</button>)}
      </div>}
    </fieldset>
  </>;
}
