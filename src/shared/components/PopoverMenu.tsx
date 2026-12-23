import { type CSSProperties, type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './styles/popover-menu.css';

type PopoverMenuProps = {
  /** Nome acessível do acionador; deve conter o texto visível dele. */
  label: string;
  /** Conteúdo visível do acionador (ícone e/ou texto). */
  trigger: ReactNode;
  triggerClassName?: string;
  triggerStyle?: CSSProperties;
  title?: string;
  disabled?: boolean;
  /** Âncora dos tutoriais guiados (data-tour) no acionador. */
  dataTour?: string;
  /** Nome do grupo exibido ao abrir. */
  panelLabel: string;
  panelClassName?: string;
  align?: 'start' | 'center' | 'end';
  /** 'side': abre à direita do acionador (ex.: menu lateral); sem espaço, volta para abaixo/acima. */
  placement?: 'below' | 'side';
  /** Com placement 'side': seletor de um ancestral cuja borda direita é a referência (ex.: o cartão do menu). */
  sideBoundary?: string;
  /** Itens do painel. Clicar num botão ou link do painel fecha o painel (depois da ação), exceto botões com data-keep-open. */
  children: ReactNode;
};

const FOCUSABLE = 'button:not(:disabled), select:not(:disabled), input:not(:disabled), a[href]';
const GAP = 6;
const MARGIN = 8;

// Botão com aria-expanded que abre um grupo de ações. O painel sai da árvore local (posição fixa) para não ser
// cortado por áreas com rolagem, como a tabela. Fecha com Escape, clique fora ou foco saindo; Tab nas pontas
// devolve o foco ao acionador, já que o painel fica no fim do documento.
export function PopoverMenu({ label, trigger, triggerClassName, triggerStyle, title, disabled, dataTour, panelLabel, panelClassName, align = 'end', placement = 'below', sideBoundary, children }: PopoverMenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const [container, setContainer] = useState<Element | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const place = useCallback(() => {
    const anchor = triggerRef.current?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    const { offsetWidth: width, offsetHeight: height } = panel;
    const sideLeft = (sideBoundary ? triggerRef.current?.closest(sideBoundary)?.getBoundingClientRect().right : undefined) ?? anchor.right;
    if (placement === 'side' && sideLeft + GAP + width <= window.innerWidth - MARGIN) {
      // Ao lado, alinhado pela base do acionador e sem sair da janela.
      const sideTop = Math.min(Math.max(MARGIN, anchor.bottom - height), Math.max(MARGIN, window.innerHeight - height - MARGIN));
      setPosition({ top: sideTop, left: sideLeft + GAP });
      return;
    }
    const below = anchor.bottom + GAP;
    const top = below + height > window.innerHeight - MARGIN && anchor.top - GAP - height >= MARGIN ? anchor.top - GAP - height : below;
    const preferredLeft = align === 'end' ? anchor.right - width : align === 'center' ? anchor.left + (anchor.width - width) / 2 : anchor.left;
    const left = Math.min(Math.max(MARGIN, preferredLeft), Math.max(MARGIN, window.innerWidth - width - MARGIN));
    setPosition({ top, left });
  }, [align, placement, sideBoundary]);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    panelRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !panelRef.current?.contains(target)) close();
    };
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    // Conteúdo carregado depois de abrir (ex.: lazy) muda o tamanho do painel: reposiciona.
    const resize = typeof ResizeObserver === 'undefined' || !panelRef.current ? null : new ResizeObserver(() => place());
    if (resize && panelRef.current) resize.observe(panelRef.current);
    return () => {
      resize?.disconnect();
      document.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, close, place]);

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.stopPropagation(); close(true); return; }
    if (event.key !== 'Tab') return;
    const items = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
    const edge = event.shiftKey ? items[0] : items.at(-1);
    if (!items.length || document.activeElement === edge) { event.preventDefault(); close(true); }
  };

  return <>
    <button type="button" ref={triggerRef} className={triggerClassName} style={triggerStyle} aria-label={label} title={title ?? label} data-tour={dataTour}
      aria-expanded={open} aria-controls={open ? id : undefined} disabled={disabled}
      onClick={(event) => {
        if (open) { close(); return; }
        // Dentro do .app-shell o painel herda as cores do tema; ele não tem transform/filter, então a posição fixa vale.
        setContainer(event.currentTarget.closest('.app-shell') ?? document.body);
        setOpen(true);
      }}
      onKeyDown={(event) => { if (event.key === 'Escape' && open) { event.stopPropagation(); close(true); } }}>
      {trigger}
    </button>
    {open && container && createPortal(
      // Escape, Tab e o clique nos itens são delegados; os itens do painel são controles nativos.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
      <div id={id} ref={panelRef} role="group" aria-label={panelLabel}
        className={['popover-menu-panel', panelClassName].filter(Boolean).join(' ')}
        style={position ?? { top: -9999, left: -9999 }}
        onKeyDown={onPanelKeyDown}
        onClick={(event) => { if ((event.target as Element).closest('button:not([data-keep-open]), a[href]')) close(true); }}
        onBlur={(event) => {
          const next = event.relatedTarget as Node | null;
          if (next && !panelRef.current?.contains(next) && !triggerRef.current?.contains(next)) close();
        }}>
        {children}
      </div>,
      container,
    )}
  </>;
}
