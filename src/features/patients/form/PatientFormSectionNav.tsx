import { useEffect, useState } from 'react';
import { PATIENT_FORM_SECTION_LIST } from './patientFormSections';

// Índice fixo das seções da ficha (só em áreas largas). Botões, não links "#", para não mexer na URL da rota.
export function PatientFormSectionNav() {
  const [current, setCurrent] = useState<string>(PATIENT_FORM_SECTION_LIST[0].id);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    // O observador só entrega as seções cuja visibilidade mudou; o mapa guarda o estado de todas para escolher a
    // primeira visível na faixa de leitura (do topo da tela até 40% da altura).
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
      const first = PATIENT_FORM_SECTION_LIST.find((section) => visible.get(section.id));
      if (first) setCurrent(first.id);
    }, { rootMargin: '0px 0px -60% 0px' });
    for (const section of PATIENT_FORM_SECTION_LIST) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  const goTo = (id: string) => {
    const section = document.getElementById(id);
    if (!section) return;
    setCurrent(id);
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // Leva o foco ao título da seção para teclado e leitor de tela acompanharem o salto.
    const heading = section.querySelector<HTMLElement>('h3');
    if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
  };

  return (
    <nav className="patient-form-section-nav" aria-label="Seções da ficha">
      <ol>
        {PATIENT_FORM_SECTION_LIST.map((section) => (
          <li key={section.id}>
            <button type="button" aria-current={current === section.id ? 'location' : undefined} onClick={() => goTo(section.id)}>
              {section.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
