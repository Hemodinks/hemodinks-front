import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarClock, Hourglass, Wallet } from 'lucide-react';
import { getAReceber, type AReceber, type AReceberConvenio } from '../../services';
import { AlertMessage, DataPanel } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import { ToneBadge, ToneDot } from '../../shared/components/indicatorTone/ToneBadge';
import { toneForTerm, type IndicatorTone } from '../../shared/components/indicatorTone/indicatorTone';
import './billing-receivables.css';

type Props = { token: string };

const days = (value: number) => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${value === 1 ? 'dia' : 'dias'}`;

function isAReceber(value: unknown): value is AReceber {
  return Boolean(value) && typeof value === 'object' && Array.isArray((value as AReceber).convenios)
    && typeof (value as AReceber).total?.valor === 'number' && typeof (value as AReceber).previsao?.atrasado === 'number';
}

const TERM_LABELS: Partial<Record<IndicatorTone, string>> = { good: 'Até 30', average: '31–60', warning: '61–90', bad: 'Acima de 90' };

function paymentTerm(item: AReceberConvenio) {
  if (item.prazoMedioDias == null) return 'Sem histórico';
  return item.usaMediaClinica ? `${days(item.prazoMedioDias)} (média da clínica)` : days(item.prazoMedioDias);
}

// Prazo médio com o selo do período (texto + cor); passou de 90 dias fica vermelho.
function PaymentTerm({ item }: { item: AReceberConvenio }) {
  const tone = toneForTerm(item.prazoMedioDias);
  return <span className="billing-receivables-term">{paymentTerm(item)}<ToneBadge tone={tone} label={TERM_LABELS[tone]} /></span>;
}

// #516: "quanto vou receber e quando?" — cirurgias consolidadas e não pagas, no recorte do faturamento (a API aplica
// clínica, médico ou equipe). Faixas pela data da consolidação; previsão pelo prazo médio de pagamento do convênio.
export function BillingReceivables({ token }: Props) {
  const query = useQuery({
    queryKey: ['billingReceivables', token],
    queryFn: () => getAReceber(token),
  });
  const data = isAReceber(query.data) ? query.data : null;

  if (query.isPending) return <DataPanel><p className="empty-row" role="status">Calculando valores a receber...</p></DataPanel>;
  if (query.error || !data) {
    return <AlertMessage type="error">
      {query.error instanceof Error ? query.error.message : 'Não foi possível calcular os valores a receber.'}
    </AlertMessage>;
  }

  // Cores por período (30, 60, 90 dias): verde, amarelo, laranja e vermelho acima de 90. Faixa zerada fica neutra.
  type Card = { label: string; value: number; tone: IndicatorTone; hint?: string };
  const tinted = (value: number, tone: IndicatorTone): IndicatorTone => value > 0 ? tone : 'neutral';
  const aging: Card[] = [
    { label: 'Até 30 dias', value: data.total.ate30, tone: tinted(data.total.ate30, 'good') },
    { label: '31 a 60 dias', value: data.total.de31a60, tone: tinted(data.total.de31a60, 'average') },
    { label: '61 a 90 dias', value: data.total.de61a90, tone: tinted(data.total.de61a90, 'warning') },
    { label: 'Acima de 90 dias', value: data.total.acima90, tone: tinted(data.total.acima90, 'bad') },
  ];
  const forecast: Card[] = [
    { label: 'Previsão já passou', value: data.previsao.atrasado, hint: 'Pagamento esperado antes de hoje', tone: tinted(data.previsao.atrasado, 'bad') },
    { label: 'Próximos 30 dias', value: data.previsao.proximos30, tone: tinted(data.previsao.proximos30, 'good') },
    { label: '31 a 60 dias', value: data.previsao.de31a60, tone: tinted(data.previsao.de31a60, 'average') },
    { label: '61 a 90 dias', value: data.previsao.de61a90, tone: tinted(data.previsao.de61a90, 'warning') },
    ...(data.previsao.depois90 > 0 ? [{ label: 'Depois de 90 dias', value: data.previsao.depois90, tone: 'bad' as const }] : []),
    ...(data.previsao.semPrevisao > 0 ? [{ label: 'Sem previsão', value: data.previsao.semPrevisao, hint: 'Nenhum pagamento nos últimos 12 meses', tone: 'neutral' as const }] : []),
  ];
  // Participação de cada faixa no total em aberto: barra na cor da faixa + percentual escrito.
  const share = (value: number) => data.total.valor > 0 ? Math.min(1, Math.max(0, value / data.total.valor)) : 0;
  const card = (item: Card) => <div key={item.label} className="billing-receivables-card tone-card" data-tone={item.tone}>
    <dt>{item.label}</dt>
    <dd>
      <strong>{formatCurrency(item.value)}</strong>
      <span className="billing-receivables-share" aria-hidden="true"><span style={{ width: `${share(item.value) * 100}%` }} /></span>
      <small>{share(item.value).toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 0 })} do total{item.hint ? ` · ${item.hint}` : ''}</small>
    </dd>
  </div>;
  // Célula da faixa: valor com fundo leve na cor do período; zero fica apagado.
  // data-label: no celular a linha vira cartão e cada valor mostra o nome da coluna (#444).
  const band = (value: number, tone: IndicatorTone, label: string) => value > 0
    ? <td className="billing-receivables-band" data-tone={tone} data-label={label}>{formatCurrency(value)}</td>
    : <td className="billing-receivables-zero" data-label={label}>{formatCurrency(0)}</td>;
  const clinicTerm = data.prazoMedioClinicaDias == null
    ? 'A clínica ainda não tem pagamentos registrados nos últimos 12 meses.'
    : `Média da clínica: ${days(data.prazoMedioClinicaDias)} (${pluralize(data.amostraClinica, 'pagamento', 'pagamentos')}).`;

  return <section className="billing-receivables" data-tour="receivables-panel" aria-labelledby="billing-receivables-title">
    <DataPanel>
      <div className="billing-receivables-head">
        <h3 id="billing-receivables-title"><Wallet size={21} aria-hidden="true" />A receber</h3>
        <p><strong>{formatCurrency(data.total.valor)}</strong> em {pluralize(data.total.quantidade, 'cirurgia consolidada não paga', 'cirurgias consolidadas não pagas')}</p>
      </div>
      {data.total.quantidade === 0 ? <p className="empty-row" role="status">Nenhum valor a receber no momento.</p> : <>
        <h4><Hourglass size={17} aria-hidden="true" />Tempo desde a consolidação</h4>
        <dl className="billing-receivables-grid">
          {aging.map(card)}
        </dl>

        <h4><CalendarClock size={17} aria-hidden="true" />Previsão de entrada</h4>
        <p className="billing-receivables-rule">
          Baseada no prazo médio de pagamento de cada convênio nos últimos 12 meses (data do pagamento − data da consolidação).
          Convênios com menos de {pluralize(data.minimoPagamentos, 'pagamento', 'pagamentos')} usam a média da clínica. {clinicTerm}
        </p>
        <dl className="billing-receivables-grid">
          {forecast.map(card)}
        </dl>

        <h4><Building2 size={17} aria-hidden="true" />Por convênio</h4>
        {/* Rolagem horizontal no celular: a região precisa receber foco pelo teclado. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className="billing-receivables-table" role="region" aria-label="A receber por convênio" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">Convênio</th><th scope="col">Em aberto</th><th scope="col"><ToneDot tone="good" />Até 30</th>
              <th scope="col"><ToneDot tone="average" />31–60</th><th scope="col"><ToneDot tone="warning" />61–90</th>
              <th scope="col"><ToneDot tone="bad" />Acima de 90</th><th scope="col">Prazo médio</th>
            </tr></thead>
            <tbody>
              {data.convenios.map(item => <tr key={`${item.convenioId ?? 'texto'}-${item.convenio}`}>
                <th scope="row">{item.convenio}<small>{pluralize(item.faixas.quantidade, 'cirurgia', 'cirurgias')}</small></th>
                <td className="billing-receivables-open" data-label="Em aberto">{formatCurrency(item.faixas.valor)}</td>
                {band(item.faixas.ate30, 'good', 'Até 30 dias')}
                {band(item.faixas.de31a60, 'average', '31–60 dias')}
                {band(item.faixas.de61a90, 'warning', '61–90 dias')}
                {band(item.faixas.acima90, 'bad', 'Acima de 90 dias')}
                <td data-label="Prazo médio"><PaymentTerm item={item} /></td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <ul className="tone-legend" aria-label="Legenda das cores por período">
          <li><ToneDot tone="good" />Até 30 dias</li><li><ToneDot tone="average" />31 a 60 dias</li>
          <li><ToneDot tone="warning" />61 a 90 dias</li><li><ToneDot tone="bad" />Acima de 90 dias ou previsão vencida</li>
        </ul>
      </>}
    </DataPanel>
  </section>;
}
