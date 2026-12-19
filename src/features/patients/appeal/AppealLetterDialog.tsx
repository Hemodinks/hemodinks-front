import { useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileDown, FileText, Send, X } from 'lucide-react';
import { getCartaRecursoGlosa, marcarEnvioRecursoGlosa, registrarCartaRecursoGlosa, type CartaRecursoGlosa } from '../../../services';
import { sessionEpoch } from '../../../services/sessionEpoch';
import { DateInput } from '../../../shared/components/DateInput';
import { Modal } from '../../../shared/components/Modal';
import { AlertMessage, Button, IconButton, TextField } from '../../../shared/components/ui';
import { resolveReportIdentity } from '../../../shared/export/reportIdentity';
import { queryKeys } from '../../../shared/queryKeys';
import { downloadBlob } from '../../../shared/utils/downloadFile';
import { formatCurrency, formatCurrencyInput, getErrorMessage, getTodayPickerValue, isValidDate, toDatePickerValue, toDisplayDate } from '../../../shared/utils/formatters';
import { getCurrencyInputValue } from '../patientUtils';
import { createAppealLetterPdf, getAppealLetterRows, MAX_JUSTIFICATIVA_RECURSO } from './appealLetterPdf';
import './appeal-letter.css';

type Props = {
  token: string;
  pacienteId: number;
  onClose: () => void;
  /** Data de envio gravada (dd/mm/aaaa): a ficha aberta acompanha. */
  onSent: (date: string) => void;
};

// #542: carta de recurso de glosa com os dados salvos da ficha. Texto e valor mudam só nesta carta; nada é guardado.
export function AppealLetterDialog({ token, pacienteId, onClose, onSent }: Props) {
  const titleId = useId();
  const letterQuery = useQuery({
    queryKey: queryKeys.cartaRecursoGlosa(token, pacienteId),
    queryFn: () => getCartaRecursoGlosa(token, pacienteId),
    gcTime: 0, // dado de saúde: não fica no cache depois de fechar
    refetchOnWindowFocus: false,
  });
  return createPortal(<Modal titleId={titleId} className="appeal-letter-modal" onClose={onClose}>
    <header className="appeal-letter-heading">
      <span className="appeal-letter-icon" aria-hidden="true"><FileText size={20} /></span>
      <div><h2 id={titleId}>Carta de recurso de glosa</h2>
        <p>Confira, gere o PDF e marque quando enviar ao convênio.</p></div>
      <IconButton label="Fechar carta de recurso" tone="muted" onClick={onClose}><X size={20} aria-hidden="true" /></IconButton>
    </header>
    {letterQuery.isPending && <p className="appeal-letter-body" role="status">Carregando dados da carta…</p>}
    {letterQuery.isError && !letterQuery.data && <div className="appeal-letter-body"><AlertMessage type="error">{getErrorMessage(letterQuery.error)}</AlertMessage></div>}
    {letterQuery.data && <AppealLetterForm token={token} pacienteId={pacienteId} letter={letterQuery.data} onSent={onSent}
      onReload={() => void letterQuery.refetch()} />}
  </Modal>, document.body);
}

type FormProps = { token: string; pacienteId: number; letter: CartaRecursoGlosa; onSent: Props['onSent']; onReload: () => void };

