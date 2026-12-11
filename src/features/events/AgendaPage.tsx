import { lazy, Suspense, useState } from 'react';
import { AgendaEventEmailModal } from './AgendaEventEmailModal';
import { AgendaWhatsappDialog } from './AgendaWhatsappDialog';
import { AgendaViewToolbar } from './AgendaViewToolbar';
import { AgendaPeriodView } from './AgendaPeriodView';
import { CheckCircle2, Plus, RefreshCw } from 'lucide-react';
import type { AgendaEvent, AuthSession } from '../../types';
import { AlertMessage, Button, DataPanel, IconButton, ToastMessage } from '../../shared/components/ui';
import { pluralize } from '../../shared/utils/pluralize';
import { agendaPeriodShortTitle, agendaPeriodTitle } from './agendaViews';
import { AgendaCalendarSection } from './AgendaCalendarSection';
import { AgendaEventForm } from './AgendaEventForm';
import { useAgendaController } from './useAgendaController';
import { useSurgeryRequestDays } from './useSurgeryRequestDays';
import { toDateKey } from './agendaUtils';
import { getPaciente } from '../../services';
import './events.css';
import './agenda-views.css';
import './agenda-layout.css';
import './agenda-surgeries.css';
import './agenda-mobile.css';

const AgendaSurgeryRequestsDialog = lazy(() => import('./AgendaSurgeryRequestsDialog').then(module => ({ default: module.AgendaSurgeryRequestsDialog })));

// canViewSurgeries: perfil com acesso a Pacientes vê no calendário as cirurgias solicitadas em cada dia.
// onOpenPatient (#461): abre a ficha do paciente vinculado; só é passado para quem acessa Pacientes.
// canSendWhatsapp (#417): mensagem no WhatsApp do paciente vinculado (não para o perfil Paciente).
type AgendaPageProps = { session: AuthSession; isAdmin: boolean; isMedical: boolean; canViewSurgeries?: boolean; canSendWhatsapp?: boolean; onOpenPatient?: (pacienteId: number) => void };
export { buildEmptyForm } from './agendaUtils';

