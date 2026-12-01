// "1 cirurgia encontrada" / "3 cirurgias encontradas": evita o "(s)" nos textos de contagem.
export function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}
