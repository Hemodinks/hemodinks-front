import type { IndicadorMotivoGlosa } from '../../services';

type Props = { motivos: IndicadorMotivoGlosa[] };

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const percent = (value: number) => value.toLocaleString('pt-BR', { style: 'percent', maximumFractionDigits: 1 });

// #517 (fase 2): onde a glosa se concentra. Ordem da API (maior valor glosado primeiro); a participação é a
// fatia do total glosado no período. Sem motivo aparece como "Não informado".
export function DashboardGlosaReasons({ motivos }: Props) {
  if (motivos.length === 0) return null;
  return <div className="dashboard-insurers">
    <h4 id="dashboard-glosa-reasons-title">Glosa por motivo</h4>
    {/* Rolagem horizontal no celular: a região precisa receber foco pelo teclado. */}
    {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
    <div className="dashboard-insurers-table" role="region" aria-labelledby="dashboard-glosa-reasons-title" tabIndex={0}>
      <table>
        <thead><tr>
          <th scope="col">Motivo</th><th scope="col">Cirurgias</th><th scope="col">Glosado</th><th scope="col">Do total glosado</th>
        </tr></thead>
        <tbody>
          {motivos.map(item => <tr key={item.motivo}>
            <th scope="row">{item.motivo}</th>
            <td>{item.cirurgias.toLocaleString('pt-BR')}</td>
            <td>{money(item.valorGlosado)}</td>
            <td>{percent(item.participacao)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}
