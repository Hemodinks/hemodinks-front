import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Clock3, Copy, LifeBuoy, Mail, MessageSquareText, ShieldCheck } from 'lucide-react';
import { copyText } from './CopyValue';
import { buildSupportMailto, SUPPORT_EMAIL, SUPPORT_HOURS, type SupportContext } from '../support';
import './styles/support-menu.css';

type SupportPanelProps = { getContext: () => SupportContext; onOpenTutorials?: () => void; onOpenMessageForm?: () => void };

// Conteúdo do painel "Falar com o suporte", carregado só quando o painel abre (fica fora do CSS/JS inicial).
// Cores pelo "Visual do sistema": tons suaves por ação; em "Cores neutras" a cor fica só no ícone.
export default function SupportPanel({ getContext, onOpenTutorials, onOpenMessageForm }: SupportPanelProps) {
  const [copied, setCopied] = useState(false);
  const [mailto, setMailto] = useState(() => buildSupportMailto(getContext()));
  const rootRef = useRef<HTMLDivElement>(null);
  const refresh = () => setMailto(buildSupportMailto(getContext()));

  // O painel abriu antes de o conteúdo carregar: leva o foco ao primeiro item, como nos demais menus.
  useEffect(() => {
    const root = rootRef.current;
    if (root && !root.parentElement?.contains(document.activeElement)) {
      root.querySelector<HTMLElement>('a[href], button')?.focus({ preventScroll: true });
    }
  }, []);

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
    <div className="support-panel" ref={rootRef}>
      <div className="support-panel-header">
        <span className="support-panel-badge" aria-hidden="true"><LifeBuoy size={20} /></span>
        <div>
          <strong>Suporte HemoDinks</strong>
          <span>{SUPPORT_EMAIL}</span>
        </div>
      </div>
      <span className="support-panel-hours"><Clock3 size={13} aria-hidden="true" />{SUPPORT_HOURS}</span>
      {onOpenMessageForm && (
        <button type="button" className="support-panel-action" data-tone="message" onClick={onOpenMessageForm}>
          <span className="support-panel-icon" aria-hidden="true"><MessageSquareText size={17} /></span>
          <span className="support-panel-text"><strong>Deixe sua mensagem</strong><small>Formulário com anexos (prints e logs)</small></span>
        </button>
      )}
      <a className="support-panel-action" data-tone="email" href={mailto} onPointerDown={refresh} onFocus={refresh}>
        <span className="support-panel-icon" aria-hidden="true"><Mail size={17} /></span>
        <span className="support-panel-text"><strong>Escrever email</strong><small>Já leva a tela, a data e a versão</small></span>
      </a>
      <button type="button" className="support-panel-action" data-tone="copy" data-keep-open onClick={() => void copy()}>
        <span className="support-panel-icon" aria-hidden="true">{copied ? <Check size={17} /> : <Copy size={17} />}</span>
        <span className="support-panel-text">
          <strong>{copied ? 'Endereço copiado' : 'Copiar endereço de email'}</strong>
          <small>Para colar no seu webmail</small>
        </span>
      </button>
      {onOpenTutorials && (
        <button type="button" className="support-panel-action" data-tone="tutorials" onClick={onOpenTutorials}>
          <span className="support-panel-icon" aria-hidden="true"><BookOpen size={17} /></span>
          <span className="support-panel-text"><strong>Ver tutoriais</strong><small>Vídeos e tours guiados</small></span>
        </button>
      )}
      <span className="sr-only" role="status">{copied ? 'Endereço de email do suporte copiado.' : ''}</span>
      <p className="support-panel-hint"><ShieldCheck size={14} aria-hidden="true" />O email não leva dados de pacientes.</p>
    </div>
  );
}
