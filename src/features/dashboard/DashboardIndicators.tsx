import { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { getIndicadoresClinica, type IndicadoresClinica } from '../../services';
import { pluralize } from '../../shared/utils/pluralize';
import { getMotivoDeclinioLabel } from '../../shared/surgeryStatus';
import { DashboardInsurerIndicators } from './DashboardInsurerIndicators';
import { DashboardGlosaReasons } from './DashboardGlosaReasons';
import { ToneBadge } from '../../shared/components/indicatorTone/ToneBadge';
import { toneForDays, toneForGlosa, type IndicatorTone } from '../../shared/components/indicatorTone/indicatorTone';
import './dashboard-indicators.css';

type Props = { token: string; onOpenBilling?: () => void };
type State = { loading: boolean; data: IndicadoresClinica | null; failed: boolean };

export const INDICATOR_PERIODS = [3, 6, 12] as const;
const days = (value: number | null) => value == null ? '—' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${value === 1 ? 'dia' : 'dias'}`;
const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = (value: number | null) => value == null ? '—' : value.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

// "2 cirurgias declinadas · Desistência do paciente 1 · Óbito 1" (pela data do declínio).
function describeDeclines(data: IndicadoresClinica) {
  const total = data.cirurgiasDeclinadas ?? 0;
  if (!total) return 'Nenhuma cirurgia declinada';
  const motivos = (data.motivosDeclinio ?? []).map(item => `${getMotivoDeclinioLabel(item.motivo) || item.motivo} ${item.cirurgias}`);
  return [pluralize(total, 'cirurgia declinada', 'cirurgias declinadas'), ...motivos].join(' · ');
}

function isIndicadores(value: unknown): value is IndicadoresClinica {
  return Boolean(value) && typeof value === 'object' && typeof (value as IndicadoresClinica).cirurgiasConsolidadas === 'number';
}

// Indicadores de gestão no painel (#462): tempo até consolidar, até receber e taxa de glosa. Cartões, sem gráfico.
// Só para quem acessa o faturamento; o recorte (clínica, médico ou equipe) vem da API. Falha aqui não afeta o painel.
export function DashboardIndicators({ token, onOpenBilling }: Props) {
  const [meses, setMeses] = useState<number>(6);
  const [state, setState] = useState<State>({ loading: true, data: null, failed: false });

  useEffect(() => {
    let active = true;
    getIndicadoresClinica(token, meses)
      .then(data => { if (active) setState({ loading: false, data: isIndicadores(data) ? data : null, failed: !isIndicadores(data) }); })
      .catch(() => { if (active) setState({ loading: false, data: null, failed: true }); });
    return () => { active = false; };
  }, [token, meses]);

  const changePeriod = (period: number) => {
    if (period === meses) return;
    setMeses(period);
    setState(current => ({ ...current, loading: true }));
  };
  const data = state.data;
  // Cores (#517, ajuste visual): verde ótimo, amarelo na média, vermelho crítico. Cirurgias só ficam vermelhas se zeradas.
  const cards: { label: string; value: string; hint: string; tone: IndicatorTone }[] = data ? [
    { label: 'Da solicitação à consolidação', value: days(data.diasMediosSolicitacaoConsolidacao), tone: toneForDays(data.diasMediosSolicitacaoConsolidacao),
      hint: data.amostraSolicitacaoConsolidacao ? `Média de ${pluralize(data.amostraSolicitacaoConsolidacao, 'cirurgia', 'cirurgias')}` : 'Sem cirurgias com data de solicitação' },
    { label: 'Da consolidação ao recebimento', value: days(data.diasMediosConsolidacaoRecebimento), tone: toneForDays(data.diasMediosConsolidacaoRecebimento),
      hint: data.amostraConsolidacaoRecebimento ? `Média de ${pluralize(data.amostraConsolidacaoRecebimento, 'cirurgia paga', 'cirurgias pagas')}` : 'Nenhuma cirurgia paga com data' },
    { label: 'Taxa de glosa', value: percent(data.taxaGlosa), tone: toneForGlosa(data.taxaGlosa),
      hint: data.valorFaturado ? `${money(data.valorGlosado)} de ${money(data.valorFaturado)}` : 'Sem valores faturados' },
    { label: 'Cirurgias consolidadas', value: data.cirurgiasConsolidadas.toLocaleString('pt-BR'), hint: `Nos últimos ${meses} meses`,
      tone: data.cirurgiasConsolidadas === 0 ? 'bad' : 'neutral' },
    // Respostas antigas não trazem o campo: o cartão só aparece com a API nova.
    ...(typeof data.cirurgiasDeclinadas === 'number' ? [{ label: 'Taxa de desistência', value: percent(data.taxaDesistencia ?? null), tone: 'neutral' as IndicatorTone,
      hint: describeDeclines(data) }] : []),
  ] : [];

  return <section className="dashboard-section dashboard-indicators" data-tour="dashboard-indicators" aria-labelledby="dashboard-indicators-title" aria-busy={state.loading}>
    <div className="dashboard-indicators-head">
      <h3 id="dashboard-indicators-title"><Gauge size={21} aria-hidden="true" />Indicadores<small>pela data da consolidação</small></h3>
      <div className="dashboard-indicators-periods" role="group" aria-label="Período dos indicadores">
        {INDICATOR_PERIODS.map(period => <button key={period} type="button" aria-pressed={meses === period}
          className={meses === period ? 'is-active' : undefined} onClick={() => changePeriod(period)}>{period} meses</button>)}
      </div>
    </div>
    {state.loading && !data ? <p className="dashboard-indicators-state" role="status">Calculando indicadores…</p>
      : state.failed || !data ? <p className="dashboard-indicators-state">Não foi possível calcular os indicadores agora.</p>
      : <dl className="dashboard-indicators-grid">
        {cards.map(card => <div key={card.label} className="dashboard-indicators-card tone-card" data-tone={card.tone}>
          <dt>{card.label}</dt>
          <dd><strong>{card.value}</strong><ToneBadge tone={card.tone} /><small>{card.hint}</small></dd>
        </div>)}
      </dl>}
    {data && !state.failed && <DashboardInsurerIndicators convenios={data.convenios ?? []} />}
    {data && !state.failed && <DashboardGlosaReasons motivos={data.motivosGlosa ?? []} />}
    {onOpenBilling && data && <button type="button" className="dashboard-indicators-link" onClick={onOpenBilling}>Ver faturamento</button>}
  </section>;
}
