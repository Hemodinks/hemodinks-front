// #417: mensagem pronta para o paciente no WhatsApp, montada no navegador. Só variáveis seguras: primeiro nome,
// data, hora e hospital. Diagnóstico, procedimento, CPF ou nome completo nunca entram no texto.
import type { MensagensWhatsapp } from '../../../services';

export type WhatsappModelo = keyof MensagensWhatsapp;
export const WHATSAPP_MODELOS: { value: WhatsappModelo; label: string }[] = [
  { value: 'preOperatorio', label: 'Pré-operatório' },
  { value: 'posOperatorio', label: 'Pós-operatório' },
  { value: 'lembreteConsulta', label: 'Lembrete de consulta' },
];
export const WHATSAPP_VARIAVEIS = ['primeiroNome', 'data', 'hora', 'hospital'] as const;
export type WhatsappVariaveis = Record<(typeof WHATSAPP_VARIAVEIS)[number], string>;

export function primeiroNome(nome?: string | null) {
  const first = (nome ?? '').trim().split(/\s+/)[0] ?? '';
  return first ? first[0].toLocaleUpperCase('pt-BR') + first.slice(1).toLocaleLowerCase('pt-BR') : '';
}

/** Troca só as variáveis conhecidas; variável sem valor vira "a definir" para o texto não sair com chaves. */
export function preencherModelo(modelo: string, valores: WhatsappVariaveis) {
  return modelo.replace(/\{(primeiroNome|data|hora|hospital)\}/g, (_, nome: keyof WhatsappVariaveis) => valores[nome].trim() || 'a definir');
}

/** Número no formato do wa.me (só dígitos com DDI 55) ou null se não for um celular/fixo brasileiro válido. */
export function telefoneWhatsapp(telefone?: string | null) {
  const raw = (telefone ?? '').trim();
  let digits = raw.replace(/\D/g, '');
  // Com "+", o DDI está explícito: só Brasil (55).
  if (raw.startsWith('+') && !digits.startsWith('55')) return null;
  if (digits.length === 12 || digits.length === 13) {
    if (!digits.startsWith('55')) return null;
    digits = digits.slice(2);
  }
  if (digits.length !== 10 && digits.length !== 11) return null;
  if (digits.startsWith('0') || digits[2] === '0') return null;
  return `55${digits}`;
}

export function linkWhatsapp(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}

/** yyyy-MM-dd → dd/MM/yyyy (sem fuso: a data é a digitada). */
export function formatarData(valor: string) {
  const [year, month, day] = valor.split('-');
  return year && month && day ? `${day}/${month}/${year}` : '';
}
