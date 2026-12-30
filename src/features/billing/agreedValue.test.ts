import { describe, expect, it } from 'vitest';
import type { PagoXCombinadoItem } from '../../services';
import { canManageAgreedValues, canViewAgreedValues, describeAgreedDifference, getAgreedValueChips, getMissingPrices, matchesAgreedSituation, summarizeAgreedValues } from './agreedValue';

const item = (extra: Partial<PagoXCombinadoItem> = {}): PagoXCombinadoItem => ({
  pacienteId: 1, paciente: 'Maria', dataAtendimento: '2026-11-10T00:00:00', convenioId: 7, convenio: 'Unimed', situacao: 'conforme',
  combinado: 100, pago: 100, glosa: 0, diferenca: 0, explicadaPorGlosa: 0, semExplicacao: 0, procedimentos: [], ...extra,
});
const missing = { codigo: '31401015', procedimento: 'Embolização', preco: null, percentual: null, valor: null };

describe('pago x combinado', () => {
  it('soma só as cirurgias comparadas, sem erro de centavos', () => {
    const summary = summarizeAgreedValues([
      item({ situacao: 'abaixo', combinado: 100.1, pago: 50.2, diferenca: 49.9, explicadaPorGlosa: 20.1, semExplicacao: 29.8 }),
      item({ situacao: 'acima', combinado: 0.2, pago: 0.4, diferenca: -0.2 }),
      item({ situacao: 'sem-preco', combinado: null, pago: 900, diferenca: null }),
      item({ situacao: 'em-aberto', combinado: 800, pago: null, diferenca: null }),
    ]);
    expect(summary).toEqual({ comparadas: 2, abaixoDoCombinado: 1, semPreco: 1, semValorPago: 0, emAberto: 1,
      combinado: 100.3, pago: 50.6, explicadoPorGlosa: 20.1, semExplicacao: 29.8, pagoAMais: 0.2 });
  });

  it('descreve a diferença em palavras', () => {
    const text = (diferenca: number | null) => describeAgreedDifference(item({ diferenca }))?.replace(/\s/g, ' ');
    expect(text(500)).toBe('R$ 500,00 a menos');
    expect(text(-200)).toBe('R$ 200,00 a mais');
    expect(text(0)).toBe('Sem diferença');
    expect(text(null)).toBeUndefined();
  });

  it('lista o preço que falta uma vez por cirurgia e ignora particular', () => {
    const items = [
      item({ situacao: 'sem-preco', procedimentos: [missing, missing] }),
      item({ situacao: 'sem-preco', procedimentos: [missing] }),
      item({ situacao: 'sem-preco', convenioId: null, convenio: 'Particular', procedimentos: [missing] }),
    ];
    expect(getMissingPrices(items)).toEqual([{ convenio: 'Unimed', codigo: '31401015', procedimento: 'Embolização', cirurgias: 2 }]);
  });

  it('filtra por situação e mostra os filtros aplicados', () => {
    expect(matchesAgreedSituation(undefined, '')).toBe(true);
    expect(matchesAgreedSituation(undefined, 'abaixo')).toBe(false);
    expect(matchesAgreedSituation(item({ situacao: 'abaixo' }), 'abaixo')).toBe(true);
    expect(getAgreedValueChips({ modeloCalculo: 'soma-integral', situacaoCombinado: 'glosa' }).map((chip) => chip.label))
      .toEqual(['Cálculo: soma integral (100%)', 'Pago x combinado: Diferença por glosa']);
    expect(getAgreedValueChips({ modeloCalculo: '', situacaoCombinado: '' })).toEqual([]);
  });
});

// A autorização é da API; aqui só se evita consultar e mostrar o que o perfil não pode ver.
it('a Equipe e o Paciente não veem valores negociados; só administradores alteram', () => {
  expect([1, 2, 3, 4, 5, 6].filter(canViewAgreedValues)).toEqual([1, 2, 4, 5]);
  expect([1, 2, 3, 4, 5, 6].filter(canManageAgreedValues)).toEqual([1, 5]);
});
