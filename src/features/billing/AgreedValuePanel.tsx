import { Fragment, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ChevronDown, ChevronLeft, ChevronRight, ListChecks, Scale, Tag } from 'lucide-react';
import { AlertMessage, Button, DataPanel, IconButton, SelectField } from '../../shared/components/ui';
import { DateInput } from '../../shared/components/DateInput';
import type { IndicatorTone } from '../../shared/components/indicatorTone/indicatorTone';
import { formatCurrency, isValidDate, toDatePickerValue, toDisplayDate } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import type { PagoXCombinadoItem } from '../../services';
import type { AuthSession } from '../../types';
import { AgreedSituationBadge, AgreedValueBreakdown, AgreedValueFilterFields, CalculationModelBadge } from './AgreedValueParts';
import { canManageAgreedValues, describeAgreedDifference, getMissingPrices, matchesAgreedSituation, summarizeAgreedValues, type AgreedValueFilters } from './agreedValue';
import { useAgreedValues } from './useAgreedValues';

const PAGE_SIZE = 10;
const MAX_MISSING = 5;

type Filters = AgreedValueFilters & { convenio: string; inicio: string; fim: string };
const EMPTY: Filters = { convenio: '', inicio: '', fim: '', modeloCalculo: '', situacaoCombinado: '' };

const inPeriod = (item: PagoXCombinadoItem, filters: Filters) => {
  const day = item.dataAtendimento.slice(0, 10);
  return (!isValidDate(filters.inicio) || day >= toDatePickerValue(filters.inicio))
    && (!isValidDate(filters.fim) || day <= toDatePickerValue(filters.fim));
};
const periodError = (filters: Filters) => {
  if ([filters.inicio, filters.fim].some((date) => date && !isValidDate(date))) return 'Complete a data no formato dd/mm/aaaa para ela valer no filtro.';
  return filters.inicio && filters.fim && toDatePickerValue(filters.inicio) > toDatePickerValue(filters.fim)
    ? 'A data inicial não pode ser posterior à data final.' : '';
};

