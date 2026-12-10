import { beforeEach, expect, it, vi } from 'vitest';
import { get } from './api';
import { getNoticiasGoogle, getNoticiasSaude } from './newsService';

vi.mock('./api', () => ({ get: vi.fn() }));
beforeEach(() => vi.mocked(get).mockReset());

it('consulta as notícias das fontes públicas', () => {
  getNoticiasSaude('token');
  expect(get).toHaveBeenCalledWith('/api/noticias-saude', 'token');
});

it('consulta o Google Notícias com cidade e UF juntas e o termo codificado', () => {
  getNoticiasGoogle('token', { cidade: 'São Paulo', uf: 'SP', termo: 'planos de saúde' });
  expect(get).toHaveBeenLastCalledWith('/api/noticias-saude/google?cidade=S%C3%A3o+Paulo&uf=SP&q=planos+de+sa%C3%BAde', 'token');

  getNoticiasGoogle('token', { cidade: 'Recife', uf: null, termo: 'dengue' });
  expect(get).toHaveBeenLastCalledWith('/api/noticias-saude/google?q=dengue', 'token');

  getNoticiasGoogle('token', {});
  expect(get).toHaveBeenLastCalledWith('/api/noticias-saude/google', 'token');
});
