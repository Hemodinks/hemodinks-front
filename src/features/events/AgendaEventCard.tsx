import { Bell, Check, Clock, ClipboardList, Mail, MessageCircle, Pencil, Trash2 } from 'lucide-react';
import type { AgendaEvent } from '../../types';
import { IconButton } from '../../shared/components/ui';
import { eventTime } from './agendaMonth';
import { formatDateTime, toDateKey, allDayEventLabel } from './agendaUtils';
import { AgendaAddToCalendar } from './AgendaAddToCalendar';
import type { SurgeryContext } from './calendarExport';

export type AgendaEventActions = {
  isAdmin: boolean; currentUserId: number;
  onNotifyEmail?: (event: AgendaEvent) => void;
  onComplete: (event: AgendaEvent) => void;
  onEdit: (event: AgendaEvent) => void;
  onDelete: (event: AgendaEvent) => void;
  /** #461: só para quem acessa Pacientes; abre a ficha do paciente vinculado. */
  onOpenPatient?: (pacienteId: number) => void;
  /** #416: iniciais e hospital para "Adicionar à minha agenda"; só para quem acessa Pacientes. */
  loadSurgeryContext?: (pacienteId: number) => Promise<SurgeryContext>;
  /** #417: mensagem no WhatsApp do paciente vinculado (perfis que operam pacientes). */
  onWhatsapp?: (event: AgendaEvent) => void;
};
export function AgendaEventCard({ agendaEvent, isAdmin, currentUserId, onComplete, onEdit, onDelete, onNotifyEmail, onOpenPatient, loadSurgeryContext, onWhatsapp, idSuffix }: AgendaEventActions & { agendaEvent: AgendaEvent; idSuffix?: string }) {
  const canManage = isAdmin || agendaEvent.userId === currentUserId;
  return (
    <article className={`agenda-event-item ${agendaEvent.isCompleted ? 'completed' : ''}`} key={agendaEvent.id} id={`agenda-event-${agendaEvent.id}${idSuffix ? `-${idSuffix}` : ''}`} tabIndex={-1}>
      <div className="agenda-event-main">
        <span className="agenda-event-time">
          <Clock size={15} />
          {agendaEvent.isAllDay ? allDayEventLabel(agendaEvent) : toDateKey(new Date(agendaEvent.start)) === toDateKey(new Date(agendaEvent.end)) ? `${eventTime(agendaEvent.start)} - ${eventTime(agendaEvent.end)}` : `${formatDateTime(agendaEvent.start)} - ${formatDateTime(agendaEvent.end)}`}
        </span>
        <strong>{agendaEvent.title}</strong>
        {agendaEvent.userName && <span className={`agenda-event-owner${agendaEvent.userId === currentUserId ? ' is-own' : ''}`}>Responsável: {agendaEvent.userName}</span>}
        {agendaEvent.description && <p>{agendaEvent.description}</p>}
        <div className="agenda-event-meta">
          {!agendaEvent.isCompleted && (agendaEvent.notifyUser || agendaEvent.notifyMedicalProfile) && <span><Bell size={14} /> Lembrete ativo</span>}
          {agendaEvent.notifyMedicalProfile && <span><Bell size={14} /> {agendaEvent.medicalUserName || 'Perfil médico'}</span>}
          {agendaEvent.isCompleted && <span><Check size={14} /> Concluido</span>}
        </div>
        {agendaEvent.pacienteId && onOpenPatient ? <button type="button" className="agenda-event-patient" onClick={() => onOpenPatient(agendaEvent.pacienteId!)}>
          <ClipboardList size={15} aria-hidden="true" />Abrir ficha do paciente
        </button> : null}
        {agendaEvent.pacienteId && !agendaEvent.isCompleted && onWhatsapp ? <button type="button" className="agenda-event-patient" onClick={() => onWhatsapp(agendaEvent)}>
          <MessageCircle size={15} aria-hidden="true" />WhatsApp do paciente
        </button> : null}
        {!agendaEvent.isCompleted && <AgendaAddToCalendar agendaEvent={agendaEvent} loadSurgeryContext={loadSurgeryContext} />}
      </div>
      {canManage && (
        <div className="agenda-event-actions">
          {!agendaEvent.isCompleted && (
            <IconButton label="Concluir" tone="muted" onClick={() => onComplete(agendaEvent)}>
              <Check size={17} />
            </IconButton>
          )}
          {!agendaEvent.isCompleted && onNotifyEmail && <IconButton label="Notificar por e-mail" onClick={() => onNotifyEmail(agendaEvent)}>
            <Mail size={17} />
          </IconButton>}
          <IconButton label="Editar" tone="muted" onClick={() => onEdit(agendaEvent)}>
            <Pencil size={17} />
          </IconButton>
          <IconButton label="Excluir" tone="danger" onClick={() => onDelete(agendaEvent)}>
            <Trash2 size={17} />
          </IconButton>
        </div>
      )}
    </article>
  );
}
