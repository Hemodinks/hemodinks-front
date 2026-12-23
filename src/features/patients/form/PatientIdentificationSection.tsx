import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import { CircleSlash, Undo2 } from 'lucide-react';
import type { PacienteFormData } from '../../../types';
import { DateInput } from '../../../shared/components/DateInput';
import { CheckboxField, TextField } from '../../../shared/components/ui';
import { formatPhoneInput, isValidDate, MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '../../../shared/utils/formatters';

// Máscara "+55 (DDD) 99999-9999" tem até 19 caracteres.
const MAX_PHONE_MASK_LENGTH = 19;
import { getMotivoDeclinioLabel, getSurgeryStatusLabel, getSurgeryStatusPillClass, type StatusCirurgia } from '../../../shared/surgeryStatus';
import { toDisplayDate } from '../../../shared/utils/dateFormatters';
import { getPatientChronologyError } from '../patientUtils';
import { getConsolidationYearError, isConsolidationClearForbiddenMessage } from '../../../shared/utils/consolidationDate';

type Props = {
  formData: PacienteFormData;
  setFormData: Dispatch<SetStateAction<PacienteFormData>>;
  // Só chegam com paciente salvo e permissão de edição.
  onDeclineSurgery?: () => void;
  onUndoSurgeryDecline?: () => void;
  busy?: boolean;
};

// Apagar a data pendente não bloqueia o envio no campo: a validação do salvar mostra o toast explicativo.
function getInlineConsolidationError(formData: PacienteFormData) {
  const error = getConsolidationYearError(formData.dataAtendimento, formData.dataAtendimentoOriginal);
  return isConsolidationClearForbiddenMessage(error) ? '' : error;
}

export function PatientIdentificationSection({ formData, setFormData, onDeclineSurgery, onUndoSurgeryDecline, busy = false }: Props) {
  // Só uma data válida é enviada à API; o indicador segue a mesma regra (consolidação vence o declínio).
  const consolidada = Boolean(formData.dataAtendimento && isValidDate(formData.dataAtendimento));
  const declinada = !consolidada && Boolean(formData.dataDeclinio);
  const status: StatusCirurgia = consolidada ? 'Consolidada' : declinada ? 'Declinada' : 'NaoConsolidada';
  // Declinar troca "Paciente desistiu" por "Desfazer" (e vice-versa): o botão que abriu o diálogo deixa de existir e
  // o foco cairia no vazio. Se isso acontecer, leva o foco para a ação nova da faixa; se o foco estiver em outro
  // lugar (ou for a carga da ficha), não mexe.
  const statusRef = useRef<HTMLDivElement>(null);
  const previousDeclinada = useRef(declinada);
  useEffect(() => {
    if (previousDeclinada.current === declinada) return;
    previousDeclinada.current = declinada;
    // Espera o diálogo fechar e devolver (ou não) o foco.
    const timer = window.setTimeout(() => {
      const active = document.activeElement;
      if (active && active !== document.body) return;
      statusRef.current?.querySelector<HTMLButtonElement>('.surgery-decline-action:not(:disabled)')?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [declinada]);
  return (
    <>
      <TextField
        className="patient-form-full-width"
        label="Paciente"
        type="text"
        value={formData.nomePaciente}
        onValueChange={(value) => setFormData((current) => ({ ...current, nomePaciente: value.slice(0, MAX_NAME_LENGTH) }))}
        maxLength={MAX_NAME_LENGTH}
        required
      />
      <p className="patient-form-subheading patient-form-full-width">Contato</p>
      <TextField
        label="Telefone (WhatsApp)"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="+55 (DDD) 99999-9999"
        value={formData.telefone}
        onValueChange={(value) => setFormData((current) => ({ ...current, telefone: formatPhoneInput(value) }))}
        maxLength={MAX_PHONE_MASK_LENGTH}
      />
      <TextField
        label="E-mail"
        type="email"
        inputMode="email"
        autoComplete="off"
        placeholder="nome@exemplo.com"
        value={formData.emailContato}
        onValueChange={(value) => setFormData((current) => ({ ...current, emailContato: value.slice(0, MAX_EMAIL_LENGTH) }))}
        maxLength={MAX_EMAIL_LENGTH}
      />
      <p className="patient-form-subheading patient-form-full-width">Cirurgia</p>
      <DateInput
        id="patient-procedure-date"
        label="Data da Solicitação"
        value={formData.data || ''}
        onChange={(value) => setFormData((current) => ({ ...current, data: value }))}
      />
      <DateInput
        id="patient-appointment-date"
        label="Cirurgias Consolidadas"
        max=""
        min={formData.data && isValidDate(formData.data) ? formData.data : undefined}
        error={getPatientChronologyError(formData) || getInlineConsolidationError(formData)}
        value={formData.dataAtendimento || ''}
        disabled={declinada}
        onChange={(value) => setFormData((current) => ({ ...current, dataAtendimento: value }))}
      />
      {/* Faixa de largura inteira: status à esquerda, ação à direita (no celular a ação desce). */}
      <div ref={statusRef} className="surgery-status-indicator patient-form-full-width">
        <p className="surgery-status-current" role="status" aria-live="polite">
          <span className="surgery-status-label">Status da cirurgia</span>
          <span className={`status-pill ${getSurgeryStatusPillClass(status)}`}>{getSurgeryStatusLabel(status)}</span>
          {declinada && (
            <span className="surgery-decline-detail">
              em {toDisplayDate(formData.dataDeclinio)} · {getMotivoDeclinioLabel(formData.motivoDeclinio)}
              {formData.descricaoMotivoDeclinio ? `: ${formData.descricaoMotivoDeclinio}` : ''}
            </span>
          )}
        </p>
        {status === 'NaoConsolidada' && onDeclineSurgery && (
          <button type="button" className="ghost-button surgery-decline-action" onClick={onDeclineSurgery} disabled={busy}>
            <CircleSlash size={16} aria-hidden="true" />Paciente desistiu
          </button>
        )}
        {declinada && onUndoSurgeryDecline && (
          <button type="button" className="ghost-button surgery-decline-action" onClick={onUndoSurgeryDecline} disabled={busy}>
            <Undo2 size={16} aria-hidden="true" />Desfazer
          </button>
        )}
        {declinada && <p className="surgery-decline-hint">Para consolidar, desfaça o declínio.</p>}
      </div>
      {/* Situação do cadastro (antes ficava em Financeiro). */}
      <CheckboxField className="patient-active-field" label="Paciente ativo" checked={formData.ativo} onCheckedChange={(checked) => setFormData((current) => ({ ...current, ativo: checked }))} />
    </>
  );
}
