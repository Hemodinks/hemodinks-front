import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useState } from 'react';
import { getPendenciasCirurgiaConfiguracao, updatePendenciasCirurgiaConfiguracao } from '../../services';
import { AlertMessage, Button, DataPanel, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from './SettingsCardHeading';
import type { AuthSession, PendenciasCirurgiaConfiguracao } from '../../types';

const MIN_DIAS = 1;
const MAX_DIAS = 30;

// Opções → Configurações → Clínica (#519, Administrador/SuperAdministrador): o que conta como pendência antes da
// cirurgia no painel. A guia de autorização é sempre exigida; OPME e documento anexado são opcionais e, quando ligados,
// a API também recusa salvar o paciente sem eles.
export function SurgeryReadinessSettingsPanel({ session }: { session: AuthSession }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<{ dias: string; exigirOpme: boolean; exigirDocumento: boolean } | null>(null);
  const [success, setSuccess] = useState('');
  const configQuery = useQuery({
    queryKey: queryKeys.pendenciasCirurgiaConfiguracao(session.token),
    queryFn: () => getPendenciasCirurgiaConfiguracao(session.token),
  });
  const mutation = useMutation({
    mutationFn: (configuracao: PendenciasCirurgiaConfiguracao) => updatePendenciasCirurgiaConfiguracao(session.token, configuracao),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.pendenciasCirurgiaConfiguracao(session.token), data);
      setDraft(null);
      setSuccess('Regras de pendências antes da cirurgia salvas para a clínica.');
    },
  });

  const saved = configQuery.data;
  const current = draft ?? (saved ? { dias: String(saved.dias), exigirOpme: saved.exigirOpme, exigirDocumento: saved.exigirDocumento } : null);
  const dias = Number(current?.dias);
  const diasInvalido = !current || !Number.isInteger(dias) || dias < MIN_DIAS || dias > MAX_DIAS;
  const busy = configQuery.isPending || mutation.isPending;
  const change = (patch: Partial<NonNullable<typeof current>>) => {
    if (!current) return;
    setSuccess('');
    setDraft({ ...current, ...patch });
  };

  return (
    <DataPanel className="system-settings-panel" data-tour="options-surgery-rules">
      <SettingsCardHeading icon={<ClipboardCheck size={19} />} eyebrow="Painel" title="Pendências antes da cirurgia"
        description="Cirurgias da agenda vinculadas a paciente. A guia de autorização é sempre exigida." />
      {current && <form className="surgery-readiness-form" onSubmit={(event) => {
        event.preventDefault();
        if (!diasInvalido) mutation.mutate({ dias, exigirOpme: current.exigirOpme, exigirDocumento: current.exigirDocumento });
      }}>
        <label className="surgery-readiness-days" htmlFor="surgery-readiness-days">
          <span>Avisar com quantos dias de antecedência</span>
          <input id="surgery-readiness-days" type="number" inputMode="numeric" min={MIN_DIAS} max={MAX_DIAS} value={current.dias}
            aria-invalid={diasInvalido || undefined} aria-describedby="surgery-readiness-days-help" disabled={busy}
            onChange={(event) => change({ dias: event.target.value })} />
        </label>
        <p id="surgery-readiness-days-help" className="helper-text">De {MIN_DIAS} a {MAX_DIAS} dias.</p>
        <label className="audit-settings-toggle">
          <input type="checkbox" role="switch" checked={current.exigirOpme} disabled={busy}
            onChange={(event) => change({ exigirOpme: event.target.checked })} />
          <span>Exigir fornecedor de OPME</span>
        </label>
        <label className="audit-settings-toggle">
          <input type="checkbox" role="switch" checked={current.exigirDocumento} disabled={busy}
            onChange={(event) => change({ exigirDocumento: event.target.checked })} />
          <span>Exigir ao menos um documento anexado</span>
        </label>
        <p className="helper-text">Com a exigência ligada, o paciente só é salvo, no cadastro ou na edição, com esse dado preenchido. A importação por planilha não é bloqueada: o que faltar aparece no painel.</p>
        <div>
          <Button type="submit" variant="primary" disabled={busy || diasInvalido || !draft}>Salvar regras</Button>
        </div>
      </form>}
      {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
      {configQuery.isError && <AlertMessage type="error">{getErrorMessage(configQuery.error)}</AlertMessage>}
      {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
    </DataPanel>
  );
}
