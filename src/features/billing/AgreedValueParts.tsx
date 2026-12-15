import { Calculator, ChevronDown, CircleDashed, Scale } from 'lucide-react';
import type { ModeloCalculo, PagoXCombinado, PagoXCombinadoItem, SituacaoCombinado } from '../../services';
import { PopoverMenu } from '../../shared/components/PopoverMenu';
import { SelectField } from '../../shared/components/ui';
import { ToneBadge } from '../../shared/components/indicatorTone/ToneBadge';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { AGREED_SITUATIONS, CALCULATION_MODELS, describeAgreedDifference, getAgreedSituation, getCalculationModel, summarizeAgreedValues, type AgreedValueFilters } from './agreedValue';
import type { AgreedValues } from './useAgreedValues';
import './agreed-value.css';

/** Situação com texto e ícone; as sem comparação ficam neutras. */
export function AgreedSituationBadge({ situation, compact = false }: { situation: SituacaoCombinado; compact?: boolean }) {
  const { tone, ...item } = getAgreedSituation(situation);
  const label = compact ? item.shortLabel : item.label;
  return tone === 'neutral'
    ? <span className="tone-badge agreed-neutral-badge"><CircleDashed size={13} aria-hidden="true" />{label}</span>
    : <ToneBadge tone={tone} label={label} />;
}

/** Modelo usado na tela; ao abrir, explica a conta com números. */
export function CalculationModelBadge({ report }: { report: Pick<PagoXCombinado, 'modelo' | 'modeloPadrao' | 'percentualPadrao'> }) {
  const model = getCalculationModel(report.modelo);
  const isOverride = report.modelo !== report.modeloPadrao;
  return <PopoverMenu label={`Cálculo: ${model.short}. Ver como é feito`} panelLabel="Como o combinado é calculado" align="start"
    triggerClassName="agreed-model-badge" panelClassName="agreed-model-panel"
    trigger={<><Calculator size={15} aria-hidden="true" /><span>Cálculo: <strong>{model.short}</strong></span><ChevronDown size={14} aria-hidden="true" /></>}>
    <strong>{model.label}</strong>
    <p>{model.description}</p>
    {report.modelo === 'percentual-por-convenio' && <p>Convênio sem percentual definido usa {report.percentualPadrao}%.</p>}
    <p>O preço usado é o negociado com o convênio na data da cirurgia.</p>
    <p className="agreed-model-origin">{isOverride
      ? `Modelo escolhido só nesta consulta. O padrão da clínica é ${getCalculationModel(report.modeloPadrao).short}.`
      : 'Este é o modelo padrão da clínica, definido em Opções → Convênios.'}</p>
  </PopoverMenu>;
}

type FilterFieldsProps = {
  filters: AgreedValueFilters;
  onChange: (patch: AgreedValueFilters) => void;
};

