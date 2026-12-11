import { useQuery } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { getAReceber, type AReceber, type AReceberConvenio } from '../../services';
import { AlertMessage, DataPanel } from '../../shared/components/ui';
import { formatCurrency } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import './billing-receivables.css';

type Props = { token: string };

const days = (value: number) => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${value === 1 ? 'dia' : 'dias'}`;

function isAReceber(value: unknown): value is AReceber {
  return Boolean(value) && typeof value === 'object' && Array.isArray((value as AReceber).convenios)
    && typeof (value as AReceber).total?.valor === 'number' && typeof (value as AReceber).previsao?.atrasado === 'number';
}

function paymentTerm(item: AReceberConvenio) {
  if (item.prazoMedioDias == null) return 'Sem histórico';
  return item.usaMediaClinica ? `${days(item.prazoMedioDias)} (média da clínica)` : days(item.prazoMedioDias);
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

  const aging = [
    { label: 'Até 30 dias', value: data.total.ate30 },
    { label: '31 a 60 dias', value: data.total.de31a60 },
    { label: '61 a 90 dias', value: data.total.de61a90 },
    { label: 'Acima de 90 dias', value: data.total.acima90 },
  ];
  const forecast = [
    { label: 'Previsão já passou', value: data.previsao.atrasado, hint: 'Pagamento esperado antes de hoje' },
    { label: 'Próximos 30 dias', value: data.previsao.proximos30 },
    { label: '31 a 60 dias', value: data.previsao.de31a60 },
    { label: '61 a 90 dias', value: data.previsao.de61a90 },
    ...(data.previsao.depois90 > 0 ? [{ label: 'Depois de 90 dias', value: data.previsao.depois90 }] : []),
    ...(data.previsao.semPrevisao > 0 ? [{ label: 'Sem previsão', value: data.previsao.semPrevisao, hint: 'Nenhum pagamento nos últimos 12 meses' }] : []),
  ];
  const clinicTerm = data.prazoMedioClinicaDias == null
    ? 'A clínica ainda não tem pagamentos registrados nos últimos 12 meses.'
    : `Média da clínica: ${days(data.prazoMedioClinicaDias)} (${pluralize(data.amostraClinica, 'pagamento', 'pagamentos')}).`;

  return <section className="billing-receivables" aria-labelledby="billing-receivables-title">
    <DataPanel>
      <div className="billing-receivables-head">
        <h3 id="billing-receivables-title"><Wallet size={21} aria-hidden="true" />A receber</h3>
        <p><strong>{formatCurrency(data.total.valor)}</strong> em {pluralize(data.total.quantidade, 'cirurgia consolidada não paga', 'cirurgias consolidadas não pagas')}</p>
      </div>
      {data.total.quantidade === 0 ? <p className="empty-row" role="status">Nenhum valor a receber no momento.</p> : <>
        <h4>Tempo desde a consolidação</h4>
        <dl className="billing-receivables-grid">
          {aging.map(item => <div key={item.label} className="billing-receivables-card">
            <dt>{item.label}</dt><dd><strong>{formatCurrency(item.value)}</strong></dd>
          </div>)}
        </dl>

        <h4>Previsão de entrada</h4>
        <p className="billing-receivables-rule">
          Baseada no prazo médio de pagamento de cada convênio nos últimos 12 meses (data do pagamento − data da consolidação).
          Convênios com menos de {pluralize(data.minimoPagamentos, 'pagamento', 'pagamentos')} usam a média da clínica. {clinicTerm}
        </p>
        <dl className="billing-receivables-grid">
          {forecast.map(item => <div key={item.label} className="billing-receivables-card">
            <dt>{item.label}</dt>
            <dd><strong>{formatCurrency(item.value)}</strong>{item.hint && <small>{item.hint}</small>}</dd>
          </div>)}
        </dl>

        <h4>Por convênio</h4>
        {/* Rolagem horizontal no celular: a região precisa receber foco pelo teclado. */}
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div className="billing-receivables-table" role="region" aria-label="A receber por convênio" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">Convênio</th><th scope="col">Em aberto</th><th scope="col">Até 30</th><th scope="col">31–60</th>
              <th scope="col">61–90</th><th scope="col">Acima de 90</th><th scope="col">Prazo médio</th>
            </tr></thead>
            <tbody>
              {data.convenios.map(item => <tr key={`${item.convenioId ?? 'texto'}-${item.convenio}`}>
                <th scope="row">{item.convenio}<small>{pluralize(item.faixas.quantidade, 'cirurgia', 'cirurgias')}</small></th>
                <td>{formatCurrency(item.faixas.valor)}</td>
                <td>{formatCurrency(item.faixas.ate30)}</td>
                <td>{formatCurrency(item.faixas.de31a60)}</td>
                <td>{formatCurrency(item.faixas.de61a90)}</td>
                <td>{formatCurrency(item.faixas.acima90)}</td>
                <td>{paymentTerm(item)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
      </>}
    </DataPanel>
  </section>;
}
