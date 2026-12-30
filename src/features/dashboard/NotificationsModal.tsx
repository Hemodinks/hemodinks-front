import { useState } from 'react';
import { AlarmClock, Bell, CalendarClock, ClipboardCheck, CalendarDays, FileWarning, CheckCircle2, ChevronRight, LifeBuoy, MessageSquareText, ReceiptText, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { formatAllDayDates } from '../../shared/utils/dateFormatters';
import type { DashboardNotification } from '../../types';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, IconButton } from '../../shared/components/ui';
import { formatPersonName } from '../../shared/utils/formatters';
import './notifications-modal.css';

type NotificationsModalProps = {
  notifications: DashboardNotification[];
  loading: boolean;
  error: string;
  /** Mensagens que a abertura da central marcou como lidas. */
  markedReadCount?: number;
  onOpenObservation: (pacienteId: number) => void | Promise<void>;
  /** Só quando o perfil acessa o módulo; sem isso o aviso não é clicável. */
  onOpenBilling?: () => void;
  onOpenAgenda?: () => void;
  /** #515: só com acesso a pacientes; abre o cadastro a partir do prazo de recurso de glosa. */
  onOpenPatient?: (pacienteId: number) => void;
  /** #519: o aviso agregado de pendências antes da cirurgia abre o painel, onde fica a lista. */
  onOpenDashboard?: () => void;
  onClose: () => void;
};

type Kind = 'message' | 'pending';
type Filter = 'all' | Kind;
type TypeInfo = { kind: Kind; icon: LucideIcon; tone: string; title?: string };

// Mensagens (alguém escreveu para a pessoa) têm estado de leitura; pendências são calculadas e não têm.
const TYPES: Record<string, TypeInfo> = {
  NotificacaoAgenda: { kind: 'message', icon: CalendarDays, tone: 'agenda' },
  ObservacaoPaciente: { kind: 'message', icon: MessageSquareText, tone: 'observation', title: 'Observação do paciente' },
  SuportePlataforma: { kind: 'message', icon: LifeBuoy, tone: 'support' },
  PagamentoPendente: { kind: 'pending', icon: ReceiptText, tone: 'payment' },
  EventoAgenda: { kind: 'pending', icon: CalendarClock, tone: 'event' },
  PrazoRecursoGlosa: { kind: 'pending', icon: AlarmClock, tone: 'payment' },
  ImportacaoPacientes: { kind: 'pending', icon: FileWarning, tone: 'payment' },
  PendenciaCirurgia: { kind: 'pending', icon: ClipboardCheck, tone: 'event' },
};
const FALLBACK: TypeInfo = { kind: 'message', icon: Bell, tone: 'default' };

const typeOf = (notification: DashboardNotification) => TYPES[notification.tipo] ?? FALLBACK;
const relative = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

function toDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// "há 5 minutos", "em 3 horas", "ontem"; acima de uma semana, a data.
function formatRelative(date: Date, now: Date) {
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
  if (Math.abs(minutes) < 1) return 'agora';
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relative.format(days, 'day');
  return shortDate.format(date);
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

function groupOf(date: Date | null, now: Date) {
  if (!date) return 'Anteriores';
  if (date.getTime() > now.getTime()) return 'Próximos';
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  return days === 0 ? 'Hoje' : days === 1 ? 'Ontem' : 'Anteriores';
}
const GROUP_ORDER = ['Próximos', 'Hoje', 'Ontem', 'Anteriores'];
const FILTERS = [['all', 'Todas'], ['message', 'Mensagens'], ['pending', 'Pendências']] as const;

export function NotificationsModal({ notifications, loading, error, markedReadCount = 0, onOpenObservation, onOpenBilling, onOpenAgenda, onOpenPatient, onOpenDashboard, onClose }: NotificationsModalProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const now = new Date();
  const counts = {
    all: notifications.length,
    message: notifications.filter((item) => typeOf(item).kind === 'message').length,
    pending: notifications.filter((item) => typeOf(item).kind === 'pending').length,
  };
  const visible = filter === 'all' ? notifications : notifications.filter((item) => typeOf(item).kind === filter);
  const groups = GROUP_ORDER
    .map((name) => ({ name, items: visible.filter((item) => groupOf(toDate(item.data), now) === name) }))
    .filter((group) => group.items.length > 0);

  const actionOf = (notification: DashboardNotification): { label: string; run: () => void } | null => {
    if (notification.tipo === 'ObservacaoPaciente' && notification.pacienteId > 0)
      return { label: 'Abrir conversa', run: () => void onOpenObservation(notification.pacienteId) };
    if (notification.tipo === 'PagamentoPendente' && onOpenBilling)
      return { label: 'Abrir faturamento', run: () => { onClose(); onOpenBilling(); } };
    if ((notification.tipo === 'EventoAgenda' || notification.tipo === 'NotificacaoAgenda') && onOpenAgenda)
      return { label: 'Abrir agenda', run: () => { onClose(); onOpenAgenda(); } };
    if (notification.tipo === 'PrazoRecursoGlosa' && notification.pacienteId > 0 && onOpenPatient)
      return { label: 'Abrir paciente', run: () => { onClose(); onOpenPatient(notification.pacienteId); } };
    if (notification.tipo === 'PendenciaCirurgia' && onOpenDashboard)
      return { label: 'Ver no painel', run: () => { onClose(); onOpenDashboard(); } };
    return null;
  };

  return (
    <Modal titleId="notifications-title" className="notifications-modal" backdropClassName="notifications-backdrop" onClose={onClose}>
      <div className="notifications-heading">
        <div>
          <span className="eyebrow">Central de avisos</span>
          <h2 id="notifications-title">Notificações</h2>
        </div>
        <IconButton label="Fechar notificações" title="Fechar" tone="muted" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </div>

      <div className="notifications-filters" role="group" aria-label="Filtrar notificações">
        {FILTERS.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {label}{' '}<span className="notifications-filter-count">{counts[value]}</span>
          </button>
        ))}
      </div>

      <p className="notifications-marked" role="status">
        {markedReadCount > 0 ? (markedReadCount === 1 ? '1 mensagem marcada como lida.' : `${markedReadCount} mensagens marcadas como lidas.`) : ''}
      </p>

      {loading && notifications.length === 0 && <p className="notifications-loading" role="status">Carregando notificações…</p>}
      {error && <AlertMessage type="error">{error}</AlertMessage>}

      {groups.length > 0 ? (
        <div className="notifications-scroll">
          {groups.map((group) => (
            <section key={group.name} className="notifications-group" aria-label={group.name}>
              <h3>{group.name}</h3>
              <ul className="notifications-list">
                {group.items.map((notification) => {
                  const info = typeOf(notification);
                  const Icon = info.icon;
                  const date = toDate(notification.data);
                  const unread = info.kind === 'message' && !notification.dataLeitura;
                  const action = actionOf(notification);
                  const dateText = notification.tipo === 'EventoAgenda' && notification.allDayStartDate && notification.allDayEndDate
                    ? formatAllDayDates(notification.allDayStartDate, notification.allDayEndDate)
                    : date ? formatRelative(date, now) : '';
                  const meta = [
                    notification.nomePaciente && formatPersonName(notification.nomePaciente),
                    notification.autor && (notification.tipo === 'SuportePlataforma' ? `Clínica: ${notification.autor}` : `De: ${formatPersonName(notification.autor)}`),
                    notification.medico && `Médico: ${formatPersonName(notification.medico)}`,
                    notification.procedimento && `Procedimento: ${notification.procedimento}`,
                  ].filter(Boolean) as string[];
                  // O pagamento repetia o nome do paciente na frase e nos detalhes: fica só nos detalhes.
                  const description = notification.tipo === 'PagamentoPendente' ? '' : notification.mensagem;
                  const content = (
                    <>
                      <span className={`notification-icon is-${info.tone}`} aria-hidden="true"><Icon size={17} /></span>
                      <span className="notification-content">
                        <span className="notification-title-row">
                          <strong>{info.title ?? notification.titulo}</strong>
                          {dateText && <time dateTime={notification.data ?? undefined} title={date ? fullDate.format(date) : undefined}>{dateText}</time>}
                        </span>
                        {description && <span className="notification-description">{description}</span>}
                        {meta.length > 0 && <span className="notification-meta">{meta.map((item) => <span key={item}>{item}</span>)}</span>}
                        {action && <span className="notification-action">{action.label}<ChevronRight size={14} aria-hidden="true" /></span>}
                      </span>
                      {unread && <span className="notification-unread-dot"><span className="sr-only">Não lida</span></span>}
                    </>
                  );
                  return (
                    <li key={`${notification.tipo}-${notification.id}`} className={unread ? 'is-unread' : undefined}>
                      {action
                        ? <button type="button" className="notification-card" onClick={action.run}>{content}</button>
                        : <div className="notification-card">{content}</div>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : !loading && !error ? (
        <div className="notifications-empty">
          <CheckCircle2 size={28} aria-hidden="true" />
          <strong>{filter === 'message' ? 'Nenhuma mensagem' : filter === 'pending' ? 'Nenhuma pendência' : 'Tudo em dia'}</strong>
          <span>Nenhum aviso no momento.</span>
        </div>
      ) : null}
    </Modal>
  );
}