/** Os dois filtros do pago x combinado, com os mesmos nomes em todas as telas. */
export function AgreedValueFilterFields({ filters, onChange }: FilterFieldsProps) {
  return <>
    <SelectField className="filter-field" label="Pago x combinado" value={filters.situacaoCombinado ?? ''}
      onChange={(event) => onChange({ situacaoCombinado: event.target.value as SituacaoCombinado | '' })}>
      <option value="">Todas as situações</option>
      {AGREED_SITUATIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
    </SelectField>
    <SelectField className="filter-field" label="Modelo de cálculo" value={filters.modeloCalculo ?? ''}
      onChange={(event) => onChange({ modeloCalculo: event.target.value as ModeloCalculo | '' })}>
      <option value="">Padrão da clínica</option>
      {CALCULATION_MODELS.map((model) => <option key={model.value} value={model.value}>{model.label}</option>)}
    </SelectField>
  </>;
}

/** Célula de tabela: combinado, quanto veio a menos ou a mais, e a situação escrita. */
export function AgreedValueCell({ values, patientId }: { values: AgreedValues; patientId: number }) {
  if (values.isPending) return <span className="agreed-cell-note">Calculando…</span>;
  if (values.failed) return <span className="agreed-cell-note">Não calculado</span>;
  const item = values.byPatient.get(patientId);
  if (!item) return <span className="agreed-cell-note">Cirurgia não consolidada</span>;
  const difference = describeAgreedDifference(item);
  return <div className="agreed-cell">
    {item.combinado != null && <span className="agreed-cell-value">Combinado <strong>{formatCurrency(item.combinado)}</strong></span>}
    {difference && item.diferenca !== 0 && <span className="agreed-cell-difference">{difference}</span>}
    <AgreedSituationBadge situation={item.situacao} compact />
  </div>;
}

/** Faixa acima dos resultados: modelo usado e a soma das cirurgias filtradas. */
export function AgreedValueStrip({ values, patientIds }: { values: AgreedValues; patientIds: number[] }) {
  if (!values.allowed) return null;
  if (values.isPending) return <p className="agreed-strip agreed-strip-note" role="status">Calculando pago x combinado…</p>;
  if (!values.report) return <p className="agreed-strip agreed-strip-note" role="status">Não foi possível calcular o pago x combinado. Os demais valores desta tela estão corretos; use “Atualizar” para tentar de novo.</p>;
  const items = patientIds.flatMap((id) => values.byPatient.get(id) ?? []);
  const summary = summarizeAgreedValues(items);
  const outside = patientIds.length - summary.comparadas;
  return <section className="agreed-strip" aria-label="Pago x combinado das cirurgias filtradas">
    <div className="agreed-strip-head">
      <h3><Scale size={18} aria-hidden="true" />Pago x combinado</h3>
      <CalculationModelBadge report={values.report} />
    </div>
    <dl className="agreed-strip-values">
      <div><dt>Combinado</dt><dd>{formatCurrency(summary.combinado)}</dd></div>
      <div><dt>Pago</dt><dd>{formatCurrency(summary.pago)}</dd></div>
      <div data-tone={summary.semExplicacao > 0 ? 'bad' : 'neutral'}><dt>A menos, sem explicação</dt><dd>{formatCurrency(summary.semExplicacao)}</dd></div>
      <div data-tone={summary.explicadoPorGlosa > 0 ? 'warning' : 'neutral'}><dt>A menos, por glosa</dt><dd>{formatCurrency(summary.explicadoPorGlosa)}</dd></div>
    </dl>
    <p className="agreed-strip-foot">
      {summary.comparadas === 0 ? 'Nenhuma cirurgia desta consulta pôde ser comparada' : `${pluralize(summary.comparadas, 'cirurgia comparada', 'cirurgias comparadas')} nesta consulta`}
      {outside > 0 && `. ${pluralize(outside, 'ficou fora da soma', 'ficaram fora da soma')} (sem preço, sem pagamento ou não consolidada)`}.
    </p>
  </section>;
}

/** Conta de uma cirurgia, procedimento por procedimento. */
export function AgreedValueBreakdown({ item }: { item: PagoXCombinadoItem }) {
  const { help } = getAgreedSituation(item.situacao);
  return <div className="agreed-breakdown">
    <p className="agreed-breakdown-situation"><AgreedSituationBadge situation={item.situacao} /> {help}</p>
    {item.procedimentos.length > 0 && <ul aria-label="Conta do valor combinado">
      {item.procedimentos.map((procedure, index) => <li key={`${procedure.codigo ?? 'sem-codigo'}-${index}`}>
        <span>{procedure.codigo && <small>{procedure.codigo}</small>}{procedure.procedimento}</span>
        <span className="agreed-breakdown-math">{procedure.preco == null ? 'Sem preço cadastrado'
          : procedure.valor == null ? formatCurrency(procedure.preco)
            : <>{formatCurrency(procedure.preco)} × {procedure.percentual?.toLocaleString('pt-BR')}% = <strong className="agreed-breakdown-result">{formatCurrency(procedure.valor)}</strong></>}</span>
      </li>)}
    </ul>}
    <dl>
      <div><dt>Combinado</dt><dd>{formatCurrency(item.combinado)}</dd></div>
      <div><dt>Pago</dt><dd>{formatCurrency(item.pago)}</dd></div>
      <div><dt>Diferença</dt><dd>{describeAgreedDifference(item) ?? '-'}</dd></div>
      <div><dt>Glosa registrada</dt><dd>{formatCurrency(item.glosa)}</dd></div>
    </dl>
  </div>;
}

/** Bloco de detalhe (resumo, detalhe e relatório): modelo usado e a conta da cirurgia. */
export function AgreedValueSection({ values, patientId }: { values: AgreedValues; patientId: number }) {
  if (!values.allowed) return null;
  const item = values.byPatient.get(patientId);
  return <section className="billing-detail-section" aria-label="Pago x combinado">
    <div className="agreed-strip-head">
      <h4>Pago x combinado</h4>
      {values.report && <CalculationModelBadge report={values.report} />}
    </div>
    {item ? <AgreedValueBreakdown item={item} />
      : <p className="agreed-strip-foot" role="status">{values.isPending ? 'Calculando…'
        : values.failed ? 'Não foi possível calcular o pago x combinado.'
          : 'A comparação aparece depois que a cirurgia é consolidada.'}</p>}
  </section>;
}
