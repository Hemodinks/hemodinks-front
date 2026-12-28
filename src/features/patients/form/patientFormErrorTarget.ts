import { PATIENT_FORM_SECTIONS } from './patientFormSections';

// Erro ao salvar a ficha -> campo que precisa de atenção. Cobre a validação da tela (patientUtils) e as
// exigências da clínica que só a API conhece (Opções -> Pendências antes da cirurgia: OPME e documento).
export type PatientFormErrorTarget = { section: string; label?: string; selector?: string };

const RULES: ReadonlyArray<[RegExp, PatientFormErrorTarget]> = [
  [/^Informe o nome do paciente/i, { section: PATIENT_FORM_SECTIONS.principal.id, label: 'Paciente' }],
  [/celular brasileiro/i, { section: PATIENT_FORM_SECTIONS.principal.id, label: 'Telefone (WhatsApp)' }],
  [/e-mail válido/i, { section: PATIENT_FORM_SECTIONS.principal.id, label: 'E-mail' }],
  [/consolida/i, { section: PATIENT_FORM_SECTIONS.principal.id, selector: '#patient-appointment-date' }],
  [/^Selecione um hospital/i, { section: PATIENT_FORM_SECTIONS.cirurgia.id, label: 'Hospital' }],
  [/fornecedor de OPME/i, { section: PATIENT_FORM_SECTIONS.cirurgia.id, label: 'Fornecedor OPME' }],
  [/médico auxiliar 1/i, { section: PATIENT_FORM_SECTIONS.equipe.id, label: 'Médico auxiliar 1' }],
  [/médico auxiliar 2/i, { section: PATIENT_FORM_SECTIONS.equipe.id, label: 'Médico auxiliar 2' }],
  [/médicos auxiliares devem ser diferentes/i, { section: PATIENT_FORM_SECTIONS.equipe.id, label: 'Médico auxiliar 1' }],
  [/cirurgião/i, { section: PATIENT_FORM_SECTIONS.equipe.id, label: 'Cirurgião' }],
  [/procedimento/i, { section: PATIENT_FORM_SECTIONS.procedimentos.id, selector: '.procedure-select-button' }],
  [/Anexe ao menos um documento/i, { section: PATIENT_FORM_SECTIONS.arquivos.id, selector: '#patient-file-input' }],
];

export function getPatientFormErrorTarget(message: string): PatientFormErrorTarget | null {
  return RULES.find(([pattern]) => pattern.test(message))?.[1] ?? null;
}

const ATTENTION_CLASS = 'patient-field-attention';
const labelText = (label: HTMLLabelElement) => (label.textContent ?? '').replace(/\*/g, '').trim();

function findControl(section: HTMLElement, target: PatientFormErrorTarget): { control: HTMLElement; label?: HTMLLabelElement } | null {
  if (target.selector) {
    const control = section.querySelector<HTMLElement>(target.selector);
    return control ? { control } : null;
  }
  const label = Array.from(section.querySelectorAll('label')).find((item) => labelText(item) === target.label);
  const control = label && ((label.control as HTMLElement | null) ?? (label.htmlFor ? document.getElementById(label.htmlFor) : null));
  return label && control ? { control, label } : null;
}

let clearActive: (() => void) | null = null;

// Tira o destaque atual (nova tentativa de salvar, outro erro ou ficha fechada).
export function clearPatientFormErrorField() {
  clearActive?.();
}

// Leva a tela até o campo, põe o foco nele, destaca e escreve a mensagem logo abaixo dele, até a pessoa mexer no
// campo. Devolve false quando o campo não está na tela ou está bloqueado (ex.: somente leitura); aí quem chamou
// mostra a mensagem no rodapé, como antes.
export function focusPatientFormErrorField(target: PatientFormErrorTarget, message: string): boolean {
  clearPatientFormErrorField();
  const section = document.getElementById(target.section);
  const found = section ? findControl(section, target) : null;
  if (!found || found.control.matches(':disabled')) return false;
  const { control, label } = found;

  const highlighted = control.closest<HTMLElement>('.patient-form-slot, .profile-photo-field, .patient-form-field, .date-field')
    ?? control.parentElement ?? control;
  const hadInvalid = control.getAttribute('aria-invalid') === 'true';
  const describedBy = control.getAttribute('aria-describedby');
  const hint = document.createElement('p');
  hint.id = `${target.section}-attention`;
  hint.className = 'patient-field-attention-message';
  hint.setAttribute('role', 'alert');
  hint.textContent = message;
  highlighted.classList.add(ATTENTION_CLASS);
  // Entre o rótulo e o campo: a lista de opções que abre abaixo do campo não cobre a mensagem.
  if (label && highlighted.contains(label)) label.after(hint); else highlighted.append(hint);
  control.setAttribute('aria-describedby', [describedBy, hint.id].filter(Boolean).join(' '));
  if (!hadInvalid) control.setAttribute('aria-invalid', 'true');

  const clear = () => {
    highlighted.classList.remove(ATTENTION_CLASS);
    hint.remove();
    if (describedBy) control.setAttribute('aria-describedby', describedBy); else control.removeAttribute('aria-describedby');
    if (!hadInvalid) control.removeAttribute('aria-invalid');
    highlighted.removeEventListener('input', clear, true);
    highlighted.removeEventListener('change', clear, true);
    highlighted.removeEventListener('click', clear, true);
    if (clearActive === clear) clearActive = null;
  };
  clearActive = clear;
  highlighted.addEventListener('input', clear, true);
  highlighted.addEventListener('change', clear, true);
  // Procedimentos e arquivos se resolvem por um botão/diálogo, não digitando no campo.
  if (target.selector) highlighted.addEventListener('click', clear, true);

  control.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  control.focus({ preventScroll: true });
  // O índice das seções recalcula as marcas de erro com o campo agora inválido.
  control.closest('form')?.dispatchEvent(new Event('change'));
  return true;
}
