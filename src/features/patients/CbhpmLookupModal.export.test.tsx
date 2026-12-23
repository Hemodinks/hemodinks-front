import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';

const exportCbhpm = vi.hoisted(() => vi.fn());
vi.mock('./export/cbhpmExporter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./export/cbhpmExporter')>()),
  exportCbhpm,
}));

import { CbhpmLookupModal } from './CbhpmLookupModal';
import { CbhpmExportError } from './export/cbhpmExporter';

type Props = ComponentProps<typeof CbhpmLookupModal>;

function renderModal(overrides: Partial<Props> = {}) {
  const props: Props = {
    items: [{ id: 1, codigo: '40701010', procedimento: 'Consulta', porte: '2B', valorReferencia: 67.82 }],
    filters: { codigo: '40701', procedimento: '', porte: '2b' },
    isAdmin: true, canConsult: true, loading: false, error: '', canSearch: true, filterHint: '',
    currentPage: 1, totalPages: 1, totalItems: 1, visibleStart: 1, visibleEnd: 1,
    sortBy: 'valorreferencia', sortDirection: 'desc',
    onFiltersChange: vi.fn(), onPageChange: vi.fn(), onSortChange: vi.fn(), onRefresh: vi.fn(), onSelect: vi.fn(), onClose: vi.fn(),
    exportContext: { sessionToken: 'token', companyName: 'Clínica A' },
    ...overrides,
  };
  return render(<CbhpmLookupModal {...props} />);
}

describe('CbhpmLookupModal · exportar', () => {
  beforeEach(() => { exportCbhpm.mockReset(); exportCbhpm.mockImplementation(async () => undefined); });

  it('exporta com os filtros válidos e a ordem atuais, citando os filtros no relatório', async () => {
    renderModal();
    await userEvent.click(screen.getByRole('button', { name: /Exportar PDF/ }));

    expect(exportCbhpm).toHaveBeenCalledWith({
      format: 'pdf',
      query: { codigo: '40701', porte: '2B', sortBy: 'valorreferencia', sortDirection: 'desc' },
      filterLines: ['Código: 40701', 'Porte: 2B'],
      companyName: 'Clínica A', sessionToken: 'token',
    });
  });

  it('sem filtros, avisa no relatório que é a tabela completa', async () => {
    renderModal({ filters: { codigo: '', procedimento: '', porte: '' } });
    await userEvent.click(screen.getByRole('button', { name: /Exportar planilha/ }));

    expect(exportCbhpm).toHaveBeenCalledWith(expect.objectContaining({ format: 'xlsx', filterLines: ['Sem filtros: tabela completa'] }));
  });

  it('mostra a mensagem do limite quando a consulta é grande demais', async () => {
    exportCbhpm.mockImplementation(async () => { throw new CbhpmExportError('Aplique um filtro para exportar.'); });
    renderModal();
    await userEvent.click(screen.getByRole('button', { name: /Exportar PDF/ }));

    await waitFor(() => expect(screen.getByText('Aplique um filtro para exportar.')).toBeInTheDocument());
  });

  it.each([
    ['sem resultados', { totalItems: 0, items: [] }],
    ['com filtro inválido', { canSearch: false }],
    ['carregando', { loading: true }],
  ])('desabilita a exportação %s', (_, overrides) => {
    renderModal(overrides as Partial<Props>);
    expect(screen.getByRole('button', { name: /Exportar PDF/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Exportar planilha/ })).toBeDisabled();
  });

  it('não oferece exportação sem licença de consulta nem sem sessão', () => {
    const { unmount } = renderModal({ canConsult: false });
    expect(screen.queryByRole('button', { name: /Exportar PDF/ })).not.toBeInTheDocument();
    unmount();
    renderModal({ exportContext: undefined });
    expect(screen.queryByRole('button', { name: /Exportar PDF/ })).not.toBeInTheDocument();
  });
});
