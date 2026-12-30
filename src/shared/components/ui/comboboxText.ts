// Comparação sem acento e sem caixa, compartilhada pelos combobox simples e de múltipla escolha.
export function normalizeComboboxText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR');
}
