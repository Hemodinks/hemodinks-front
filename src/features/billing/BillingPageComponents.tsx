import { getSurgeryTypeLabel } from '../../shared/surgeryType';
import type { CSSProperties, ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Modal } from '../../shared/components/Modal';
import { IconButton } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { UserAvatar } from '../users/UserAvatar';
import { AgreedValueSection } from './AgreedValueParts';
import type { AgreedValues } from './useAgreedValues';
import type { BillingBreakdownItem, BillingChecklistItem, BillingRecord } from './billingUtils';

type BillingSummaryCardProps = {
  title: string;
  value: string;
  caption: string;
  tone: 'gross' | 'net' | 'glosa' | 'records' | 'paid' | 'attention';
  icon: ReactNode;
  onClick?: () => void;
  /** Texto visível da ação quando o card é clicável (ex.: "Ver motivos"). */
  actionLabel?: string;
};

export function BillingSummaryCard({ title, value, caption, tone, icon, onClick, actionLabel }: BillingSummaryCardProps) {
  const Element = onClick ? 'button' : 'article';
  return (
    <Element className={`billing-summary-card billing-summary-${tone}`} {...(onClick ? { type: 'button' as const, onClick } : {})}>
      <span className="billing-summary-icon">{icon}</span>
      <span className="billing-summary-title">{title}</span>
      {/* #448: o número de caracteres deixa o CSS reduzir só o valor que não cabe no cartão. */}
      <strong style={{ '--value-chars': value.length } as CSSProperties}>{value}</strong>
      <span className="billing-summary-caption">{caption}</span>
      {onClick && actionLabel && <span className="billing-summary-action">{actionLabel} ›</span>}
    </Element>
  );
}

type BillingRankingPanelProps = {
  title: string;
  subtitle: string;
  items: BillingBreakdownItem[];
  emptyLabel: string;
};

