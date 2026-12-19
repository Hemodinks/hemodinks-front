import type { Dispatch, SetStateAction } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileText, Info, ShieldAlert, Wallet } from 'lucide-react';
import type { PacienteFormData } from '../../../types';
import { getMotivosGlosa } from '../../../services';
import { queryKeys } from '../../../shared/queryKeys';
import { DateInput } from '../../../shared/components/DateInput';
import { AlertMessage, Button, CheckboxField, ComboboxField, TextField } from '../../../shared/components/ui';
import { formatCurrency, formatCurrencyInput, MAX_NAME_LENGTH } from '../../../shared/utils/formatters';
import { getCurrencyInputValue } from '../patientUtils';
import '../styles/patient-finance.css';
import '../appeal/appeal-letter.css';
import { LOOKUP_CACHE_TIME_MS } from '../patientDomainHelpers';

type Props = {
  formData: PacienteFormData;
  setFormData: Dispatch<SetStateAction<PacienteFormData>>;
  estimatedValue: number;
  sessionToken?: string;
  /** #542: abre a carta de recurso (só paciente já salvo e com permissão de editar). */
  onOpenAppealLetter?: () => void;
};

// #517: mesmo limite da API (GlosaMotivo.DescricaoMaxLength).
const MAX_MOTIVO_GLOSA = 120;
const normalize = (value: string) => value.trim().toLocaleLowerCase('pt-BR');

// O prazo do recurso pode estar no futuro; o DateInput limita a hoje por padrão.
const MAX_PRAZO_RECURSO = '2100-12-31';

// Valores da cirurgia numa linha e o pagamento agrupado (status, valor pago e data), que são preenchidos juntos.
// #515: o recurso de glosa (data da glosa, prazo e envio) fica em grupo próprio; prazo em branco é calculado pela API
// com os dias do convênio, e trocar a data da glosa limpa o prazo para ele ser recalculado.
// #517: motivo da glosa vem da lista da clínica; um texto novo é cadastrado pela API ao salvar e entra na lista.
export function PatientFinancialSection({ formData, setFormData, estimatedValue, sessionToken = '', onOpenAppealLetter }: Props) {
  const motivosQuery = useQuery({
    queryKey: queryKeys.motivosGlosa(sessionToken),
    queryFn: () => getMotivosGlosa(sessionToken),
    enabled: Boolean(sessionToken),
    staleTime: LOOKUP_CACHE_TIME_MS,
  });
  const motivos = Array.isArray(motivosQuery.data) ? motivosQuery.data : [];
  const glosaTone = getCurrencyInputValue(formData.repasseGlosa) > 0 ? 'bad' : 'neutral';
  return (
    <>
      <div className="patient-form-row patient-finance-summary">
        <TextField label="Autorização" type="text" value={formData.autorizacao} onValueChange={(value) => setFormData((current) => ({ ...current, autorizacao: value.slice(0, MAX_NAME_LENGTH) }))} maxLength={MAX_NAME_LENGTH} />
        <TextField label="Valor estimado" type="text" value={formatCurrency(estimatedValue)} onValueChange={() => undefined} disabled aria-readonly="true" />
        <div className="patient-finance-glosa" data-tone={glosaTone}>
          <TextField label="Glosa" type="text" value={formData.repasseGlosa} onValueChange={() => undefined} disabled aria-readonly="true" />
        </div>
      </div>
      <fieldset className="patient-payment-group">
        <legend><Wallet size={16} aria-hidden="true" />Pagamento</legend>
        <div className="patient-form-row patient-payment-row">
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
      <fieldset className="patient-payment-group" data-tour="patient-glosa">
        <legend><ShieldAlert size={16} aria-hidden="true" />Recurso de glosa</legend>
        <div className="patient-form-row">
          <DateInput id="patient-glosa-date" label="Data da glosa" value={formData.dataGlosa}
            onChange={(dataGlosa) => setFormData((current) => ({ ...current, dataGlosa, prazoRecursoGlosa: dataGlosa === current.dataGlosa ? current.prazoRecursoGlosa : '' }))} />
          <DateInput id="patient-glosa-deadline" label="Prazo do recurso" value={formData.prazoRecursoGlosa} max={MAX_PRAZO_RECURSO}
            onChange={(prazoRecursoGlosa) => setFormData((current) => ({ ...current, prazoRecursoGlosa }))} />
          <DateInput id="patient-glosa-appeal-date" label="Recurso enviado em" value={formData.dataEnvioRecursoGlosa}
            onChange={(dataEnvioRecursoGlosa) => setFormData((current) => ({ ...current, dataEnvioRecursoGlosa }))} />
        </div>
        <div className="patient-form-row">
          <div className="patient-form-slot">
            <ComboboxField
              label="Motivo da glosa"
              value={formData.motivoGlosa}
              options={motivos.map(motivo => motivo.descricao)}
              onValueChange={(value) => {
                const motivoGlosa = value.slice(0, MAX_MOTIVO_GLOSA);
                const selecionado = motivos.find(motivo => normalize(motivo.descricao) === normalize(motivoGlosa));
                setFormData((current) => ({ ...current, motivoGlosaId: selecionado?.id ?? null, motivoGlosa }));
              }}
              maxLength={MAX_MOTIVO_GLOSA}
              placeholder={motivos.length ? 'Selecione ou digite' : 'Digite o motivo da glosa'}
              noOptionsLabel="Novo motivo: será cadastrado ao salvar."
            />
            {motivosQuery.error && <AlertMessage type="error">Não foi possível carregar os motivos de glosa.</AlertMessage>}
          </div>
        </div>
        {onOpenAppealLetter && <div className="patient-appeal-action">
          <Button onClick={onOpenAppealLetter} data-tour="patient-appeal-letter"><FileText size={17} aria-hidden="true" />Carta de recurso</Button>
          <span>Gera o PDF do recurso com os dados salvos desta ficha.</span>
        </div>}
        <p className="patient-finance-note"><Info size={15} aria-hidden="true" />
          <span>Prazo em branco é calculado pela data da glosa e pelos dias do convênio. Com o envio informado, o aviso do painel some.
            Campos em branco não impedem salvar: com glosa, entram como pendência no checklist do faturamento.</span></p>
      </fieldset>
    </>
  );
}
