import { useState, type ReactNode } from 'react';
import { Mail } from 'lucide-react';
import { buildSupportMailto, type SupportContext } from '../support';
import './styles/support-report-link.css';

// Link "Informar ao suporte" em alertas de falha: o email já leva o que a mensagem pede (evento, horário etc.).
// O mailto é refeito ao focar ou clicar, para a data e a hora serem as da tentativa de contato.
export function SupportReportLink({ getContext, children = 'Informar ao suporte' }: { getContext: () => SupportContext; children?: ReactNode }) {
  const [mailto, setMailto] = useState(() => buildSupportMailto(getContext()));
  const refresh = () => setMailto(buildSupportMailto(getContext()));
  return (
    <a className="support-report-link" href={mailto} onPointerDown={refresh} onFocus={refresh}>
      <Mail size={15} aria-hidden="true" />{children}
    </a>
  );
}
