import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FileDown, ListChecks, ScrollText, Users } from 'lucide-react';
import { getExtratoMedico } from '../../services';
import { sessionEpoch } from '../../services/sessionEpoch';
import { AlertMessage, Button, DataPanel, SelectField } from '../../shared/components/ui';
import type { IndicatorTone } from '../../shared/components/indicatorTone/indicatorTone';
import { ToneBadge } from '../../shared/components/indicatorTone/ToneBadge';
import { resolveReportIdentity } from '../../shared/export/reportIdentity';
import { queryKeys } from '../../shared/queryKeys';
import { downloadBlob } from '../../shared/utils/downloadFile';
import { formatCurrency, formatPersonName, getErrorMessage, toDisplayDate } from '../../shared/utils/formatters';
import { pluralize } from '../../shared/utils/pluralize';
import type { AuthSession, MedicalUserOption } from '../../types';
import { billingHistoryQuery } from './billingHistoryQuery';
import { getPeriodLabel, getStatementDoctors, getStatementFileName, getStatementPeriods, getStatementStatus, isExtratoMedico, STATEMENT_MONTHS, STATEMENT_NOTE, type StatementPeriod } from './doctorStatement';
import { createDoctorStatementPdf } from './doctorStatementPdf';
import './doctor-statement.css';

const TEAM_PROFILE_ID = 6;

type Props = { session: AuthSession; isMedical: boolean; medicalUsers: MedicalUserOption[]; companyName: string };

