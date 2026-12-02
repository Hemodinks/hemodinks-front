import { useState, type CSSProperties, type ReactNode } from 'react';
import { Check, Clock3, Copy, Mail, PlayCircle } from 'lucide-react';
import { PopoverMenu } from './PopoverMenu';
import { copyText } from './CopyValue';
import { buildSupportMailto, SUPPORT_EMAIL, SUPPORT_HOURS, type SupportContext } from '../support';
import './styles/support-menu.css';

type SupportMenuProps = {
  /** Visível no acionador; o nome acessível é sempre "Falar com o suporte". */
  trigger: ReactNode;
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
  title?: string;
  align?: 'start' | 'end';
  /** Lido no clique em "Escrever email", para levar a tela e a hora do momento. */
  getContext: () => SupportContext;
  onOpenTutorials?: () => void;
};

// Painel de suporte: escrever email já com o contexto, copiar o endereço (quem usa webmail não tem programa de
// email para o mailto:) e, logado, ir aos tutoriais.
export function SupportMenu({ trigger, triggerClassName, triggerStyle, title, align = 'start', getContext, onOpenTutorials }: SupportMenuProps) {
  const [copied, setCopied] = useState(false);
  const [mailto, setMailto] = useState(() => buildSupportMailto(getContext()));

  const copy = async () => {
    try {
      await copyText(SUPPORT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <PopoverMenu label="Falar com o suporte" title={title} trigger={trigger} triggerClassName={triggerClassName} triggerStyle={triggerStyle}
      panelLabel="Suporte" panelClassName="support-menu-panel" align={align}>
      <div className="support-menu-header">
        <strong>Suporte HemoDinks</strong>
        <span>{SUPPORT_EMAIL}</span>
        <span className="support-menu-hours"><Clock3 size={14} aria-hidden="true" />{SUPPORT_HOURS}</span>
      </div>
      <a className="popover-menu-item" href={mailto}
        onPointerDown={() => setMailto(buildSupportMailto(getContext()))}
        onFocus={() => setMailto(buildSupportMailto(getContext()))}>
        <Mail size={17} aria-hidden="true" />Escrever email
      </a>
      <button type="button" className="popover-menu-item" data-keep-open onClick={() => void copy()}>
        {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        {copied ? 'Endereço copiado' : 'Copiar endereço de email'}
      </button>
      {onOpenTutorials && (
        <button type="button" className="popover-menu-item" onClick={onOpenTutorials}>
          <PlayCircle size={17} aria-hidden="true" />Ver tutoriais
        </button>
      )}
      <span className="sr-only" role="status">{copied ? 'Endereço de email do suporte copiado.' : ''}</span>
      <p className="support-menu-hint">O email já leva a tela, a data e a versão do sistema, sem dados de pacientes.</p>
    </PopoverMenu>
  );
}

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