function AppealLetterForm({ token, pacienteId, letter, onSent, onReload }: FormProps) {
  const queryClient = useQueryClient();
  const fieldId = useId();
  const [value, setValue] = useState(letter.valorGlosa ? formatCurrency(letter.valorGlosa) : '');
  const [text, setText] = useState(letter.justificativa);
  const [sentDate, setSentDate] = useState(() => toDisplayDate(letter.dataEnvioRecursoGlosa ?? getTodayPickerValue()));
  const amount = getCurrencyInputValue(value);
  const canGenerate = amount > 0 && Boolean(text.trim());
  const missing = [
    !letter.convenio && 'convênio', !letter.guiaAutorizacao && !letter.guiaInternacaoOuSadt && 'guia',
    !letter.procedimentos.length && 'procedimento', !letter.motivoGlosa && 'motivo da glosa',
  ].filter((item): item is string => Boolean(item));

  const generate = useMutation({
    mutationFn: async () => {
      const epoch = sessionEpoch();
      const identity = await resolveReportIdentity({ clinicName: letter.clinica, title: 'Recurso de glosa', sessionToken: token });
      const pdf = (await createAppealLetterPdf(letter, amount, text, identity)).output('blob');
      if (epoch !== sessionEpoch()) return;
      // Sem registro na trilha não há download.
      await registrarCartaRecursoGlosa(token, pacienteId);
      if (epoch !== sessionEpoch()) return;
      downloadBlob(pdf, `recurso-de-glosa-${getTodayPickerValue()}.pdf`);
    },
  });
  const send = useMutation({
    mutationFn: () => marcarEnvioRecursoGlosa(token, pacienteId, toDatePickerValue(sentDate), letter.dataEnvioRecursoGlosa),
    onSuccess: (saved) => {
      queryClient.setQueryData<CartaRecursoGlosa>(queryKeys.cartaRecursoGlosa(token, pacienteId), (data) =>
        data && { ...data, dataEnvioRecursoGlosa: saved.dataEnvioRecursoGlosa });
      onSent(toDisplayDate(saved.dataEnvioRecursoGlosa));
      for (const queryKey of [queryKeys.dashboardSummary(token), queryKeys.dashboardNotifications(token), queryKeys.pacientesRoot(token)])
        void queryClient.invalidateQueries({ queryKey });
    },
    onError: onReload, // outra pessoa pode ter mudado a data: a próxima tentativa já parte da atual
  });
  const sentAt = letter.dataEnvioRecursoGlosa ? toDisplayDate(letter.dataEnvioRecursoGlosa) : '';

  return <div className="appeal-letter-body">
    <section className="appeal-letter-section" aria-label="Dados da carta" data-tour="appeal-letter-data">
      <dl className="appeal-letter-data">
        {getAppealLetterRows(letter).map(([label, content]) => <div key={label}><dt>{label}</dt><dd>{content}</dd></div>)}
      </dl>
      <p className="appeal-letter-note">A carta usa os dados salvos da ficha. Mudou algo agora? Salve o paciente antes de gerar.</p>
      {missing.length > 0 && <AlertMessage type="warning">Falta na ficha: {missing.join(', ')}. A carta sai sem essa informação.</AlertMessage>}
    </section>

    <section className="appeal-letter-section" aria-label="Valor e justificativa" data-tour="appeal-letter-text">
      <div className="appeal-letter-value">
        <TextField label="Valor glosado" value={value} inputMode="numeric" placeholder="R$ 0,00" maxLength={24} aria-describedby={`${fieldId}-value`}
          onValueChange={(next) => setValue(formatCurrencyInput(next))} />
        <small id={`${fieldId}-value`}>A mudança vale só para esta carta.</small>
      </div>
      {!letter.pagamentoRegistrado && <AlertMessage type="warning">Esta cirurgia ainda não tem pagamento registrado. Confira o valor glosado antes de gerar.</AlertMessage>}
      <label className="appeal-letter-text">Justificativa
        <textarea rows={7} maxLength={MAX_JUSTIFICATIVA_RECURSO} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <small className="appeal-letter-counter">{text.length}/{MAX_JUSTIFICATIVA_RECURSO}</small>
      {generate.isError && <AlertMessage type="error">{getErrorMessage(generate.error)}</AlertMessage>}
      {!canGenerate && <p className="appeal-letter-note">Informe o valor glosado e a justificativa para gerar.</p>}
      <Button variant="primary" className="appeal-letter-generate" disabled={generate.isPending || !canGenerate} onClick={() => generate.mutate()}>
        <FileDown size={17} aria-hidden="true" />{generate.isPending ? 'Gerando…' : 'Gerar PDF'}</Button>
      {generate.isSuccess && <p className="appeal-letter-done" role="status"><CheckCircle2 size={17} aria-hidden="true" />PDF gerado. Confira, assine e envie ao convênio.</p>}
    </section>

    <section className="appeal-letter-section appeal-letter-sent" data-tour="appeal-letter-sent" aria-labelledby={`${fieldId}-sent`}>
      <h3 id={`${fieldId}-sent`}>Já enviou ao convênio?</h3>
      <p className="appeal-letter-note" role="status">{sentAt ? `Recurso marcado como enviado em ${sentAt}.` : 'Marque a data: o aviso de prazo do painel some.'}</p>
      <div className="appeal-letter-sent-row">
        <DateInput id="appeal-letter-sent-date" label="Enviado em" value={sentDate} onChange={setSentDate} />
        <Button disabled={send.isPending || !isValidDate(sentDate) || sentDate === sentAt} onClick={() => send.mutate()}>
          <Send size={16} aria-hidden="true" />{send.isPending ? 'Salvando…' : sentAt ? 'Corrigir data' : 'Marcar como enviado'}</Button>
      </div>
      {send.isError && <AlertMessage type="error">{getErrorMessage(send.error)}</AlertMessage>}
    </section>
  </div>;
}
