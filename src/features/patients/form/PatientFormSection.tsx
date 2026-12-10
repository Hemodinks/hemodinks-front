import { type ReactNode, useId } from 'react';

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
  /** Âncora usada pelo índice de seções da ficha. */
  id?: string;
  /** Em áreas largas, campos em três colunas (seções curtas). */
  columns?: 2 | 3;
  /** Marca a seção como obrigatória (asterisco visual; a regra é descrita no texto da ficha). */
  required?: boolean;
};

export function PatientFormSection({ title, description, children, id, columns = 2, required = false }: Props) {
  const titleId = useId();
  return (
    <section id={id} className="patient-form-section" aria-labelledby={titleId}>
      <header className="patient-form-section-heading">
        <h3 id={titleId}>{title}{required && <span className="required-mark" aria-hidden="true"> *</span>}</h3>
        {description && <p>{description}</p>}
      </header>
      <div className={`patient-form-section-fields${columns === 3 ? ' is-three-columns' : ''}`}>{children}</div>
    </section>
  );
}
