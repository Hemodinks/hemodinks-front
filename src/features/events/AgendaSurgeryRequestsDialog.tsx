import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2, CalendarCheck2, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Clock3, FileCheck2, FileClock, Siren,
  Stethoscope, Users, X,
} from 'lucide-react';
import type { AuthSession, Paciente } from '../../types';
import { getPacientes } from '../../services';
import { Modal } from '../../shared/components/Modal';
import { AlertMessage, IconButton } from '../../shared/components/ui';
import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import { getSurgeryStatus, getSurgeryStatusLabel } from '../../shared/surgeryStatus';
import { getErrorMessage } from '../../shared/utils/formatters';
import { fromDateKey } from './agendaUtils';
import './agenda-surgeries.css';

type Props = { session: AuthSession; date: string; onClose: () => void };
type PageState = { page: number; patient: Paciente | null; total: number; error: string };

const MAX_DOTS = 12;
// Datas vêm como "yyyy-MM-dd..." sem fuso relevante: lê pelo texto para não deslocar o dia.
const dayKey = (value?: string | null) => {
  const key = value?.slice(0, 10);
  return key && /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : '';
};
const formatDay = (key: string) => key.split('-').reverse().join('/');
const daysBetween = (from: string, to: string) => Math.round((fromDateKey(to).getTime() - fromDateKey(from).getTime()) / 86_400_000);
const initials = (name: string) => name.trim().split(/\s+/).filter(Boolean).map(part => part[0]).filter((_, index, all) => index === 0 || index === all.length - 1).join('').toUpperCase();
const typeIcon = { EmAutorizacao: FileClock, Eletiva: CalendarCheck2, Urgencia: Siren } as const;

// Um paciente por página: a própria listagem da API pagina (mesmo escopo, licença e auditoria da tela de pacientes).
export function AgendaSurgeryRequestsDialog({ session, date, onClose }: Props) {
  const titleId = useId();
  const descriptionId = useId();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<PageState | null>(null);
  const loading = state?.page !== page;
  const total = state?.total ?? 0;

  useEffect(() => {
    let active = true;
    getPacientes(session.token, {
      page, pageSize: 1, sortBy: 'nome', sortDirection: 'asc', dataSolicitacaoInicio: date, dataSolicitacaoFinal: date,
    })
      .then(result => { if (active) setState({ page, patient: result.items[0] ?? null, total: result.totalItems, error: '' }); })
      .catch(error => { if (active) setState(current => ({ page, patient: current?.patient ?? null, total: current?.total ?? 0, error: getErrorMessage(error) })); });
    return () => { active = false; };
  }, [session.token, date, page]);

  // Setas do teclado trocam de paciente (fora de campos de texto).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (total < 2 || (event.target as HTMLElement | null)?.closest('input, textarea, select')) return;
      if (event.key === 'ArrowRight') setPage(value => Math.min(total, value + 1));
      if (event.key === 'ArrowLeft') setPage(value => Math.max(1, value - 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [total]);

  const day = fromDateKey(date);
  const fullDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(day);
  const patient = state?.patient ?? null;

  return createPortal(<Modal titleId={titleId} descriptionId={descriptionId} className="agenda-surgery-modal"
    backdropClassName="agenda-surgery-backdrop" onClose={onClose}>
    <header className="agenda-surgery-heading">
      <div className="agenda-surgery-datebadge" aria-hidden="true">
        <small>{new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(day).replace('.', '')}</small>
        <strong>{day.getDate()}</strong>
      </div>
      <div className="agenda-surgery-heading-text">
        <span className="agenda-surgery-eyebrow"><Stethoscope size={13} aria-hidden="true" />Cirurgias solicitadas</span>
        <h2 id={titleId}>{fullDate.charAt(0).toUpperCase() + fullDate.slice(1)}</h2>
        <p id={descriptionId}>{total > 0 ? (total === 1 ? '1 paciente com solicitação neste dia' : `${total} pacientes com solicitação neste dia`) : 'Solicitações de cirurgia do dia'}</p>
      </div>
      <IconButton label="Fechar cirurgias solicitadas" tone="muted" className="agenda-surgery-close" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </IconButton>
    </header>

    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="agenda-surgery-body" aria-busy={loading} role="region" aria-label="Dados do paciente" tabIndex={0}>
      {state?.error && <AlertMessage type="error">{state.error}</AlertMessage>}
      {!state ? <SurgerySkeleton />
        : !patient ? (!state.error && <p className="agenda-surgery-empty">Nenhuma cirurgia solicitada nesta data.</p>)
        : <SurgeryCard patient={patient} label={`Paciente ${page} de ${total}`} />}
    </div>

    {total > 1 && <footer className="agenda-surgery-pager" aria-label="Paginação de pacientes">
      <button type="button" className="agenda-surgery-nav" aria-label="Paciente anterior" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1 || loading}>
        <ChevronLeft size={18} aria-hidden="true" /><span>Anterior</span>
      </button>
      <div className="agenda-surgery-progress">
        {total <= MAX_DOTS && <div className="agenda-surgery-dots">
          {Array.from({ length: total }, (_, index) => <button type="button" key={index} aria-label={`Ir para o paciente ${index + 1}`}
            aria-current={index + 1 === page ? 'step' : undefined} className={index + 1 === page ? 'is-active' : ''}
            onClick={() => setPage(index + 1)} disabled={loading} />)}
        </div>}
        <span role="status">Paciente {page} de {total}</span>
      </div>
      <button type="button" className="agenda-surgery-nav is-next" aria-label="Próximo paciente" onClick={() => setPage(value => Math.min(total, value + 1))} disabled={page >= total || loading}>
        <span>Próximo</span><ChevronRight size={18} aria-hidden="true" />
      </button>
    </footer>}
  </Modal>, document.body);
}

