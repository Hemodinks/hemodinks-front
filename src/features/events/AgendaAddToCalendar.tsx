import { useState } from 'react';
import { CalendarPlus, Download, ExternalLink } from 'lucide-react';
import type { AgendaEvent } from '../../types';
import { buildSurgeryCalendarEvent, downloadIcs, googleCalendarUrl, type SurgeryContext } from './calendarExport';

type Props = {
  agendaEvent: AgendaEvent;
  /** Lê iniciais e hospital da ficha (rota já existente). Ausente para quem não acessa Pacientes: sai só "Cirurgia". */
  loadSurgeryContext?: (pacienteId: number) => Promise<SurgeryContext>;
};
type ContextState = { status: 'idle' | 'loading' | 'ready'; context: SurgeryContext | null };

// #416: um evento por cirurgia, gerado no navegador. Os dados da ficha são lidos ao abrir as opções, para o link do
// Google já estar pronto no clique (abrir aba depois de uma espera faz o navegador bloquear a janela).
export function AgendaAddToCalendar({ agendaEvent, loadSurgeryContext }: Props) {
  const [state, setState] = useState<ContextState>({ status: 'idle', context: null });
  const pacienteId = agendaEvent.pacienteId;
  if (!pacienteId) return null;

  const handleToggle = (open: boolean) => {
    if (!open || state.status !== 'idle') return;
    if (!loadSurgeryContext) { setState({ status: 'ready', context: null }); return; }
    setState({ status: 'loading', context: null });
    loadSurgeryContext(pacienteId)
      .then(context => setState({ status: 'ready', context }))
      .catch(() => setState({ status: 'ready', context: null }));
  };

  const ready = state.status === 'ready';
  const exportEvent = buildSurgeryCalendarEvent(agendaEvent, state.context);
  return (
    <details className="agenda-add-calendar" onToggle={event => handleToggle(event.currentTarget.open)}>
      <summary><CalendarPlus size={15} aria-hidden="true" />Adicionar à minha agenda</summary>
      <div className="agenda-add-calendar-options" aria-busy={!ready}>
        {ready ? <>
          <button type="button" onClick={() => downloadIcs(exportEvent)}><Download size={15} aria-hidden="true" />Baixar arquivo .ics</button>
          <a href={googleCalendarUrl(exportEvent)} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={15} aria-hidden="true" />Abrir no Google Agenda
          </a>
          <small>Leva só “{exportEvent.summary}”, data, hora e hospital. Alterações posteriores não são sincronizadas.</small>
        </> : <span role="status">Preparando o evento…</span>}
      </div>
    </details>
  );
}
