import { lazy, Suspense, useEffect, type CSSProperties, type ReactNode } from 'react';
import { PopoverMenu } from './PopoverMenu';
import type { SupportContext } from '../support';

const loadPanel = () => import('./SupportPanel');
const SupportPanel = lazy(loadPanel);

type SupportMenuProps = {
  /** Visível no acionador; o nome acessível é sempre "Falar com o suporte". */
  trigger: ReactNode;
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
  title?: string;
  /** Âncora dos tutoriais guiados (data-tour) no acionador. */
  dataTour?: string;
  align?: 'start' | 'center' | 'end';
  placement?: 'below' | 'side';
  sideBoundary?: string;
  /** Lido ao abrir e ao clicar em "Escrever email", para levar a tela e a hora do momento. */
  getContext: () => SupportContext;
  onOpenTutorials?: () => void;
  /** Abre o formulário "Deixe sua mensagem" (só logado e fora do perfil paciente). */
  onOpenMessageForm?: () => void;
};

// Acionador "Falar com o suporte". O painel (escrever email com contexto, copiar o endereço para quem usa webmail
// e, logado, ver tutoriais) é carregado sob demanda; é pré-carregado alguns segundos depois, sem pesar no início.
export function SupportMenu({ trigger, triggerClassName, triggerStyle, title, dataTour, align = 'start', placement, sideBoundary, getContext, onOpenTutorials, onOpenMessageForm }: SupportMenuProps) {
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadPanel(); }, 4000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <PopoverMenu label="Falar com o suporte" title={title} dataTour={dataTour} trigger={trigger} triggerClassName={triggerClassName} triggerStyle={triggerStyle}
      panelLabel="Suporte" panelClassName="support-menu-panel" align={align} placement={placement} sideBoundary={sideBoundary}>
      <Suspense fallback={<p className="support-menu-loading" role="status">Carregando…</p>}>
        <SupportPanel getContext={getContext} onOpenTutorials={onOpenTutorials} onOpenMessageForm={onOpenMessageForm} />
      </Suspense>
    </PopoverMenu>
  );
}
