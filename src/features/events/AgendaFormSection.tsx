import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAgendaNarrow } from './useAgendaNarrow';

type Props = { title: string; summary: string; className: string; children: ReactNode; 'data-tour'?: string };
// No celular a seção começa recolhida, com um resumo do que está ligado; o título vira o botão que abre.
// No desktop é o fieldset de sempre (o corpo usa display: contents e não muda o layout).
export function AgendaFormSection({ title, summary, className, children, ...rest }: Props) {
  const narrow = useAgendaNarrow();
  const [open, setOpen] = useState(false);
  const id = useId();
  const collapsed = narrow && !open;
  return <fieldset className={`agenda-form-section ${className}${collapsed ? ' is-collapsed' : ''}`} {...rest}>
    <legend>{narrow ? <button type="button" className="agenda-form-section-toggle" aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(value => !value)}>{title}<ChevronDown size={16} aria-hidden="true" /></button> : title}</legend>
    {collapsed && <p className="agenda-form-section-summary">{summary}</p>}
    <div id={id} className="agenda-form-section-body" hidden={collapsed}>{children}</div>
  </fieldset>;
}
