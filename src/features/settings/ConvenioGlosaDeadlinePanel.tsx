import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Handshake } from 'lucide-react';
import { useState } from 'react';
import { getConvenios, updateConvenioPrazoRecursoGlosa } from '../../services';
import { AlertMessage, Button, DataPanel, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import { SettingsCardHeading } from './SettingsCardHeading';
import type { AuthSession, Convenio } from '../../types';

const MAX_DIAS = 365;

// Opções → Convênios (#515, Administrador/SuperAdministrador): dias que cada convênio dá para recorrer de uma glosa.
// O prazo do recurso no cadastro do paciente é a data da glosa mais esses dias, e pode ser editado lá.
export function ConvenioGlosaDeadlinePanel({ session }: { session: AuthSession }) {
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [success, setSuccess] = useState('');
  const conveniosQuery = useQuery({
    queryKey: queryKeys.convenios(session.token),
    queryFn: () => getConvenios(session.token),
  });
  const mutation = useMutation({
    mutationFn: ({ id, dias }: { id: number; dias: number | null }) => updateConvenioPrazoRecursoGlosa(session.token, id, dias),
    onSuccess: (saved) => {
      queryClient.setQueryData<Convenio[]>(queryKeys.convenios(session.token), (current) =>
        current?.map((item) => (item.idConvenio === saved.idConvenio ? { ...item, prazoRecursoGlosaDias: saved.prazoRecursoGlosaDias } : item)));
      setDrafts(({ [saved.idConvenio]: _saved, ...rest }) => rest);
      setSuccess(saved.prazoRecursoGlosaDias
        ? `Prazo de ${saved.prazoRecursoGlosaDias} dias salvo para ${saved.descricaoConvenio}.`
        : `Prazo removido de ${saved.descricaoConvenio}.`);
    },
  });
  const convenios = [...(conveniosQuery.data ?? [])].sort((a, b) => a.descricaoConvenio.localeCompare(b.descricaoConvenio, 'pt-BR'));

  const valueOf = (item: Convenio) => drafts[item.idConvenio] ?? (item.prazoRecursoGlosaDias?.toString() ?? '');
  const save = (item: Convenio) => {
    const text = valueOf(item).trim();
    setSuccess('');
    mutation.mutate({ id: item.idConvenio, dias: text ? Number(text) : null });
  };
  const invalid = (text: string) => text.trim() !== '' && !(Number.isInteger(Number(text)) && Number(text) >= 1 && Number(text) <= MAX_DIAS);

  return (
    <DataPanel className="system-settings-panel">
      <SettingsCardHeading icon={<Handshake size={19} />} eyebrow="Convênios" title="Prazo de recurso de glosa"
        description={`Dias que cada convênio dá para recorrer de uma glosa (1 a ${MAX_DIAS}). Em branco, o prazo é informado no cadastro do paciente.`} />
      {conveniosQuery.isPending && <p className="helper-text" role="status">Carregando convênios…</p>}
      {conveniosQuery.isError && <AlertMessage type="error">{getErrorMessage(conveniosQuery.error)}</AlertMessage>}
      {conveniosQuery.isSuccess && !convenios.length && <p className="helper-text">Nenhum convênio cadastrado na clínica.</p>}
      {convenios.length > 0 && <ul className="convenio-glosa-list">
        {convenios.map((item) => {
          const value = valueOf(item);
          const inputId = `convenio-glosa-${item.idConvenio}`;
          const unchanged = value.trim() === (item.prazoRecursoGlosaDias?.toString() ?? '');
          return <li key={item.idConvenio}>
            <label htmlFor={inputId}>{item.descricaoConvenio}</label>
            <input id={inputId} type="number" inputMode="numeric" min={1} max={MAX_DIAS} placeholder="Dias" value={value}
              aria-invalid={invalid(value) || undefined}
              onChange={(event) => setDrafts((current) => ({ ...current, [item.idConvenio]: event.target.value }))} />
            <Button disabled={mutation.isPending || unchanged || invalid(value)}
              onClick={() => save(item)} aria-label={`Salvar prazo de ${item.descricaoConvenio}`}>Salvar</Button>
          </li>;
        })}
      </ul>}
      {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
      {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
    </DataPanel>
  );
}
