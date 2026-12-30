import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CbhpmGeral, PagedResult } from '../../../types';

const getCbhpmGeral = vi.hoisted(() => vi.fn());
vi.mock('../../../services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services')>()),
  getCbhpmGeral,
}));

import { buildCbhpmExportRows, CBHPM_EXPORT_MAX_ROWS, CbhpmExportError, fetchCbhpmForExport } from './cbhpmExporter';

const item = (id: number): CbhpmGeral => ({
  id, codigo: `4.07.01.${String(id).padStart(2, '0')}-0`, procedimento: `Procedimento ${id}`, porte: '2B', custoOperacional: null, valorReferencia: 10 + id,
});

function page(items: CbhpmGeral[], totalItems: number, pageNumber: number, pageSize = 100): PagedResult<CbhpmGeral> {
  return { items, totalItems, page: pageNumber, pageSize, totalPages: Math.max(1, Math.ceil(totalItems / pageSize)) };
}

describe('cbhpmExporter', () => {
  beforeEach(() => getCbhpmGeral.mockReset());

  it('busca todas as páginas com os filtros e a ordem da consulta, uma de cada vez', async () => {
    const first = Array.from({ length: 100 }, (_, index) => item(index + 1));
    const second = Array.from({ length: 30 }, (_, index) => item(index + 101));
    getCbhpmGeral.mockResolvedValueOnce(page(first, 130, 1)).mockResolvedValueOnce(page(second, 130, 2));

    const items = await fetchCbhpmForExport('token', { codigo: '40701', sortBy: 'codigo', sortDirection: 'asc' });

    expect(items).toHaveLength(130);
    expect(getCbhpmGeral).toHaveBeenCalledTimes(2);
    expect(getCbhpmGeral).toHaveBeenNthCalledWith(1, 'token', { codigo: '40701', sortBy: 'codigo', sortDirection: 'asc', page: 1, pageSize: 100 });
    expect(getCbhpmGeral).toHaveBeenNthCalledWith(2, 'token', { codigo: '40701', sortBy: 'codigo', sortDirection: 'asc', page: 2, pageSize: 100 });
  });

  it('recusa consulta acima do limite sem buscar as demais páginas', async () => {
    getCbhpmGeral.mockResolvedValueOnce(page([item(1)], CBHPM_EXPORT_MAX_ROWS + 1, 1));

    await expect(fetchCbhpmForExport('token', {})).rejects.toThrow(CbhpmExportError);
    expect(getCbhpmGeral).toHaveBeenCalledTimes(1);
  });

  it('recusa quando a tabela muda entre as páginas', async () => {
    getCbhpmGeral
      .mockResolvedValueOnce(page(Array.from({ length: 100 }, (_, index) => item(index + 1)), 150, 1))
      .mockResolvedValueOnce(page([item(101)], 151, 2));

    await expect(fetchCbhpmForExport('token', {})).rejects.toThrow('A tabela mudou durante a exportação');
  });

  it('para sem resultado quando a sessão troca no meio', async () => {
    getCbhpmGeral.mockResolvedValueOnce(page([item(1)], 1, 1));

    await expect(fetchCbhpmForExport('token', {}, () => false)).resolves.toBeNull();
  });

  it('monta as linhas com código, procedimento, porte e valores numéricos', () => {
    expect(buildCbhpmExportRows([{ id: 1, codigo: '4.07.01.01-0', procedimento: 'Consulta', porte: null, custoOperacional: 12.5, valorReferencia: 67.82 }]))
      .toEqual([{ Código: '40701010', Procedimento: 'Consulta', Porte: '', 'Custo operacional': 12.5, 'Valor referência': 67.82 }]);
  });
});
