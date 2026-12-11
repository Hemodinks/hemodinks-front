import type { Dispatch, SetStateAction } from 'react';
import type { PacienteFormData } from '../../../types';
import { DateInput } from '../../../shared/components/DateInput';
import { CheckboxField, TextField } from '../../../shared/components/ui';
import { formatPhoneInput, isValidDate, MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '../../../shared/utils/formatters';

// Máscara "+55 (DDD) 99999-9999" tem até 19 caracteres.
const MAX_PHONE_MASK_LENGTH = 19;
import { getSurgeryStatusLabel, type StatusCirurgia } from '../../../shared/surgeryStatus';
import { getPatientChronologyError } from '../patientUtils';
import { getConsolidationYearError, isConsolidationClearForbiddenMessage } from '../../../shared/utils/consolidationDate';

type Props = {
  formData: PacienteFormData;
  setFormData: Dispatch<SetStateAction<PacienteFormData>>;
};

// Apagar a data pendente não bloqueia o envio no campo: a validação do salvar mostra o toast explicativo.
function getInlineConsolidationError(formData: PacienteFormData) {
  const error = getConsolidationYearError(formData.dataAtendimento, formData.dataAtendimentoOriginal);
  return isConsolidationClearForbiddenMessage(error) ? '' : error;
}

export function PatientIdentificationSection({ formData, setFormData }: Props) {
  // Só uma data válida é enviada à API; o indicador segue a mesma regra.
  const status: StatusCirurgia = formData.dataAtendimento && isValidDate(formData.dataAtendimento) ? 'Consolidada' : 'NaoConsolidada';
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
        onChange={(value) => setFormData((current) => ({ ...current, dataAtendimento: value }))}
      />
      <p className="surgery-status-indicator" role="status" aria-live="polite">
        <span>Status da cirurgia</span>
        <span className={`status-pill ${status === 'Consolidada' ? 'ok' : 'warning'}`}>{getSurgeryStatusLabel(status)}</span>
      </p>
      {/* Situação do cadastro (antes ficava em Financeiro). */}
      <CheckboxField className="patient-active-field" label="Paciente ativo" checked={formData.ativo} onCheckedChange={(checked) => setFormData((current) => ({ ...current, ativo: checked }))} />
    </>
  );
}
