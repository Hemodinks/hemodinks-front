import { useEffect, useRef, useState } from 'react';
import { PATIENT_FORM_SECTION_LIST } from './patientFormSections';

const INVALID_FIELDS = ':invalid:not(fieldset), [aria-invalid="true"]';

// Índice das seções da ficha: coluna fixa à esquerda em áreas largas; no celular, faixa de atalhos fixa no topo.
// Botões, não links "#", para não mexer na URL da rota. Depois da 1ª tentativa de salvar, marca as seções com erro.
export function PatientFormSectionNav() {
  const [current, setCurrent] = useState<string>(PATIENT_FORM_SECTION_LIST[0].id);
  const [invalid, setInvalid] = useState<ReadonlySet<string>>(() => new Set());
  const list = useRef<HTMLOListElement>(null);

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

  // Seções com campo inválido: só depois de tentar salvar (antes, os obrigatórios vazios marcariam tudo de vermelho).
  useEffect(() => {
    const form = document.getElementById(PATIENT_FORM_SECTION_LIST[0].id)?.closest('form');
    if (!form) return;
    let attempted = false; let frame = 0;
    const recompute = () => {
      if (!attempted) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setInvalid(new Set(PATIENT_FORM_SECTION_LIST
        .filter((section) => document.getElementById(section.id)?.querySelector(INVALID_FIELDS)).map((section) => section.id))));
    };
    const attempt = () => { attempted = true; recompute(); };
    form.addEventListener('invalid', attempt, true);
    form.addEventListener('submit', attempt);
    form.addEventListener('input', recompute);
    form.addEventListener('change', recompute);
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener('invalid', attempt, true);
      form.removeEventListener('submit', attempt);
      form.removeEventListener('input', recompute);
      form.removeEventListener('change', recompute);
    };
  }, []);

  // Na faixa horizontal do celular, mantém o atalho da seção atual à vista.
  useEffect(() => {
    const strip = list.current;
    const button = strip?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!strip || !button || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo?.({ left: button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2, behavior: 'smooth' });
  }, [current]);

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
      <ol ref={list}>
        {PATIENT_FORM_SECTION_LIST.map((section) => (
          <li key={section.id}>
            <button type="button" aria-current={current === section.id ? 'location' : undefined}
              className={invalid.has(section.id) ? 'has-error' : undefined} onClick={() => goTo(section.id)}>
              {section.title}{invalid.has(section.id) && <span className="sr-only"> (com pendência)</span>}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