// #541: "recebi o que combinei com o convênio?" — cirurgias consolidadas, no recorte que a API já aplica por perfil.
export function AgreedValuePanel({ session }: { session: AuthSession }) {
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const values = useAgreedValues(session, filters.modeloCalculo);
  const report = values.report;
  const items = useMemo(() => (report?.itens ?? []).filter((item) => (!filters.convenio || item.convenio === filters.convenio)
    && matchesAgreedSituation(item, filters.situacaoCombinado) && inPeriod(item, filters)), [report, filters]);
  const change = (patch: Partial<Filters>) => { setFilters((current) => ({ ...current, ...patch })); setPage(1); setOpenId(null); };
  const isFiltered = Object.values(filters).some(Boolean);

  const total = summarizeAgreedValues(items);
  const byConvenio = useMemo(() => {
    const groups = new Map<string, PagoXCombinadoItem[]>();
    for (const item of items) groups.set(`${item.convenioId ?? ''}|${item.convenio}`, [...(groups.get(`${item.convenioId ?? ''}|${item.convenio}`) ?? []), item]);
    return [...groups.entries()].map(([key, group]) => ({ key, name: group[0].convenio, id: group[0].convenioId, summary: summarizeAgreedValues(group), count: group.length }))
      .sort((left, right) => right.summary.semExplicacao - left.summary.semExplicacao || left.name.localeCompare(right.name, 'pt-BR'));
  }, [items]);

  if (values.isPending && !report && !isFiltered) return <DataPanel><p className="empty-row" role="status">Calculando pago x combinado...</p></DataPanel>;

  const convenioOptions = [...new Set((report?.itens ?? []).map((item) => item.convenio))].sort((left, right) => left.localeCompare(right, 'pt-BR'));
  const usesPercentage = report?.modelo === 'percentual-por-convenio';
  const percentage = (id: number | null) => {
    if (id == null) return '-';
    const own = report?.convenios.find((item) => item.convenioId === id)?.percentualDemais;
    return own == null ? `${report?.percentualPadrao}% (padrão)` : `${own.toLocaleString('pt-BR')}%`;
  };
  const missing = getMissingPrices(items);
  const outside = [
    total.emAberto && `${total.emAberto} ainda não ${total.emAberto === 1 ? 'paga' : 'pagas'}`,
    total.semPreco && `${total.semPreco} sem preço cadastrado`,
    total.semValorPago && `${total.semValorPago} ${total.semValorPago === 1 ? 'marcada como paga' : 'marcadas como pagas'} sem valor`,
  ].filter(Boolean);
  const cards: Array<{ label: string; value: number; hint: string; tone: IndicatorTone }> = [
    { label: 'Combinado', value: total.combinado, hint: 'Preço negociado com o convênio', tone: 'neutral' },
    { label: 'Pago', value: total.pago, hint: 'Valor registrado no pagamento', tone: 'neutral' },
    { label: 'A menos, sem explicação', value: total.semExplicacao, hint: 'Vale conferir com o convênio', tone: total.semExplicacao > 0 ? 'bad' : 'neutral' },
    { label: 'A menos, por glosa', value: total.explicadoPorGlosa, hint: 'Explicado pela glosa registrada', tone: total.explicadoPorGlosa > 0 ? 'warning' : 'neutral' },
    { label: 'Pago a mais', value: total.pagoAMais, hint: 'Acima do preço negociado', tone: total.pagoAMais > 0 ? 'average' : 'neutral' },
  ];
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const visiblePage = Math.min(page, totalPages);
  const visible = items.slice((visiblePage - 1) * PAGE_SIZE, visiblePage * PAGE_SIZE);
  const dateError = periodError(filters);

  return <section className="billing-receivables agreed-panel" aria-labelledby="agreed-panel-title">
    <DataPanel>
      <div className="agreed-strip-head" data-tour="agreed-head">
        <h3 id="agreed-panel-title"><Scale size={21} aria-hidden="true" />Pago x combinado</h3>
        {report && <CalculationModelBadge report={report} />}
      </div>
      <p className="billing-receivables-rule">Compara o que foi pago em cada cirurgia consolidada com o preço negociado com o convênio.</p>
      <div className="billing-filter-grid agreed-filters" data-tour="agreed-filters" role="group" aria-label="Filtros do pago x combinado">
        <SelectField className="filter-field" label="Convênio" value={filters.convenio} onChange={(event) => change({ convenio: event.target.value })}>
          <option value="">Todos os convênios</option>
          {convenioOptions.map((name) => <option key={name} value={name}>{name}</option>)}
        </SelectField>
        <DateInput id="agreed-start" className="filter-field" label="Cirurgias a partir de" value={filters.inicio} onChange={(inicio) => change({ inicio })} />
        <DateInput id="agreed-end" className="filter-field" label="Cirurgias até" value={filters.fim} onChange={(fim) => change({ fim })} />
        <AgreedValueFilterFields filters={filters} onChange={change} />
        {isFiltered && <div className="billing-filter-actions"><Button className="billing-clear-filters" onClick={() => change(EMPTY)}>Limpar filtros</Button></div>}
      </div>
      {dateError && <p className="agreed-date-error" role="alert">{dateError}</p>}

      <div className="agreed-results" data-tour="agreed-results">
      {values.isPending ? <p className="empty-row" role="status">Calculando pago x combinado...</p>
        : !report ? <AlertMessage type="error">Não foi possível calcular o pago x combinado. Tente novamente em instantes.</AlertMessage>
        : !items.length ? <p className="empty-row" role="status">{isFiltered ? 'Nenhuma cirurgia encontrada para os filtros selecionados.' : 'Nenhuma cirurgia consolidada para comparar.'}</p>
        : <>
          <dl className="billing-receivables-grid agreed-cards">
            {cards.map((card) => <div key={card.label} className="billing-receivables-card tone-card" data-tone={card.tone}>
              <dt>{card.label}</dt><dd><strong>{formatCurrency(card.value)}</strong><small>{card.hint}</small></dd>
            </div>)}
          </dl>
          <p className="billing-receivables-rule">
            Soma de {pluralize(total.comparadas, 'cirurgia comparada', 'cirurgias comparadas')}.
            {outside.length > 0 && ` Fora da soma: ${outside.join(', ')}.`}
          </p>

          {missing.length > 0 && <div className="agreed-missing" role="note">
            <strong><Tag size={16} aria-hidden="true" />Preços que faltam cadastrar</strong>
            <ul>{missing.slice(0, MAX_MISSING).map((item) => <li key={`${item.convenio}-${item.codigo ?? item.procedimento}`}>
              <span>{item.convenio}: {item.codigo && `${item.codigo} · `}{item.procedimento}</span>
              <small>{item.codigo ? pluralize(item.cirurgias, 'cirurgia', 'cirurgias') : 'sem código CBHPM no cadastro do paciente'}</small>
            </li>)}</ul>
            {missing.length > MAX_MISSING && <p>E mais {missing.length - MAX_MISSING}.</p>}
            {canManageAgreedValues(session.user.perfilId)
              ? <Link to="/opcoes?aba=convenios">Cadastrar preços em Opções → Convênios</Link>
              : <p>Peça a um administrador para cadastrar em Opções → Convênios.</p>}
          </div>}

          <h4><Building2 size={17} aria-hidden="true" />Por convênio</h4>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className="billing-receivables-table" role="region" aria-label="Pago x combinado por convênio" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Convênio</th>{usesPercentage && <th scope="col">Demais procedimentos</th>}<th scope="col">Combinado</th><th scope="col">Pago</th>
                <th scope="col">A menos, por glosa</th><th scope="col">A menos, sem explicação</th></tr></thead>
              <tbody>{byConvenio.map(({ key, id, name, count, summary }) => <tr key={key}>
                <th scope="row">{name}<small>{summary.comparadas} de {pluralize(count, 'cirurgia comparada', 'cirurgias comparadas')}</small></th>
                {usesPercentage && <td data-label="Demais procedimentos">{percentage(id)}</td>}
                {summary.comparadas ? <>
                  <td data-label="Combinado" className="billing-receivables-open">{formatCurrency(summary.combinado)}</td>
                  <td data-label="Pago">{formatCurrency(summary.pago)}</td>
                  <td data-label="A menos, por glosa" className={summary.explicadoPorGlosa ? 'billing-receivables-band' : 'billing-receivables-zero'} data-tone="warning">{formatCurrency(summary.explicadoPorGlosa)}</td>
                  <td data-label="A menos, sem explicação" className={summary.semExplicacao ? 'billing-receivables-band' : 'billing-receivables-zero'} data-tone="bad">{formatCurrency(summary.semExplicacao)}</td>
                </> : <td colSpan={4} className="agreed-not-compared">Nenhuma cirurgia comparada ainda</td>}
              </tr>)}</tbody>
            </table>
          </div>

          <h4><ListChecks size={17} aria-hidden="true" />Cirurgias</h4>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className="billing-receivables-table" role="region" aria-label="Pago x combinado por cirurgia" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Paciente</th><th scope="col">Data</th><th scope="col">Combinado</th><th scope="col">Pago</th>
                <th scope="col">Diferença</th><th scope="col">Situação</th><th scope="col">Conta</th></tr></thead>
              <tbody>{visible.map((item) => {
                const open = openId === item.pacienteId;
                const detailsId = `agreed-details-${item.pacienteId}`;
                return <Fragment key={item.pacienteId}>
                  <tr>
                    <th scope="row">{item.paciente}<small>{item.convenio}</small></th>
                    <td data-label="Data">{toDisplayDate(item.dataAtendimento)}</td>
                    <td data-label="Combinado" className="billing-receivables-open">{formatCurrency(item.combinado)}</td>
                    <td data-label="Pago">{formatCurrency(item.pago)}</td>
                    <td data-label="Diferença">{describeAgreedDifference(item) ?? '-'}</td>
                    <td data-label="Situação"><AgreedSituationBadge situation={item.situacao} /></td>
                    <td data-label="Conta"><button type="button" className="ghost-button agreed-toggle" aria-expanded={open} aria-controls={detailsId}
                      aria-label={`${open ? 'Fechar' : 'Ver'} conta de ${item.paciente}`} onClick={() => setOpenId(open ? null : item.pacienteId)}>
                      {open ? 'Fechar' : 'Ver conta'}<ChevronDown size={15} aria-hidden="true" className={open ? 'is-open' : undefined} /></button></td>
                  </tr>
                  {open && <tr className="agreed-details-row"><td colSpan={7} id={detailsId}><AgreedValueBreakdown item={item} /></td></tr>}
                </Fragment>;
              })}</tbody>
            </table>
          </div>
          <div className="pagination-bar">
            <span>{(visiblePage - 1) * PAGE_SIZE + 1}-{Math.min(visiblePage * PAGE_SIZE, items.length)} de {items.length}</span>
            <div className="pagination-actions">
              <IconButton label="Página anterior do pago x combinado" title="Página anterior" onClick={() => setPage(visiblePage - 1)} disabled={visiblePage === 1}><ChevronLeft size={18} /></IconButton>
              <span className="page-indicator">Página {visiblePage} de {totalPages}</span>
              <IconButton label="Próxima página do pago x combinado" title="Próxima página" onClick={() => setPage(visiblePage + 1)} disabled={visiblePage === totalPages}><ChevronRight size={18} /></IconButton>
            </div>
          </div>
        </>}
      </div>
    </DataPanel>
  </section>;
}
