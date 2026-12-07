import type { Dispatch, SetStateAction } from 'react';
import type { AgendaNotificationRecipientOptions } from '../../types';
import { Button, CheckboxField, SelectField, TextareaField } from '../../shared/components/ui';
import type { AgendaFormData } from './agendaUtils';
import type { AgendaRecipientSearch } from './useAgendaRecipients';
import { AgendaRecipientUsers } from './AgendaRecipientUsers';
import { AgendaFormSection } from './AgendaFormSection';
import { pluralize } from '../../shared/utils/pluralize';

type Props = {
  formData: AgendaFormData; setFormData: Dispatch<SetStateAction<AgendaFormData>>;
  notificationRecipientOptions: AgendaNotificationRecipientOptions | null;
  notificationRecipientsLoading: boolean; notificationRecipientsError: string;
  recipientSearch?: AgendaRecipientSearch; editing?: boolean;
  onToggleNotificationUser: (id: number) => void; onToggleNotificationGroup: (id: number) => void;
};

// Ordem: para quem enviar → mensagem (só quando há destinatário) → também por e-mail.
export function AgendaRecipients({ formData, setFormData, notificationRecipientOptions: options, recipientSearch, editing,
  notificationRecipientsLoading: loading, notificationRecipientsError: error, onToggleNotificationUser, onToggleNotificationGroup }: Props) {
  const hasRecipients = formData.notifyAllAllowedRecipients || formData.notificationUserIds.length > 0 || formData.notificationGroupIds.length > 0;
  const selectPage = (ids: number[], select: boolean) => setFormData(current => ({ ...current,
    notificationUserIds: select ? [...current.notificationUserIds, ...ids.filter(id => !current.notificationUserIds.includes(id))]
      : current.notificationUserIds.filter(id => !ids.includes(id)) }));
  const users = formData.notificationUserIds.length; const groups = formData.notificationGroupIds.length;
  const summary = [formData.notifyAllAllowedRecipients ? 'Todos os destinatários permitidos'
    : users || groups ? [users && pluralize(users, 'usuário', 'usuários'), groups && pluralize(groups, 'grupo', 'grupos')].filter(Boolean).join(' e ')
      : 'Nenhum destinatário', !editing && formData.sendEmailOnCreate && 'também por e-mail'].filter(Boolean).join(' · ');
  return <AgendaFormSection className="agenda-notification-section" data-tour="agenda-notifications" title="Destinatários" summary={summary}>
    <p className="agenda-form-hint">{editing ? 'Ao salvar, uma nova mensagem será enviada aos destinatários escolhidos. Os envios anteriores são preservados.'
      : 'Avise pessoas ao criar o evento. Esta seleção é independente dos lembretes.'}</p>
    <SelectField className="agenda-compact-field" label="Enviar notificação para" value={formData.notifyAllAllowedRecipients ? 'all' : 'specific'}
      onChange={event => setFormData(current => ({ ...current, notifyAllAllowedRecipients: event.target.value === 'all' }))}>
      <option value="specific">Usuários específicos</option>
      <option value="all">{options?.allRecipientsLabel || 'Todos os destinatários permitidos'}</option>
    </SelectField>
    {formData.notifyAllAllowedRecipients ? <p role="status" className="agenda-form-hint">Todos os destinatários permitidos da clínica atual receberão a mensagem.</p>
      : <AgendaRecipientUsers query={recipientSearch} options={options} selectedIds={formData.notificationUserIds}
        loading={loading} error={error} onToggle={onToggleNotificationUser} onSelectPage={selectPage} />}
    {options && options.groups.length > 0 && <div className="agenda-recipient-group">
      <strong>Grupos médicos</strong>
      <p className="agenda-form-hint">{formData.notificationGroupIds.length} grupos selecionados. Somente membros ativos permitidos recebem a mensagem, sem envios duplicados.</p>
      <div className="agenda-recipient-list">
        {options.groups.map(group => <CheckboxField key={group.id} label={`${group.nome} (${group.membrosCount})`}
          checked={formData.notificationGroupIds.includes(group.id)} onCheckedChange={() => onToggleNotificationGroup(group.id)} />)}
      </div>
    </div>}
    {(formData.notificationUserIds.length > 0 || formData.notificationGroupIds.length > 0) &&
      <Button type="button" variant="ghost" className="agenda-recipient-clear"
        onClick={() => setFormData(current => ({ ...current, notificationUserIds: [], notificationGroupIds: [] }))}>Limpar seleção individual e grupos</Button>}

    {hasRecipients ? <div className="agenda-recipient-message">
      <TextareaField label="Mensagem da notificação" value={formData.notificationMessage} rows={3}
        onValueChange={value => setFormData(current => ({ ...current, notificationMessage: value.slice(0, 500) }))}
        aria-describedby="agenda-message-count" maxLength={500} placeholder="Explique a reunião, evento, auditoria ou videoconferência." />
      <small id="agenda-message-count">{formData.notificationMessage.length}/500 caracteres</small>
    </div> : <p className="agenda-form-hint agenda-recipient-message-hint">Escolha os destinatários para escrever a mensagem.</p>}

    {!editing && <div className="agenda-recipient-group">
      <CheckboxField label="Notificar participantes por e-mail ao criar o evento" checked={formData.sendEmailOnCreate}
        onCheckedChange={checked => setFormData(current => ({ ...current, sendEmailOnCreate: checked }))} />
      {formData.sendEmailOnCreate && <p role="status" className="agenda-form-hint">Os e-mails serão solicitados após salvar o evento, usando apenas destinatários autorizados. A confirmação da fila não garante entrega.</p>}
    </div>}
  </AgendaFormSection>;
}
