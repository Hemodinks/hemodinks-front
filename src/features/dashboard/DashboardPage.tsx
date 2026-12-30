import { lazy, Suspense } from 'react';
import { CalendarClock, CheckCircle2, CircleSlash, CircleCheck, FileText, Info, Users, UserPlus, CalendarDays, Wallet, UserRound } from 'lucide-react';
import './dashboard.css';
import type { DashboardSurgeryReadiness as SurgeryReadiness, DashboardSurgicalBilling } from '../../types';
import { AlertMessage, ToastMessage } from '../../shared/components/ui';
import { APP_MODULES } from '../../shared/navigation/appModules';
import { formatCurrency } from '../../shared/utils/formatters';
import { DashboardStats } from './DashboardStats';
import { DashboardPendingItems } from './DashboardPendingItems';
import { DashboardGlosaDeadlines } from './DashboardGlosaDeadlines';
import { DashboardSurgeryReadiness } from './DashboardSurgeryReadiness';
import { DashboardQuickActions, type DashboardAction } from './DashboardQuickActions';
import { useGreeting } from './greeting';
import { DashboardDayContext } from './DashboardDayContext';
// #437: "Hoje" fica acima dos números; sob demanda ele aparecia depois e empurrava o painel (layout shift).
import { DashboardToday } from './DashboardToday';
import { WeatherErrorBoundary } from '../weather/WeatherErrorBoundary';
import { useWeatherPreference } from '../weather/WeatherPreferenceProvider';

// Carregado sob demanda: o gráfico (e o CSS dele) fica fora do pacote inicial (orçamento de CSS do CI).
// Clima ao lado da saudação: componente e CSS sob demanda (fora do pacote inicial).
const DashboardWeather = lazy(() => import('../weather/DashboardWeather').then((module) => ({ default: module.DashboardWeather })));
// Notícias de saúde: componente e CSS sob demanda; falha some sem afetar o painel.
const DashboardNews = lazy(() => import('../news/DashboardNews').then((module) => ({ default: module.DashboardNews })));
const DashboardIndicators = lazy(() => import('./DashboardIndicators').then((module) => ({ default: module.DashboardIndicators })));
const DashboardMonthlyChart = lazy(() => import('./DashboardMonthlyChart').then((module) => ({ default: module.DashboardMonthlyChart })));

type DashboardPageProps = {
  companyName: string;
  sessionToken?: string;
  userName?: string;
  loading?: boolean;
  summaryAvailable?: boolean;
  canCreatePatients?: boolean;
  onNewPatient?: () => void;
  canAccessPatients: boolean;
  canAccessUsers: boolean;
  canEditOwnUser: boolean;
  canAccessBilling: boolean;
  canAccessMedicalGroups: boolean;
  canAccessAgenda: boolean;
  canAccessSettings: boolean;
  canAccessClinics: boolean;
  patientReadOnly: boolean;
  usersCount: number;
  pacientesCount: number;
  activeUsersCount: number;
  activePatientsCount: number;
  pendingPaymentsCount: number;
  patientFilesCount: number;
  upcomingEventsCount: number;
  unreadAgendaNotificationCount: number;
  successMessage: string;
  dashboardError: string;
  onOpenUsersList: () => void;
  onOpenMyProfile: () => void;
  onOpenPatientsList: () => void;
  onOpenBilling: () => void;
  onOpenBillingHistory?: () => void;
  surgicalBilling?: DashboardSurgicalBilling | null;
  /** #519: cirurgias da agenda com guia, OPME ou documento faltando (nulo sem acesso). */
  surgeryReadiness?: SurgeryReadiness | null;
  onOpenTutorials: () => void;
  onOpenMedicalGroups: () => void;
  onOpenAgenda: () => void;
  onOpenSettings: () => void;
  onOpenClinics: () => void;
  /** #515: abre o cadastro do paciente a partir de um prazo de recurso de glosa. */
  onOpenPatient?: (pacienteId: number) => void;
};

