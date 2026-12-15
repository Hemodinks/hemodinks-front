import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { getValorCombinadoConfiguracao, updateModeloValorCombinado, type ModeloCalculo } from '../../services';
import { AlertMessage, Button, DataPanel, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { formatCurrency, getErrorMessage } from '../../shared/utils/formatters';
import { CALCULATION_MODELS, getCalculationModel } from '../billing/agreedValue';
import { SettingsCardHeading } from './SettingsCardHeading';
import type { AuthSession } from '../../types';
import './agreed-value-settings.css';

// Exemplo fixo, igual nos dois modelos, para a diferença entre eles ficar visível.
const EXAMPLE = { main: 10000, other: 4000 };

function ModelExample({ model, percentage }: { model: ModeloCalculo; percentage: number }) {
  const applied = model === 'soma-integral' ? 100 : percentage;
  const other = EXAMPLE.other * applied / 100;
  return <span className="agreed-example">
    <span>Exemplo com 2 procedimentos</span>
    <span><span>1º: {formatCurrency(EXAMPLE.main)} × 100%</span><span>{formatCurrency(EXAMPLE.main)}</span></span>
    <span><span>2º: {formatCurrency(EXAMPLE.other)} × {applied}%</span><span>{formatCurrency(other)}</span></span>
    <span className="agreed-example-total"><span>Combinado</span><strong>{formatCurrency(EXAMPLE.main + other)}</strong></span>
  </span>;
}

// Opções → Convênios (#541, Administrador/SuperAdministrador): como a clínica calcula o valor combinado.
export function AgreedValueSettingsPanel({ session }: { session: AuthSession }) {
  const queryClient = useQueryClient();
  const [modelDraft, setModelDraft] = useState<ModeloCalculo | null>(null);
  const [success, setSuccess] = useState('');
  const queryKey = queryKeys.valorCombinadoConfiguracao(session.token);
  const configQuery = useQuery({ queryKey, queryFn: () => getValorCombinadoConfiguracao(session.token) });
  const refreshReports = () => void queryClient.invalidateQueries({ queryKey: queryKeys.pagoXCombinadoRoot(session.token) });
  const modelMutation = useMutation({
    mutationFn: (modelo: ModeloCalculo) => updateModeloValorCombinado(session.token, modelo),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKey, saved);
      setModelDraft(null);
      setSuccess(`Modelo da clínica salvo: ${getCalculationModel(saved.modelo).label}.`);
      refreshReports();
    },
  });
  const config = configQuery.data;
  const model = modelDraft ?? config?.modelo;
  const busy = modelMutation.isPending;
  const error = configQuery.error ?? modelMutation.error;

  return <DataPanel className="system-settings-panel" data-tour="options-convenios-model">
    <SettingsCardHeading icon={<Calculator size={19} />} eyebrow="Passo 1" title="Como calcular o valor combinado"
      description="Vale para todos os convênios, quando a cirurgia tem mais de um procedimento." />
    {configQuery.isPending && <p className="helper-text" role="status">Carregando configuração…</p>}
    {config && <>
      <form className="agreed-model-form" onSubmit={(event) => { event.preventDefault(); setSuccess(''); if (modelDraft) modelMutation.mutate(modelDraft); }}>
        <fieldset className="agreed-model-options" disabled={busy}>
          <legend className="sr-only">Modelo da clínica</legend>
          {CALCULATION_MODELS.map((option) => <label key={option.value} className={model === option.value ? 'is-selected' : undefined}>
            <span className="agreed-model-title"><input type="radio" name="agreed-model" value={option.value} checked={model === option.value}
              aria-label={option.label} aria-describedby={`agreed-model-${option.value}`}
              onChange={() => { setSuccess(''); setModelDraft(option.value === config.modelo ? null : option.value); }} />
              <strong>{option.label}</strong>{config.modelo === option.value && <small className="agreed-current">Em uso</small>}</span>
            <span id={`agreed-model-${option.value}`} className="agreed-model-description">{option.description}</span>
            <ModelExample model={option.value} percentage={config.percentualPadrao} />
          </label>)}
        </fieldset>
        {modelDraft && <div className="agreed-model-save">
          <p className="helper-text">Trocar o modelo recalcula as comparações de todas as cirurgias, inclusive as antigas. Nenhum valor do paciente é alterado.</p>
          <Button disabled={busy} onClick={() => setModelDraft(null)}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={busy}>Salvar modelo</Button>
        </div>}
      </form>
    </>}
    {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
    {error && <AlertMessage type="error">{getErrorMessage(error)}</AlertMessage>}
  </DataPanel>;
}
