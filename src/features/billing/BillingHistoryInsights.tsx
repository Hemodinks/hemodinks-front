import { useState } from 'react';
import { BarChart3, CircleDollarSign, PieChart, ReceiptText, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { CSSProperties } from 'react';
import { DataPanel } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { getBillingQuarterHighlights, getBillingQuarterPerformanceTone, getElapsedMonths, getPartialQuarters } from './billingHistory';
import type { BillingHistoryMonth, BillingHistoryYear } from './billingHistory';

// Cores categóricas validadas (claro e escuro) em billing-history-charts.css: --quarter-1..4.
const QUARTER_COLORS = [1, 2, 3, 4].map((quarter) => `var(--quarter-${quarter})`);

function formatPercentage(value: number) {
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

// Teto = 4 passos "redondos" logo acima do maior valor, para os ticks saírem inteiros (R$ 21 mil -> eixo de
// R$ 24 mil com passos de R$ 6 mil; antes virava R$ 50 mil e metade do gráfico ficava vazia).
function getChartMaximum(value: number) {
  if (value <= 0) return 1;
  const rawStep = value / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const step = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((candidate) => normalized <= candidate) ?? 10) * magnitude;
  return step * 4;
}

function formatVariation(value: number, average: number) {
  if (average <= 0) return '';
  const variation = ((value - average) / average) * 100;
  return `${variation >= 0 ? '+' : '−'}${Math.abs(variation).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% vs. média`;
}

function formatChartAxisValue(value: number) {
  if (value === 0) return 'R$ 0';
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (value >= 1_000) return `R$ ${(value / 1_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `R$ ${value.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

type BillingHistoryYearPickerProps = {
  years: BillingHistoryYear[];
  selectedYear: number;
  onChange: (year: number) => void;
};

function BillingHistoryYearPicker({ years, selectedYear, onChange }: BillingHistoryYearPickerProps) {
  return (
    <div className="billing-history-year-picker" role="group" aria-label="Ano exibido">
      {years.map((year) => (
        <button
          type="button"
          className={selectedYear === year.year ? 'is-active' : ''}
          aria-pressed={selectedYear === year.year}
          onClick={() => onChange(year.year)}
          key={year.year}
        >
          {year.year}
        </button>
      ))}
    </div>
  );
}

type QuarterlyDashboardProps = BillingHistoryYearPickerProps & {
  year: BillingHistoryYear;
};

export function QuarterlyDashboard({ year, years, selectedYear, onChange }: QuarterlyDashboardProps) {
  const quarters = getBillingQuarterHighlights(year);
  const annualGrossAmount = year.summary.totalGrossAmount;
  const partialQuarters = getPartialQuarters(year.year);

  return (
    <DataPanel className="billing-history-quarter-dashboard">
      <div className="billing-history-section-header">
        <div>
          <span className="eyebrow">Destaques trimestrais</span>
          <h3>Comparativo trimestral de faturamento</h3>
          <p>Destaca o trimestre de maior e o de menor faturamento entre os já encerrados. O trimestre em andamento fica fora da comparação.</p>
        </div>
        <BillingHistoryYearPicker years={years} selectedYear={selectedYear} onChange={onChange} />
      </div>
      <div className="billing-history-quarter-legend" aria-label="Legenda dos destaques trimestrais">
        <span className="is-most-profitable"><i />Maior faturamento</span>
        <span className="is-least-profitable"><i />Menor faturamento</span>
        <span className="is-partial"><i />Em andamento (parcial)</span>
      </div>
      <div className="billing-history-quarter-grid">
        {quarters.map((quarter) => {
          const tone = getBillingQuarterPerformanceTone(quarter.quarter, quarters, partialQuarters);
          const participation = annualGrossAmount > 0 ? (quarter.totalGrossAmount / annualGrossAmount) * 100 : 0;
          const monthsWithBilling = quarter.months.filter((month) => month.summary.totalGrossAmount > 0);
          const highestAmount = Math.max(...monthsWithBilling.map((month) => month.summary.totalGrossAmount), 0);
          const lowestAmount = monthsWithBilling.length
            ? Math.min(...monthsWithBilling.map((month) => month.summary.totalGrossAmount))
            : 0;
          const highestMonths = monthsWithBilling.filter((month) => month.summary.totalGrossAmount === highestAmount);
          const lowestMonths = monthsWithBilling.filter((month) => month.summary.totalGrossAmount === lowestAmount);
          const toneLabel = tone === 'most-profitable'
            ? 'Maior faturamento'
            : tone === 'least-profitable'
              ? 'Menor faturamento'
              : tone === 'partial' ? 'Parcial' : quarter.totalGrossAmount === 0 ? 'Sem faturamento' : '';

          return <article className={`billing-history-quarter-card is-${tone}`} key={quarter.quarter}>
            <div className="billing-history-quarter-title">
              <strong>{quarter.quarter}º trimestre</strong>
              {toneLabel && <span className={`billing-history-quarter-badge is-${tone}`}>{toneLabel}</span>}
            </div>
            <div className="billing-history-quarter-total">
              <strong>{formatCurrency(quarter.totalGrossAmount)}</strong>
              <small>{formatPercentage(participation)} do faturamento anual</small>
            </div>
            {monthsWithBilling.length > 0 ? <>
              <div className="billing-history-quarter-highlight">
                <TrendingUp className="is-highest" size={18} aria-hidden="true" />
                <span><small>{highestMonths.length > 1 ? 'Empate no maior mês' : 'Maior mês'}</small><strong>{highestMonths.map((month) => month.name).join(' e ')}</strong></span>
                <b>{formatCurrency(highestAmount)}</b>
              </div>
              {monthsWithBilling.length > 1 && (
                <div className="billing-history-quarter-highlight">
                  <TrendingDown className="is-lowest" size={18} aria-hidden="true" />
                  <span><small>{lowestMonths.length > 1 ? 'Empate no menor mês' : 'Menor mês'}</small><strong>{lowestMonths.map((month) => month.name).join(' e ')}</strong></span>
                  <b>{formatCurrency(lowestAmount)}</b>
                </div>
              )}
            </> : (
              <div className="billing-history-quarter-empty"><ReceiptText size={18} aria-hidden="true" /><span><strong>Sem faturamento</strong><small>Nenhum mês possui valor informado.</small></span></div>
            )}
          </article>;
        })}
      </div>
    </DataPanel>
  );
}

type BillingHistoryChartsProps = BillingHistoryYearPickerProps & {
  year: BillingHistoryYear;
};

export function BillingHistoryCharts({ year, years, selectedYear, onChange }: BillingHistoryChartsProps) {
  const [hoveredQuarter, setHoveredQuarter] = useState<number | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<number | null>(null);

  // #292: trocar de ano limpa o trimestre destacado na própria renderização.
  const [quartersYear, setQuartersYear] = useState(year.year);
  if (quartersYear !== year.year) {
    setQuartersYear(year.year);
    setHoveredQuarter(null);
    setSelectedQuarter(null);
  }

  const quarters = getBillingQuarterHighlights(year);
  const positiveMonths = year.months.filter((month) => month.summary.totalGrossAmount > 0);
  const maximumMonthlyAmount = Math.max(...positiveMonths.map((month) => month.summary.totalGrossAmount), 0);
  const chartMaximum = getChartMaximum(maximumMonthlyAmount);
  const chartTicks = Array.from({ length: 5 }, (_, index) => chartMaximum - (chartMaximum / 4) * index);
  const annualAmount = year.summary.totalGrossAmount;
  const elapsedMonths = getElapsedMonths(year.year);
  const averageMonthlyAmount = elapsedMonths > 0 ? annualAmount / elapsedMonths : 0;
  const highestMonth = positiveMonths.reduce<BillingHistoryMonth | null>((current, month) => (
    !current || month.summary.totalGrossAmount > current.summary.totalGrossAmount ? month : current
  ), null);
  // Com um único mês faturado, ele não é também o "menor mês".
  const lowestMonth = positiveMonths.length > 1 ? positiveMonths.reduce<BillingHistoryMonth | null>((current, month) => (
    !current || month.summary.totalGrossAmount < current.summary.totalGrossAmount ? month : current
  ), null) : null;
  const quarterPercentages = quarters.map((quarter) => (annualAmount > 0 ? (quarter.totalGrossAmount / annualAmount) * 100 : 0));
  const quarterMetrics = quarters.map((quarter, index) => ({
    quarter,
    color: QUARTER_COLORS[index],
    percentage: quarterPercentages[index],
    // Início da fatia = soma dos trimestres anteriores (sem variável reatribuída durante a renderização).
    start: quarterPercentages.slice(0, index).reduce((total, value) => total + value, 0),
  }));
  const largestQuarterAmount = Math.max(...quarters.map((quarter) => quarter.totalGrossAmount), 0);
  const activeQuarter = hoveredQuarter ?? selectedQuarter;
  const activeQuarterMetric = quarterMetrics.find(({ quarter }) => quarter.quarter === activeQuarter) ?? null;
  const toggleQuarter = (quarter: number, hasBilling: boolean) => {
    if (!hasBilling) return;
    setSelectedQuarter((current) => current === quarter ? null : quarter);
  };

  return (
    <div className="billing-history-charts-view">
      <DataPanel className="billing-history-charts-heading">
        <div className="billing-history-section-header">
          <div>
            <span className="eyebrow">Visão gráfica</span>
            <h3>Faturamento de {year.year}</h3>
            <p>Compare a evolução mensal e a participação de cada trimestre no total anual.</p>
          </div>
          <BillingHistoryYearPicker years={years} selectedYear={selectedYear} onChange={onChange} />
        </div>
      </DataPanel>

      <section className="billing-history-chart-kpis" aria-label={`Indicadores de faturamento de ${year.year}`}>
        <article className="is-annual"><Wallet size={20} aria-hidden="true" /><span><small>Faturamento anual</small><strong>{formatCurrency(annualAmount)}</strong></span></article>
        <article className="is-average"><CircleDollarSign size={20} aria-hidden="true" /><span><small>Média mensal · {elapsedMonths} {elapsedMonths === 1 ? 'mês' : 'meses'}</small><strong>{formatCurrency(averageMonthlyAmount)}</strong></span></article>
        <article className="is-highest"><TrendingUp size={20} aria-hidden="true" /><span><small>Melhor mês</small><strong>{highestMonth ? highestMonth.name : 'Sem faturamento'}</strong>{highestMonth && <b>{formatCurrency(highestMonth.summary.totalGrossAmount)} · {formatVariation(highestMonth.summary.totalGrossAmount, averageMonthlyAmount)}</b>}</span></article>
        <article className="is-lowest"><TrendingDown size={20} aria-hidden="true" /><span><small>Menor mês com faturamento</small><strong>{lowestMonth ? lowestMonth.name : positiveMonths.length === 1 ? 'Só um mês faturado' : 'Sem faturamento'}</strong>{lowestMonth && <b>{formatCurrency(lowestMonth.summary.totalGrossAmount)} · {formatVariation(lowestMonth.summary.totalGrossAmount, averageMonthlyAmount)}</b>}</span></article>
      </section>

      <div className="billing-history-charts-grid">
        <DataPanel className="billing-history-chart-panel billing-history-bar-panel">
          <div className="billing-history-chart-title"><BarChart3 size={21} /><div><h3>Faturamento por mês</h3><p>Total bruto mensal</p></div></div>
          <div className="billing-history-bar-chart" role="group" aria-label={`Gráfico de barras do faturamento mensal de ${year.year}`}>
            <div className="billing-history-bar-axis" aria-hidden="true">
              {chartTicks.map((tick) => <span key={tick}>{formatChartAxisValue(tick)}</span>)}
            </div>
            <div className="billing-history-bar-plot">
              {year.months.map((month) => {
              const height = month.summary.totalGrossAmount > 0
                ? Math.max((month.summary.totalGrossAmount / chartMaximum) * 100, 3)
                : 0;
              const quarter = Math.ceil(month.month / 3);
              const tooltipId = `billing-bar-tooltip-${year.year}-${month.month}`;
              return (
                <div
                  className={`billing-history-bar-column${activeQuarter === quarter ? ' is-active' : ''}${activeQuarter !== null && activeQuarter !== quarter ? ' is-muted' : ''}`}
                  // Ponto do gráfico focável para expor o tooltip pelo teclado (WCAG 2.1.1 e 1.4.13).
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                  tabIndex={0}
                  aria-describedby={tooltipId}
                  aria-label={`${month.name} de ${year.year}, ${quarter}º trimestre, ${formatCurrency(month.summary.totalGrossAmount)}`}
                  key={month.month}
                >
                  <span className="billing-history-chart-tooltip" id={tooltipId} role="tooltip">
                    <strong>{month.name} de {year.year}</strong>
                    <small>{quarter}º trimestre</small>
                    <b>{formatCurrency(month.summary.totalGrossAmount)}</b>
                  </span>
                  {/* Rótulo direto só no maior e no menor mês; os demais valores ficam na dica (mouse ou teclado). */}
                  <div className="billing-history-bar-track">
                    <span className={height === 0 ? 'is-zero' : ''} style={{ height: `${height}%` }} />
                    {(month === highestMonth || month === lowestMonth) && height > 0 && (
                      <span className="billing-history-bar-value" style={{ bottom: `${height}%` }}>{formatChartAxisValue(month.summary.totalGrossAmount)}</span>
                    )}
                  </div>
                  <strong><span className="billing-history-bar-label-long">{month.name.slice(0, 3)}</span><span className="billing-history-bar-label-short">{month.name.slice(0, 1)}</span></strong>
                </div>
              );
              })}
            </div>
          </div>
          <p className="billing-history-chart-help">Valores no maior e no menor mês. Passe o mouse ou use o teclado para ver os demais.</p>
        </DataPanel>

        <DataPanel className="billing-history-chart-panel billing-history-pie-panel">
          <div className="billing-history-chart-title"><PieChart size={21} /><div><h3>Participação por trimestre</h3><p>Distribuição do total anual</p></div></div>
          <div className="billing-history-pie-layout">
            {/* Barra 100% empilhada no lugar da rosca: mesma leitura em metade do espaço. */}
            <div className="billing-history-share" onMouseLeave={() => setHoveredQuarter(null)}>
              <p className="billing-history-share-total">
                <small>{activeQuarterMetric ? `${activeQuarterMetric.quarter.quarter}º trimestre` : 'Total anual'}</small>
                <strong>{formatCurrency(activeQuarterMetric?.quarter.totalGrossAmount ?? annualAmount)}</strong>
                {activeQuarterMetric && <span>{formatPercentage(activeQuarterMetric.percentage)} do ano</span>}
              </p>
              <div className="billing-history-share-bar" role="img"
                aria-label={`Participação dos trimestres no faturamento de ${year.year}: ${quarterMetrics.map(({ quarter, percentage }) => `${quarter.quarter}º ${formatPercentage(percentage)}`).join(', ')}`}>
                {quarterMetrics.filter(({ percentage }) => percentage > 0).map(({ quarter, color, percentage }) => (
                  <span key={quarter.quarter}
                    className={`billing-history-share-segment${quarter.totalGrossAmount === largestQuarterAmount ? ' is-largest' : ''}${activeQuarter === quarter.quarter ? ' is-active' : ''}${activeQuarter !== null && activeQuarter !== quarter.quarter ? ' is-muted' : ''}`}
                    style={{ flexGrow: percentage, backgroundColor: color } as CSSProperties}
                    onMouseEnter={() => setHoveredQuarter(quarter.quarter)}>
                    {percentage >= 12 && <small>{quarter.quarter}º · {formatPercentage(percentage)}</small>}
                  </span>
                ))}
              </div>
            </div>
            <ul className="billing-history-pie-legend">
              {quarterMetrics.map(({ quarter, color, percentage }) => {
                const hasBilling = quarter.totalGrossAmount > 0;
                const isLargest = hasBilling && quarter.totalGrossAmount === largestQuarterAmount;
                return <li className={`${activeQuarter === quarter.quarter ? 'is-active ' : ''}${hasBilling ? '' : 'is-zero'}`} key={quarter.quarter}>
                  <button
                    type="button"
                    disabled={!hasBilling}
                    aria-pressed={selectedQuarter === quarter.quarter}
                    aria-label={`Consultar ${quarter.quarter}º trimestre de ${year.year}, ${quarter.months[0].name} a ${quarter.months[2].name}`}
                    onMouseEnter={() => setHoveredQuarter(quarter.quarter)}
                    onMouseLeave={() => setHoveredQuarter(null)}
                    onFocus={() => setHoveredQuarter(quarter.quarter)}
                    onBlur={() => setHoveredQuarter(null)}
                    onClick={() => toggleQuarter(quarter.quarter, hasBilling)}
                  >
                    <i style={{ backgroundColor: color }} />
                    <span><strong>{quarter.quarter}º trimestre</strong><small>{percentage > 0 ? formatPercentage(percentage) : 'Sem faturamento'}</small>{isLargest && <em>Maior participação</em>}</span>
                    <b>{formatCurrency(quarter.totalGrossAmount)}</b>
                  </button>
                </li>;
              })}
            </ul>
            <p className="billing-history-pie-note">Selecione um trimestre para destacar seus meses no gráfico mensal.</p>
          </div>
        </DataPanel>
      </div>
    </div>
  );
}

export function BillingHistoryMonthSummary({ month }: { month: BillingHistoryMonth }) {
  const summary = month.summary;
  return (
    <section className="billing-history-month-summary" aria-label={`Resumo financeiro de ${month.name}`}>
      <div className="billing-history-month-summary-heading">
        <div><span className="eyebrow">Composição mensal</span><h3>Total faturado em {month.name}</h3></div>
        <strong>{formatCurrency(summary.totalGrossAmount)}</strong>
      </div>
      <div className="billing-history-month-summary-grid">
        <article className="is-gross"><Wallet size={19} /><span><small>Total faturado</small><strong>{formatCurrency(summary.totalGrossAmount)}</strong></span></article>
        <article className="is-glosa"><TrendingDown size={19} /><span><small>Total de glosas</small><strong>{formatCurrency(summary.totalGlosaAmount)}</strong></span></article>
        <article className="is-net"><CircleDollarSign size={19} /><span><small>Total líquido</small><strong>{formatCurrency(summary.totalNetAmount)}</strong></span></article>
        <article><ReceiptText size={19} /><span><small>Atendimentos</small><strong>{summary.totalRecords}</strong></span></article>
        <article><TrendingUp size={19} /><span><small>Pagos</small><strong>{summary.paidCount}</strong></span></article>
        <article><TrendingDown size={19} /><span><small>Pendentes</small><strong>{summary.pendingCount + summary.missingAmountCount}</strong></span></article>
      </div>
    </section>
  );
}