function SurgeryCard({ patient, label }: { patient: Paciente; label: string }) {
  const requested = dayKey(patient.data);
  const consolidated = dayKey(patient.dataAtendimento);
  const status = getSurgeryStatus(patient);
  const done = status === 'Consolidada';
  const elapsed = requested && consolidated ? daysBetween(requested, consolidated) : null;
  const type = patient.tipoCirurgia ?? null;
  const TypeIcon = type ? typeIcon[type] : FileClock;
  const auxiliaries = [patient.medicoAuxiliar1, patient.medicoAuxiliar2].filter((name): name is string => Boolean(name?.trim()));
  const procedures = patient.procedimentos?.length
    ? patient.procedimentos.map(item => item.procedimento).filter(Boolean)
    : patient.procedimento?.trim() ? [patient.procedimento] : [];

  return <article className="agenda-surgery-card" aria-label={label}>
    <div className="agenda-surgery-patient">
      <span className="agenda-surgery-avatar" aria-hidden="true">{initials(patient.nomePaciente)}</span>
      <div>
        <h3>{patient.nomePaciente}</h3>
        <div className="agenda-surgery-tags">
          <span className={`agenda-surgery-tag is-type-${type ?? 'none'}`}><TypeIcon size={13} aria-hidden="true" />{getSurgeryTypeLabel(type)}</span>
          <span className={`agenda-surgery-tag ${done ? 'is-done' : status === 'Declinada' ? 'is-declined' : 'is-pending'}`}>
            {done ? <CheckCircle2 size={13} aria-hidden="true" /> : <Clock3 size={13} aria-hidden="true" />}{getSurgeryStatusLabel(status)}
          </span>
        </div>
      </div>
    </div>

    <ol className="agenda-surgery-timeline" aria-label="Linha do tempo da cirurgia">
      <li className="is-reached"><span className="agenda-surgery-node" aria-hidden="true" />
        <small>Solicitação</small><strong>{requested ? formatDay(requested) : 'Não informada'}</strong></li>
      <li className="agenda-surgery-gap">{elapsed !== null && elapsed >= 0
        && <span>{elapsed === 0 ? 'mesmo dia' : elapsed === 1 ? '1 dia depois' : `${elapsed} dias depois`}</span>}</li>
      <li className={consolidated ? 'is-reached' : 'is-waiting'}><span className="agenda-surgery-node" aria-hidden="true" />
        <small>Consolidação</small><strong>{consolidated ? formatDay(consolidated) : 'Aguardando'}</strong></li>
    </ol>

    <div className="agenda-surgery-sections">
      <section>
        <h4><Users size={15} aria-hidden="true" />Equipe médica</h4>
        <dl>
          <div><dt>Cirurgião</dt><dd>{patient.medico?.trim() || <em>Não informado</em>}</dd></div>
          <div><dt>Auxiliares</dt><dd>{auxiliaries.length ? auxiliaries.join(', ') : <em>Sem auxiliares</em>}</dd></div>
        </dl>
      </section>
      <section>
        <h4><Building2 size={15} aria-hidden="true" />Local e convênio</h4>
        <dl>
          <div><dt>Hospital</dt><dd>{patient.hospital?.trim() || <em>Não informado</em>}</dd></div>
          <div><dt>Convênio</dt><dd>{patient.convenio?.trim() || <em>Não informado</em>}</dd></div>
        </dl>
      </section>
      <section className="is-wide">
        <h4><ClipboardList size={15} aria-hidden="true" />Procedimentos</h4>
        {procedures.length ? <ol className="agenda-surgery-procedures">{procedures.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ol>
          : <p><em>Nenhum procedimento informado</em></p>}
      </section>
      <section className="is-wide agenda-surgery-auth">
        <h4><FileCheck2 size={15} aria-hidden="true" />Autorização</h4>
        {patient.autorizacao?.trim() ? <code>{patient.autorizacao}</code> : <p><em>Não informada</em></p>}
      </section>
    </div>
  </article>;
}

function SurgerySkeleton() {
  return <div className="agenda-surgery-skeleton" role="status" aria-label="Carregando paciente">
    <span className="is-avatar" /><span className="is-line" /><span className="is-line short" /><span className="is-block" />
  </div>;
}
