import type { AgendaRecipientSearch } from './useAgendaRecipients';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import {
  ChevronLeft, UserRound, X,
} from 'lucide-react';
import type { AgendaMedicalUser, AgendaNotificationRecipientOptions } from '../../types';
import { Button, FormPanel } from '../../shared/components/ui';
import { AgendaReminderSettings } from './AgendaReminderSettings';
import { AgendaRecipients } from './AgendaRecipients';
import { AgendaFormActions } from './AgendaFormActions';
import { AgendaScheduleFields } from './AgendaScheduleFields';
import type { AgendaFieldErrors, AgendaScheduleField } from './agendaDateTime';
import type { AgendaFormData } from './agendaUtils';

type AgendaEventFormProps = {
  editingEventId: number | null;
  formData: AgendaFormData;
  formLoading: boolean;
  fieldErrors: AgendaFieldErrors;
  onScheduleChange: (field: AgendaScheduleField, value: string) => void;
  medicalUsers: AgendaMedicalUser[];
  notificationRecipientOptions: AgendaNotificationRecipientOptions | null;
  notificationRecipientsLoading: boolean;
  notificationRecipientsError: string;
  recipientSearch?: AgendaRecipientSearch;
  setFormData: Dispatch<SetStateAction<AgendaFormData>>;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onOpenCalendarSection: () => void;
  onResetForm: () => void;
  onToggleNotificationUser: (userId: number) => void;
  onToggleNotificationGroup: (groupId: number) => void;
};

export function AgendaEventForm({
  editingEventId,
  formData,
  formLoading,
  fieldErrors,
  onScheduleChange,
  medicalUsers,
  notificationRecipientOptions,
  notificationRecipientsLoading,
  notificationRecipientsError,
  recipientSearch,
  setFormData,
  onSubmit,
  onOpenCalendarSection,
  onResetForm,
  onToggleNotificationUser,
  onToggleNotificationGroup,
}: AgendaEventFormProps) {
  const cancel = () => { onResetForm(); onOpenCalendarSection(); };
  return <FormPanel className="agenda-form-panel" data-tour="agenda-form">
    <div className="panel-title">
      <div><span className="eyebrow">{editingEventId ? 'Edição' : 'Cadastro'}</span>
        <h2>{editingEventId ? 'Editar evento' : 'Novo evento'}</h2></div>
      <Button type="button" variant="ghost" className="agenda-back-button" onClick={onOpenCalendarSection} disabled={formLoading}>
        <ChevronLeft size={17} />Voltar ao calendário
      </Button>
    </div>
    <form className="stack agenda-form" onSubmit={onSubmit} noValidate aria-busy={formLoading}>
      {formData.pacienteId ? <p className="agenda-patient-link" role="status">
        <UserRound size={16} aria-hidden="true" />
        <span>Vinculado ao paciente <strong>{formData.pacienteNome || `da ficha nº ${formData.pacienteId}`}</strong></span>
        <Button type="button" variant="ghost" onClick={() => setFormData(current => ({ ...current, pacienteId: null, pacienteNome: undefined }))}>
          <X size={15} aria-hidden="true" />Remover vínculo
        </Button>
      </p> : null}
      {/* Desktop: evento, data e lembretes à esquerda; destinatários à direita. Telas menores: uma coluna. */}
      <div className="agenda-form-columns">
        <div className="agenda-form-column">
          <AgendaScheduleFields formData={formData} errors={fieldErrors} onChange={onScheduleChange}
            onAllDayChange={value => setFormData(current => ({ ...current, isAllDay: value }))}
            onDescriptionChange={value => setFormData(current => ({ ...current, description: value }))} />
          <AgendaReminderSettings formData={formData} medicalUsers={medicalUsers} setFormData={setFormData} />
        </div>
        <div className="agenda-form-column">
          <AgendaRecipients recipientSearch={recipientSearch} editing={Boolean(editingEventId)} formData={formData} setFormData={setFormData}
            notificationRecipientOptions={notificationRecipientOptions} notificationRecipientsLoading={notificationRecipientsLoading}
            notificationRecipientsError={notificationRecipientsError} onToggleNotificationUser={onToggleNotificationUser}
            onToggleNotificationGroup={onToggleNotificationGroup} />
        </div>
      </div>
      <AgendaFormActions editing={Boolean(editingEventId)} loading={formLoading} onCancel={cancel} />
    </form>
  </FormPanel>;
}