export function DashboardPage(props: DashboardPageProps) {
  const { userName, loading = false, summaryAvailable = true, dashboardError,
    canAccessPatients, canAccessUsers, canAccessBilling, canAccessAgenda } = props;
  const available = summaryAvailable && !dashboardError;
  const actions: DashboardAction[] = [];
  if (canAccessPatients) actions.push(props.canCreatePatients && props.onNewPatient
    ? { label: 'Novo paciente', color: APP_MODULES.patients.color, icon: UserPlus, onOpen: props.onNewPatient }
    : { label: 'Consultar pacientes', color: APP_MODULES.patients.color, icon: CircleCheck, onOpen: props.onOpenPatientsList });
  if (canAccessBilling) actions.push({ label: 'Faturamento', color: APP_MODULES.billing.color, icon: Wallet, onOpen: props.onOpenBilling });
  if (canAccessAgenda) actions.push({ label: 'Agenda', color: APP_MODULES.agenda.color, icon: CalendarDays, onOpen: props.onOpenAgenda });
  if (canAccessUsers) actions.push({ label: 'Gerenciar usuários', color: APP_MODULES.users.color, icon: Users, onOpen: props.onOpenUsersList });
  else if (props.canEditOwnUser) actions.push({ label: 'Meu cadastro', color: APP_MODULES.profile.color, icon: UserRound, onOpen: props.onOpenMyProfile });

  // Com a API recente, o faturamento mostra o registro de cirurgia; sem ela, mantém o contador anterior.
  const surgical = canAccessBilling ? props.surgicalBilling ?? null : null;
  const billingStats = !canAccessBilling ? []
    : surgical ? [
      { label: 'Cirurgias a receber', value: surgical.aReceber, detail: formatCurrency(surgical.valorAReceber), color: APP_MODULES.billing.color, icon: Wallet,
        onOpen: props.onOpenBilling, openLabel: 'Abrir a gestão de faturamento' },
      { label: 'Não consolidadas', value: surgical.naoConsolidadas, color: '#b7791f', icon: CalendarClock,
        onOpen: props.onOpenPatientsList, openLabel: 'Abrir o cadastro de pacientes' },
      // Só aparece quando há desistência: clínicas sem declinadas mantêm o painel como era.
      ...(surgical.declinadas > 0 ? [{ label: 'Declinadas', value: surgical.declinadas, color: 'var(--muted)', icon: CircleSlash,
        onOpen: props.onOpenPatientsList, openLabel: 'Abrir o cadastro de pacientes' }] : []),
    ]
    : [{ label: 'Pendências financeiras', value: props.pendingPaymentsCount, color: '#b7791f', icon: Info }];
  const stats = [
    ...(canAccessPatients ? [{ label: 'Pacientes ativos', value: props.activePatientsCount, color: APP_MODULES.patients.color, icon: CircleCheck }] : []),
    ...(canAccessUsers ? [{ label: 'Usuários ativos', value: props.activeUsersCount, color: APP_MODULES.users.color, icon: Users }] : []),
    ...billingStats,
    ...(canAccessPatients ? [{ label: 'Arquivos', value: props.patientFilesCount, color: APP_MODULES.settings.color, icon: FileText }] : []),
  ];

  // #437: com o clima ligado, o lugar dele fica reservado enquanto o componente (sob demanda) carrega.
  const weatherEnabled = useWeatherPreference()?.enabled ?? false;
  const greeting = useGreeting();
  const firstName = userName?.trim().split(/\s+/)[0] ?? '';
  return <section className="dashboard-workspace" aria-label="Visão geral da clínica">
    <div className="dashboard-header-row">
      <div className="dashboard-header">
        <span className="eyebrow">Seu dia na clínica</span>
        <h2>{firstName ? `${greeting}, ${firstName}` : greeting}</h2>
        <DashboardDayContext />
        <p>Veja o que tem para fazer hoje.</p>
      </div>
      {props.sessionToken && <WeatherErrorBoundary>
        <Suspense fallback={weatherEnabled ? <div className="dashboard-weather-placeholder" aria-hidden="true" /> : null}>
          <DashboardWeather token={props.sessionToken} onOpenSettings={props.canAccessSettings ? props.onOpenSettings : undefined} />
        </Suspense>
      </WeatherErrorBoundary>}
    </div>
    {props.successMessage && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{props.successMessage}</ToastMessage>}
    {dashboardError && <AlertMessage type="error">{dashboardError}</AlertMessage>}
    {props.sessionToken && (canAccessAgenda || canAccessPatients) && <WeatherErrorBoundary>
      <DashboardToday token={props.sessionToken} canAccessAgenda={canAccessAgenda} canAccessPatients={canAccessPatients}
        onOpenAgenda={props.onOpenAgenda} onOpenPatientsList={props.onOpenPatientsList} />
    </WeatherErrorBoundary>}
    <DashboardStats items={stats} loading={loading} available={available} />
    {/* Ações do dia logo após os números: o contexto (gráfico, notícias) vem depois. */}
    <DashboardQuickActions actions={actions} />
    {(canAccessBilling || canAccessAgenda) && <DashboardPendingItems
      canAccessBilling={canAccessBilling} canAccessAgenda={canAccessAgenda}
      pendingPaymentsCount={props.pendingPaymentsCount} upcomingEventsCount={props.upcomingEventsCount}
      unreadAgendaNotificationCount={props.unreadAgendaNotificationCount}
      loading={loading} available={available}
      onOpenBilling={props.onOpenBilling} onOpenAgenda={props.onOpenAgenda}
    />}
    {props.surgeryReadiness && available && !loading && <DashboardSurgeryReadiness readiness={props.surgeryReadiness}
      onOpenPatient={canAccessPatients ? props.onOpenPatient : undefined} />}
    {surgical && available && !loading && <DashboardGlosaDeadlines recursos={surgical.recursosGlosa}
      onOpenPatient={canAccessPatients ? props.onOpenPatient : undefined} />}
    {surgical && available && !loading && <Suspense fallback={null}>
      <DashboardMonthlyChart items={surgical.mensal} onOpenHistory={props.onOpenBillingHistory} />
    </Suspense>}
    {props.sessionToken && canAccessBilling && <WeatherErrorBoundary>
      <Suspense fallback={null}><DashboardIndicators token={props.sessionToken} onOpenBilling={props.onOpenBilling} /></Suspense>
    </WeatherErrorBoundary>}
    {props.sessionToken && <WeatherErrorBoundary>
      <Suspense fallback={null}><DashboardNews token={props.sessionToken} /></Suspense>
    </WeatherErrorBoundary>}
    <p className="dashboard-help">Precisa de orientação? <button type="button" onClick={props.onOpenTutorials}>Explorar tutoriais interativos</button></p>
  </section>;
}
