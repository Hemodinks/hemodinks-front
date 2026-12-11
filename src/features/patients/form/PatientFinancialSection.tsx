import type { Dispatch, SetStateAction } from 'react';
import type { PacienteFormData } from '../../../types';
import { DateInput } from '../../../shared/components/DateInput';
import { CheckboxField, TextField } from '../../../shared/components/ui';
import { formatCurrency, formatCurrencyInput, MAX_NAME_LENGTH } from '../../../shared/utils/formatters';

type Props = {
  formData: PacienteFormData;
  setFormData: Dispatch<SetStateAction<PacienteFormData>>;
  estimatedValue: number;
};

// O prazo do recurso pode estar no futuro; o DateInput limita a hoje por padrão.
const MAX_PRAZO_RECURSO = '2100-12-31';

// Valores da cirurgia numa linha e o pagamento agrupado (status, valor pago e data), que são preenchidos juntos.
// #515: o recurso de glosa (data da glosa, prazo e envio) fica em grupo próprio; prazo em branco é calculado pela API
// com os dias do convênio, e trocar a data da glosa limpa o prazo para ele ser recalculado.
export function PatientFinancialSection({ formData, setFormData, estimatedValue }: Props) {
  return (
    <>
      <div className="patient-form-row">
        <TextField label="Autorização" type="text" value={formData.autorizacao} onValueChange={(value) => setFormData((current) => ({ ...current, autorizacao: value.slice(0, MAX_NAME_LENGTH) }))} maxLength={MAX_NAME_LENGTH} />
        <TextField label="Valor estimado" type="text" value={formatCurrency(estimatedValue)} onValueChange={() => undefined} disabled aria-readonly="true" />
        <TextField label="Glosa" type="text" value={formData.repasseGlosa} onValueChange={() => undefined} disabled aria-readonly="true" />
      </div>
      <fieldset className="patient-payment-group">
        <legend>Pagamento</legend>
        <div className="patient-form-row">
          <CheckboxField
            label="Status Pago"
            checked={formData.statusPago}
            onCheckedChange={(checked) => setFormData((current) => ({ ...current, statusPago: checked, dataPagamento: checked ? current.dataPagamento : '' }))}
          />
          <TextField
            label="Valor recebido/pago"
            type="text"
            value={formData.pagamento}
            onValueChange={(value) => setFormData((current) => ({ ...current, pagamento: formatCurrencyInput(value) }))}
            inputMode="decimal"
            onFocus={(event) => event.currentTarget.select()}
            maxLength={24}
            placeholder="R$ 0,00"
          />
          <DateInput id="patient-payment-date" label="Data do Pagamento" value={formData.dataPagamento} onChange={(dataPagamento) => setFormData((current) => ({ ...current, dataPagamento }))} disabled={!formData.statusPago} />
        </div>
      </fieldset>
      <fieldset className="patient-payment-group">
        <legend>Recurso de glosa</legend>
        <div className="patient-form-row">
          <DateInput id="patient-glosa-date" label="Data da glosa" value={formData.dataGlosa}
            onChange={(dataGlosa) => setFormData((current) => ({ ...current, dataGlosa, prazoRecursoGlosa: dataGlosa === current.dataGlosa ? current.prazoRecursoGlosa : '' }))} />
          <DateInput id="patient-glosa-deadline" label="Prazo do recurso" value={formData.prazoRecursoGlosa} max={MAX_PRAZO_RECURSO}
            onChange={(prazoRecursoGlosa) => setFormData((current) => ({ ...current, prazoRecursoGlosa }))} />
          <DateInput id="patient-glosa-appeal-date" label="Recurso enviado em" value={formData.dataEnvioRecursoGlosa}
            onChange={(dataEnvioRecursoGlosa) => setFormData((current) => ({ ...current, dataEnvioRecursoGlosa }))} />
        </div>
        <p className="helper-text">Prazo em branco é calculado pela data da glosa e pelos dias do convênio. Com o envio informado, o aviso do painel some.</p>
      </fieldset>
    </>
  );
}