export function AgendaPage(props: AgendaPageProps) {
  const { session } = props;
  return <AgendaPageContent key={`${session.user.clinicaId}:${session.user.id}:${session.token}`} {...props} />;
}
function AgendaPageContent({ session, isAdmin, isMedical, canViewSurgeries = false, canSendWhatsapp = false, onOpenPatient }: AgendaPageProps) {
  const [emailEvent, setEmailEvent] = useState<AgendaEvent | null>(null);
  const [whatsappEvent, setWhatsappEvent] = useState<AgendaEvent | null>(null);
  const onWhatsapp = canSendWhatsapp ? setWhatsappEvent : undefined;
  const [surgeryDate, setSurgeryDate] = useState<string | null>(null);
  const agenda = useAgendaController({ session, isMedical });
  const monthView = agenda.activeSection === 'calendario' && agenda.view === 'month';
  const surgeries = useSurgeryRequestDays(session, canViewSurgeries && monthView,
    agenda.days.length ? toDateKey(agenda.days[0]) : '', agenda.days.length ? toDateKey(agenda.days[agenda.days.length - 1]) : '');
  const calendar = agenda.activeSection === 'calendario';
  // #416: mesma regra do "Abrir ficha do paciente": só quem acessa Pacientes lê iniciais e hospital (rota existente).
  const loadSurgeryContext = onOpenPatient
    ? (pacienteId: number) => getPaciente(pacienteId, session.token).then(paciente => ({ nomePaciente: paciente.nomePaciente, hospital: paciente.hospital }))
    : undefined;
  return <section className="workspace agenda-workspace" data-tour="agenda-overview">
    <DataPanel className="agenda-panel">
      <div className="data-header agenda-header">
        <div><span className="eyebrow">Agenda e notificações</span><h2>Agenda e notificações</h2>
          <span className="agenda-subtitle">{agenda.pendingEventsCount
            ? pluralize(agenda.pendingEventsCount, 'evento ativo', 'eventos ativos') : 'Nenhum evento ativo'}</span></div>
        {/* No cadastro, a barra some: o formulário tem o seu "Voltar ao calendário" (antes havia dois "Calendário"). */}
        {calendar && <div className="table-tools agenda-tools">
          <Button type="button" variant="primary" className="agenda-new-event-button" data-tour="agenda-new"
            onClick={agenda.openDraftForSelectedDate}><Plus size={17} />Novo evento</Button>
          <IconButton label="Atualizar agenda" onClick={() => { void agenda.loadEvents(); surgeries.reload(); }}><RefreshCw size={18} /></IconButton>
        </div>}
      </div>
      {agenda.successMessage && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{agenda.successMessage}</ToastMessage>}
      {agenda.error && <AlertMessage type="error">{agenda.error}</AlertMessage>}
      {agenda.holidayError && <AlertMessage type="warning">{agenda.holidayError}</AlertMessage>}
      {calendar ? <>
        <AgendaViewToolbar {...agenda} periodTitle={agendaPeriodTitle(agenda.view, agenda.visibleMonth, agenda.selectedDate)}
          periodShortTitle={agendaPeriodShortTitle(agenda.view, agenda.visibleMonth, agenda.selectedDate)}
          onPrevious={agenda.handlePreviousMonth} onNext={agenda.handleNextMonth} onToday={agenda.handleToday} />
        {agenda.view === 'month' ? <AgendaCalendarSection
        visibleMonth={agenda.visibleMonth} days={agenda.days} events={agenda.events} selectedDate={agenda.selectedDate}
        selectedEvents={agenda.selectedEvents} selectedHoliday={agenda.selectedHoliday} holidayByDate={agenda.holidayByDate}
        todayKey={agenda.todayKey} loading={agenda.loading} holidayLoading={agenda.holidayLoading} isAdmin={isAdmin}
        currentUserId={session.user.id}
        onSelectDate={agenda.handleSelectDate} onOpenDraftForSelectedDate={agenda.openDraftForSelectedDate}
        onCreateOnDate={agenda.openDraftForDate}
        onNotifyEmail={setEmailEvent} onComplete={agenda.handleComplete} onEdit={agenda.handleEdit} onDelete={agenda.handleDelete}
        onOpenPatient={onOpenPatient} loadSurgeryContext={loadSurgeryContext} onWhatsapp={onWhatsapp}
        surgeryCounts={canViewSurgeries ? surgeries.counts : undefined} onOpenSurgeries={canViewSurgeries ? setSurgeryDate : undefined}
      /> : <AgendaPeriodView view={agenda.view} visibleMonth={agenda.visibleMonth} selectedDate={agenda.selectedDate}
        todayKey={agenda.todayKey} events={agenda.events} loading={agenda.loading} isAdmin={isAdmin} currentUserId={session.user.id}
        onSelectDate={agenda.handleSelectDate}
        onNotifyEmail={setEmailEvent} onComplete={agenda.handleComplete} onEdit={agenda.handleEdit} onDelete={agenda.handleDelete} onOpenPatient={onOpenPatient}
        loadSurgeryContext={loadSurgeryContext} onWhatsapp={onWhatsapp} />}
      </> : <AgendaEventForm
        editingEventId={agenda.editingEventId} formData={agenda.formData} formLoading={agenda.formLoading}
        medicalUsers={agenda.medicalUsers} notificationRecipientOptions={agenda.notificationRecipientOptions}
        notificationRecipientsLoading={agenda.notificationRecipientsLoading} notificationRecipientsError={agenda.notificationRecipientsError} recipientSearch={agenda.recipientSearch}
        fieldErrors={agenda.fieldErrors} onScheduleChange={agenda.changeScheduleField}
        setFormData={agenda.setFormData} onSubmit={agenda.handleSubmit} onOpenCalendarSection={agenda.openCalendarSection}
        onResetForm={() => agenda.resetForm()} onToggleNotificationUser={agenda.toggleNotificationUser}
        onToggleNotificationGroup={agenda.toggleNotificationGroup}
      />}
    </DataPanel>
    {emailEvent && <AgendaEventEmailModal key={emailEvent.id} event={emailEvent} session={session} onClose={() => setEmailEvent(null)} />}
    {whatsappEvent && <AgendaWhatsappDialog key={whatsappEvent.id} token={session.token} agendaEvent={whatsappEvent} onClose={() => setWhatsappEvent(null)} />}
    {surgeryDate && <Suspense fallback={null}>
      <AgendaSurgeryRequestsDialog key={surgeryDate} session={session} date={surgeryDate} onClose={() => setSurgeryDate(null)} />
    </Suspense>}
    {agenda.confirmationDialog}
  </section>;
}