// #543: "quanto o médico faturou, recebeu e ainda tem a receber no mês?" O médico só vê o próprio extrato (a API garante).
export function DoctorStatementPanel({ session, isMedical, medicalUsers, companyName }: Props) {
  const { token } = session;
  const [chosenPeriod, setChosenPeriod] = useState<StatementPeriod | null>(null);
  const [chosenDoctor, setChosenDoctor] = useState<number | null>(null);
  // Mesma consulta da aba Histórico sem filtros: só para montar os médicos e os anos.
  const history = useQuery(billingHistoryQuery(session, isMedical));
  const patients = history.data ?? [];
  const doctors = isMedical ? [] : getStatementDoctors(patients, medicalUsers, session.user.perfilId === TEAM_PROFILE_ID);
  const { years, initial } = getStatementPeriods(patients);
  const period = chosenPeriod ?? initial;
  const doctorId = isMedical ? session.user.id : chosenDoctor ?? (doctors.length === 1 ? doctors[0].id : null);

  const query = useQuery({
    queryKey: queryKeys.extratoMedico(token, doctorId, period.year, period.month),
    queryFn: () => getExtratoMedico(token, { ano: period.year, mes: period.month, medicoUserId: doctorId ?? undefined }),
    enabled: doctorId != null && !history.isPending,
    staleTime: 0,
  });
  const data = isExtratoMedico(query.data) ? query.data : null;
  const download = useMutation({
    // A sessão é a do clique, não a de quando a geração começa.
    mutationFn: async (epoch: number) => {
      if (!data) return;
      const identity = await resolveReportIdentity({
        clinicName: companyName, title: 'Extrato do médico', sessionToken: token,
        contextLines: [formatPersonName(data.medico), getPeriodLabel({ year: data.ano, month: data.mes })],
      });
      const pdf = (await createDoctorStatementPdf(data, identity)).output('blob');
      // Sessão trocada enquanto o PDF era montado: não baixa dados da sessão anterior.
      if (epoch === sessionEpoch()) downloadBlob(pdf, getStatementFileName(data));
    },
  });
  const change = (action: () => void) => { download.reset(); action(); };

  if (history.isPending) return <DataPanel><p className="empty-row" role="status">Carregando extrato...</p></DataPanel>;

  const cards: Array<{ label: string; value: number; hint: string; tone: IndicatorTone }> = data ? [
    { label: 'Faturado', value: data.resumo.faturado, hint: pluralize(data.resumo.cirurgias, 'cirurgia no mês', 'cirurgias no mês'), tone: 'neutral' },
    { label: 'Pago', value: data.resumo.pago, hint: 'Valor registrado no pagamento', tone: data.resumo.pago > 0 ? 'good' : 'neutral' },
    { label: 'Glosado', value: data.resumo.glosado, hint: 'Glosa registrada nas cirurgias', tone: data.resumo.glosado > 0 ? 'warning' : 'neutral' },
    { label: 'A receber', value: data.resumo.aReceber, hint: 'Cirurgias não pagas, já sem a glosa', tone: data.resumo.aReceber > 0 ? 'average' : 'neutral' },
  ] : [];

  return <section className="billing-receivables statement-panel" data-tour="statement-panel" aria-labelledby="statement-title">
    <DataPanel>
      <div className="statement-head">
        <h3 id="statement-title"><ScrollText size={21} aria-hidden="true" />Extrato do médico</h3>
        <Button className="statement-download" data-tour="statement-download" disabled={!data || query.isFetching || download.isPending} onClick={() => download.mutate(sessionEpoch())}>
          <FileDown size={17} aria-hidden="true" />{download.isPending ? 'Gerando PDF...' : 'Baixar PDF'}
        </Button>
      </div>
      <p className="billing-receivables-rule">{isMedical ? 'Suas cirurgias consolidadas no mês, com o que foi pago e o que falta receber.' : 'Cirurgias consolidadas do médico no mês, com o que foi pago e o que falta receber.'}</p>
      <div className="billing-filter-grid statement-filters" data-tour="statement-filters" role="group" aria-label="Filtros do extrato">
        {!isMedical && <SelectField className="filter-field statement-doctor" label="Médico" value={doctorId ?? ''}
          onChange={(event) => change(() => setChosenDoctor(Number(event.target.value) || null))}>
          <option value="">Escolha o médico</option>
          {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
        </SelectField>}
        <SelectField className="filter-field" label="Mês" value={period.month} onChange={(event) => change(() => setChosenPeriod({ ...period, month: Number(event.target.value) }))}>
          {STATEMENT_MONTHS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
        </SelectField>
        <SelectField className="filter-field" label="Ano" value={period.year} onChange={(event) => change(() => setChosenPeriod({ ...period, year: Number(event.target.value) }))}>
          {years.map((year) => <option key={year} value={year}>{year}</option>)}
        </SelectField>
      </div>
      {history.error && <AlertMessage type="error">Não foi possível carregar todos os médicos e anos. Atualize a página para tentar de novo.</AlertMessage>}
      {download.error && <AlertMessage type="error">Não foi possível gerar o PDF. Tente novamente.</AlertMessage>}

      {doctorId == null ? <p className="empty-row" role="status">{doctors.length ? 'Escolha um médico para ver o extrato.' : 'Nenhum médico disponível para o extrato.'}</p>
        : query.isPending ? <p className="empty-row" role="status">Carregando extrato...</p>
        : !data ? <AlertMessage type="error">{query.error ? getErrorMessage(query.error) : 'Não foi possível carregar o extrato.'}</AlertMessage>
        : <>
          <dl className="billing-receivables-grid">
            {cards.map((card) => <div key={card.label} className="billing-receivables-card tone-card" data-tone={card.tone}>
              <dt>{card.label}</dt><dd><strong>{formatCurrency(card.value)}</strong><small>{card.hint}</small></dd>
            </div>)}
          </dl>
          <p className="billing-receivables-rule">{STATEMENT_NOTE}
            {data.resumo.pagasSemValor > 0 && ` ${data.resumo.pagasSemValor === 1 ? '1 cirurgia está marcada como paga sem valor registrado e fica' : `${data.resumo.pagasSemValor} cirurgias estão marcadas como pagas sem valor registrado e ficam`} fora de pago e de a receber.`}
          </p>

          <h4><ListChecks size={17} aria-hidden="true" />Cirurgias de {getPeriodLabel(period).toLocaleLowerCase('pt-BR')}</h4>
          {!data.cirurgias.length ? <p className="empty-row" role="status">Nenhuma cirurgia como cirurgião principal neste mês.</p>
            /* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */
            : <div className="billing-receivables-table" role="region" aria-label="Cirurgias do extrato" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Paciente</th><th scope="col">Data</th><th scope="col">Faturado</th><th scope="col">Pago</th><th scope="col">Glosado</th><th scope="col">A receber</th><th scope="col">Situação</th></tr></thead>
                <tbody>{data.cirurgias.map((item) => <tr key={item.pacienteId}>
                  <th scope="row">{formatPersonName(item.paciente)}<small>{item.convenio}</small>{item.procedimento && <small>{item.procedimento}</small>}</th>
                  <td data-label="Data">{toDisplayDate(item.data)}</td>
                  <td data-label="Faturado" className="billing-receivables-open">{formatCurrency(item.faturado)}</td>
                  <td data-label="Pago">{item.pago == null ? '-' : formatCurrency(item.pago)}</td>
                  <td data-label="Glosado">{formatCurrency(item.glosado)}</td>
                  <td data-label="A receber">{formatCurrency(item.aReceber)}</td>
                  <td data-label="Situação"><ToneBadge tone={!item.statusPago ? 'average' : item.pago == null ? 'warning' : 'good'} label={getStatementStatus(item)} /></td>
                </tr>)}</tbody>
              </table>
            </div>}

          {data.participacoesAuxiliar.length > 0 && <>
            <h4><Users size={17} aria-hidden="true" />Participações como auxiliar</h4>
            <p className="billing-receivables-rule">Ficam fora dos totais: o sistema não registra o honorário de cada auxiliar.</p>
            <ul className="statement-assists">{data.participacoesAuxiliar.map((item) => <li key={item.pacienteId}>
              <strong>{formatPersonName(item.paciente)}</strong>
              <span>{[toDisplayDate(item.data), item.convenio, item.procedimento].filter(Boolean).join(' · ')}</span>
              {item.cirurgiao && <span>Cirurgião: {formatPersonName(item.cirurgiao)}</span>}
            </li>)}</ul>
          </>}
        </>}
    </DataPanel>
  </section>;
}
