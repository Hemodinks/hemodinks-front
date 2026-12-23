import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { getMensagensWhatsapp, updateMensagensWhatsapp, type MensagensWhatsapp } from '../../services';
import { AlertMessage, Button, DataPanel, ToastMessage } from '../../shared/components/ui';
import { queryKeys } from '../../shared/queryKeys';
import { getErrorMessage } from '../../shared/utils/formatters';
import { WHATSAPP_MODELOS } from '../patients/whatsapp/whatsappMessage';
import { SettingsCardHeading } from './SettingsCardHeading';
import type { AuthSession } from '../../types';

const MAX_LENGTH = 1000;
const UNKNOWN_VARIABLE = /\{(?!(?:primeiroNome|data|hora|hospital)\})[^{}]*\}/;

// Opções → Configurações → Clínica (#417, Administrador/SuperAdministrador): textos prontos do WhatsApp.
// Só variáveis seguras; campo vazio volta ao texto padrão. Os três modelos são sempre enviados juntos.
export function WhatsappMessagesSettingsPanel({ session }: { session: AuthSession }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<MensagensWhatsapp | null>(null);
  const [success, setSuccess] = useState('');
  const query = useQuery({ queryKey: queryKeys.mensagensWhatsapp(session.token), queryFn: () => getMensagensWhatsapp(session.token) });
  const mutation = useMutation({
    mutationFn: (mensagens: MensagensWhatsapp) => updateMensagensWhatsapp(session.token, mensagens),
    onSuccess: (data) => {
      queryClient.setQueryData(queryKeys.mensagensWhatsapp(session.token), data);
      setDraft(null);
      setSuccess('Mensagens do WhatsApp salvas para a clínica.');
    },
  });
  const current = draft ?? query.data ?? null;
  const busy = query.isPending || mutation.isPending;
  const invalid = current ? WHATSAPP_MODELOS.find(item => UNKNOWN_VARIABLE.test(current[item.value])) : undefined;

  return (
    <DataPanel className="system-settings-panel" data-tour="options-whatsapp">
      <SettingsCardHeading icon={<MessageCircle size={19} />} eyebrow="Pacientes" title="Mensagens do WhatsApp"
        description="Textos prontos que abrem no WhatsApp de quem envia. Use só {primeiroNome}, {data}, {hora} e {hospital}; nada de diagnóstico ou procedimento." />
      {current && <form className="whatsapp-settings-form" onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) mutation.mutate(current);
      }}>
        {WHATSAPP_MODELOS.map(item => <label key={item.value} className="whatsapp-settings-field">
          <span>{item.label}</span>
          <textarea rows={3} maxLength={MAX_LENGTH} value={current[item.value]} disabled={busy}
            aria-invalid={invalid?.value === item.value || undefined}
            onChange={(event) => { setSuccess(''); setDraft({ ...current, [item.value]: event.target.value }); }} />
        </label>)}
        {invalid && <AlertMessage type="error">{`${invalid.label}: use apenas {primeiroNome}, {data}, {hora} e {hospital}.`}</AlertMessage>}
        <p className="helper-text">Campo vazio volta ao texto padrão. Até {MAX_LENGTH} caracteres.</p>
        <div><Button type="submit" variant="primary" disabled={busy || !draft || Boolean(invalid)}>Salvar mensagens</Button></div>
      </form>}
      {success && <ToastMessage type="success" icon={<CheckCircle2 size={17} />}>{success}</ToastMessage>}
      {query.isError && <AlertMessage type="error">{getErrorMessage(query.error)}</AlertMessage>}
      {mutation.isError && <AlertMessage type="error">{getErrorMessage(mutation.error)}</AlertMessage>}
    </DataPanel>
  );
}