export function BillingRankingPanel({ title, subtitle, items, emptyLabel }: BillingRankingPanelProps) {
  return (
    <details className="billing-ranking-panel">
      <summary className="billing-ranking-summary">
        <div>
          <span className="eyebrow">{subtitle}</span>
          <h3>{title}</h3>
        </div>
        <ChevronDown className="billing-ranking-chevron" size={20} aria-hidden="true" />
      </summary>

      {items.length ? (
        <ol className="billing-ranking-list">
          {items.map((item) => (
            <li key={item.label}>
              <div>
                <strong>{item.label}</strong>
                <span>{item.totalRecords} cirurgia(s) | {item.pendingCount} com checklist incompleto</span>
              </div>
              <div className="billing-ranking-values">
                <strong>{formatCurrency(item.totalGrossAmount)}</strong>
                <span>Líquido {formatCurrency(item.totalNetAmount)}</span>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty-row">{emptyLabel}</p>
      )}
    </details>
  );
}

type BillingMonthFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Mês usado quando só o ano é escolhido (início: janeiro; fim: dezembro). */
  defaultMonth?: string;
};

const MONTH_OPTIONS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Competência (AAAA-MM) com dois selects, mês e ano: o <input type="month"> aparecia como "--------- de ----".
export function BillingMonthField({ id, label, value, onChange, defaultMonth = '01' }: BillingMonthFieldProps) {
  const [year = '', month = ''] = value ? value.split('-') : [];
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 8 }, (_, index) => String(currentYear + 1 - index));
  if (year && !years.includes(year)) years.push(year);
  const change = (nextMonth: string, nextYear: string) => {
    if (!nextMonth && !nextYear) { onChange(''); return; }
    onChange(`${nextYear || currentYear}-${nextMonth || defaultMonth}`);
  };
  return (
    <fieldset className="filter-field billing-month-field" id={id}>
      <legend>{label}</legend>
      <div className="billing-month-selects">
        <select aria-label={`${label}: mês`} value={month} onChange={(event) => change(event.target.value, event.target.value ? year : '')}>
          <option value="">Mês</option>
          {MONTH_OPTIONS.map((name, index) => <option key={name} value={String(index + 1).padStart(2, '0')}>{name}</option>)}
        </select>
        <select aria-label={`${label}: ano`} value={year} onChange={(event) => change(event.target.value ? month : '', event.target.value)}>
          <option value="">Ano</option>
          {years.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

const CHECKLIST_ORDER: Record<BillingChecklistItem['status'], number> = { missing: 0, warning: 1, ok: 2 };

function BillingChecklistRows({ items }: { items: BillingChecklistItem[] }) {
  return (
    <dl className="billing-checklist">
      {items.map((item) => (
        <div key={item.label} className="billing-checklist-row">
          <dt>
            <span className={`billing-flag ${item.status}`}>{item.status === 'ok' ? 'Ok' : item.status === 'warning' ? 'Atenção' : 'Pendente'}</span>
            {item.label}
          </dt>
          <dd>
            <strong>{item.value}</strong>
            {item.hint && <span>{item.hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** groupConferred: pendências e itens de atenção primeiro; os itens conferidos ficam recolhidos num grupo. */
export function BillingChecklist({ items, groupConferred = false }: { items: BillingChecklistItem[]; groupConferred?: boolean }) {
  if (!groupConferred) return <BillingChecklistRows items={items} />;
  const open = items.filter((item) => item.status !== 'ok').sort((a, b) => CHECKLIST_ORDER[a.status] - CHECKLIST_ORDER[b.status]);
  const conferred = items.filter((item) => item.status === 'ok');
  return (
    <div className="billing-checklist-groups">
      {open.length ? <BillingChecklistRows items={open} /> : <p className="billing-checklist-all-ok">Todos os itens do checklist foram conferidos.</p>}
      {conferred.length > 0 && (
        <details className="billing-checklist-conferred">
          <summary>
            <span className="billing-flag ok">Ok</span>
            {conferred.length === 1 ? '1 item conferido' : `${conferred.length} itens conferidos`}
            <ChevronDown className="billing-checklist-chevron" size={18} aria-hidden="true" />
          </summary>
          <BillingChecklistRows items={conferred} />
        </details>
      )}
    </div>
  );
}

export function BillingProcedureList({ procedures }: { procedures: BillingRecord['procedures'] }) {
  return (
    <ul className="billing-procedure-list">
      {procedures.map((procedure, index) => (
        <li key={`${procedure.cbhpmCodigo || procedure.procedimento}-${index}`}>
          <div className="billing-procedure-content">
            <strong>{procedure.procedimento}</strong>
            <div className="billing-procedure-meta">
              <span className="billing-procedure-chip">{procedure.cbhpmCodigo || 'Sem código'}</span>
              {procedure.cbhpmPorte && (
                <span className="billing-procedure-chip">Porte {procedure.cbhpmPorte}</span>
              )}
            </div>
          </div>
          <span className="billing-procedure-value">
            {procedure.valorReferencia != null ? formatCurrency(procedure.valorReferencia) : 'Sem valor referência'}
          </span>
        </li>
      ))}
    </ul>
  );
}

type BillingSummaryModalProps = {
  record: BillingRecord;
  agreedValues?: AgreedValues;
  authToken: string;
  onClose: () => void;
};

export function BillingSummaryModal({ record, agreedValues, authToken, onClose }: BillingSummaryModalProps) {
  return (
    <Modal titleId="billing-summary-title" className="billing-summary-modal" onClose={onClose}>
      <div className="panel-title billing-summary-titlebar">
        <div className="billing-patient-cell billing-summary-patient">
          <UserAvatar
            userId={record.paciente.userId}
            name={record.patientName}
            photo={record.paciente.fotoPerfil}
            authToken={authToken}
            size="sm"
          />
          <div>
            <span className="eyebrow">Informações resumidas</span>
            <h2 id="billing-summary-title">{record.patientName}</h2>
            <p className="billing-summary-modal-subtitle">{record.doctorName}</p>
          </div>
        </div>
        <IconButton label="Fechar informações resumidas" title="Fechar" tone="muted" onClick={onClose}>
          <X size={18} />
        </IconButton>
      </div>

      <div className="billing-summary-layout">
        <section className="billing-summary-overview" aria-label="Dados gerais do faturamento">
          <article className="billing-summary-info-card">
            <span>Data / hospital</span>
            <strong>{record.surgeryDateLabel}</strong>
            <p>{record.hospitalName}</p><p>Tipo de cirurgia: {getSurgeryTypeLabel(record.paciente.tipoCirurgia)}</p>
          </article>

          <article className="billing-summary-info-card billing-summary-convenio-card">
            <span>Convênio / regime</span>
            <strong>{record.convenioName}</strong>
            <p>{record.regime === 'convenio' ? 'Convênio' : 'Particular'} | {record.authorizationCode || 'Sem autorização informada'}</p>
          </article>

          <article className="billing-summary-info-card billing-summary-support-card">
            <span>Status / suporte</span>
            <strong>{record.statusLabel}</strong>
            <p>{record.filesCount} anexo(s) | {record.pendingChecklistItems} itens pendentes do checklist</p>
          </article>
        </section>

        <section className="billing-summary-metrics" aria-label="Valores do faturamento">
          <article className="billing-summary-metric-card">
            <span>Faturado</span>
            <strong>{record.paymentHasNumericValue ? formatCurrency(record.paymentAmount) : record.paymentRaw || '-'}</strong>
          </article>
          <article className="billing-summary-metric-card">
            <span>Glosa</span>
            <strong>{record.glosaHasNumericValue ? formatCurrency(record.glosaAmount) : record.glosaRaw || '-'}</strong>
          </article>
          <article className="billing-summary-metric-card">
            <span>Líquido</span>
            <strong>{record.paymentHasNumericValue || record.glosaHasNumericValue ? formatCurrency(record.netAmount) : '-'}</strong>
          </article>
          <article className="billing-summary-metric-card">
            <span>Data do pagamento</span>
            <strong>{record.paymentDateLabel}</strong>
          </article>
        </section>

        {agreedValues && <AgreedValueSection values={agreedValues} patientId={record.id} />}

        <section className="billing-detail-section billing-summary-main">
          <div className="billing-section-heading">
            <div>
              <span className="eyebrow">Procedimentos</span>
              <h4>Resumo dos códigos vinculados</h4>
            </div>
          </div>

          {record.procedures.length ? (
            <BillingProcedureList procedures={record.procedures} />
          ) : (
            <p className="empty-row">Nenhum procedimento vinculado a esta cirurgia.</p>
          )}
        </section>
      </div>
    </Modal>
  );
}
