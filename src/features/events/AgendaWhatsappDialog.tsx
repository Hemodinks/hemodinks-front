import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useId } from 'react';
import type { AgendaEvent } from '../../types';
import { getPaciente } from '../../services';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, Button } from '../../shared/components/ui';
import { getErrorMessage } from '../../shared/utils/formatters';
import { PatientWhatsappDialog } from '../patients/whatsapp/PatientWhatsappDialog';
import { eventStartDate } from './agendaUtils';

const pad = (value: number) => String(value).padStart(2, '0');

// #417: da agenda, o WhatsApp do paciente vinculado já vem com a data e a hora do evento (hora local).
export function AgendaWhatsappDialog({ token, agendaEvent, onClose }: { token: string; agendaEvent: AgendaEvent; onClose: () => void }) {
  const titleId = useId();
  const pacienteId = agendaEvent.pacienteId!;
  const paciente = useQuery({ queryKey: ['agendaWhatsappPaciente', token, pacienteId], queryFn: () => getPaciente(pacienteId, token), staleTime: 0 });
  const start = new Date(agendaEvent.start);
  const inicial = { modelo: 'preOperatorio' as const, data: eventStartDate(agendaEvent), hora: agendaEvent.isAllDay ? '' : `${pad(start.getHours())}:${pad(start.getMinutes())}` };

  if (paciente.data) return <PatientWhatsappDialog token={token} paciente={paciente.data} inicial={inicial} onClose={onClose} />;
  return createPortal(<Modal titleId={titleId} className="patient-whatsapp-modal" onClose={onClose}>
    <h2 id={titleId}>Mensagem no WhatsApp</h2>
    {paciente.isError ? <AlertMessage type="error">{getErrorMessage(paciente.error)}</AlertMessage> : <p role="status">Carregando dados do paciente…</p>}
    <div><Button variant="ghost" onClick={onClose}>Fechar</Button></div>
  </Modal>, document.body);
}
