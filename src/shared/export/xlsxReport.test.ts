import { describe, expect, it } from 'vitest';
import { createReportXlsxBlob } from './xlsxReport';
import type { ReportIdentity } from './reportIdentity';

const identity: ReportIdentity = {
  clinicName: 'Clínica São José',
  title: 'Relatório financeiro',
  generatedAt: new Date('2026-08-10T15:30:00-03:00'),
  primaryColor: '#14877D',
  contextLines: ['Período: 01/08/2026 a 10/08/2026'],
  logo: { bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), extension: 'png', width: 200, height: 100 },
};

describe('padrão visual do XLSX', () => {
  it('adiciona aba analítica com referências próprias e cabeçalho sem inventar itens', async () => {
    const blob = createReportXlsxBlob([{ Atendimento: '42' }], ['Atendimento'], {
      sheetName: 'Atendimentos', identity,
      additionalSheets: [{ sheetName: 'Detalhamento de pendências', headers: ['Atendimento', 'Item'], rows: [], emptyMessage: 'Nenhuma pendência encontrada' }],
    });
    const content = new TextDecoder().decode(await blob.arrayBuffer());
    expect(content).toContain('sheet name="Detalhamento de pendências" sheetId="2" r:id="rId2"');
    expect(content).toContain('Target="worksheets/sheet2.xml"');
    expect(content).toContain('PartName="/xl/worksheets/sheet2.xml"');
    expect(content).toContain('Nenhuma pendência encontrada');
    expect(content).toContain('localSheetId="1"');
    // Toda aba leva a logo, com desenho próprio e uma única imagem no arquivo.
    for (const sheet of [1, 2]) {
      expect(content).toContain(`PartName="/xl/drawings/drawing${sheet}.xml"`);
      expect(content).toContain(`Target="../drawings/drawing${sheet}.xml"`);
    }
    expect(content.match(/<drawing r:id="rId1"\/>/g)).toHaveLength(2);
    // Célula única não pode ser mesclada: o Excel acusa arquivo corrompido.
    expect(content).not.toMatch(/mergeCell ref="([A-Z]+\d+):\1"/);
  });
  it('inclui identidade, logo, congelamento, filtro, impressão e formatos tipados', async () => {
    const rows = Array.from({ length: 40 }, (_, index) => ({
      Data: '10/08/2026',
      Descrição: `Procedimento extenso com acentuação número ${index + 1}`,
      Valor: 'R$ 1.234,56',
      Observação: index === 0 ? '' : 'Informado',
    }));
    const blob = createReportXlsxBlob(rows, ['Data', 'Descrição', 'Valor', 'Observação'], { sheetName: 'Financeiro', identity });
    const content = new TextDecoder().decode(await blob.arrayBuffer());

    expect(content).toContain('Clínica São José');
    expect(content).toContain('xl/media/logo.png');
    expect(content).toContain('drawing1.xml');
    expect(content).toContain('state="frozen"');
    expect(content).toContain('<autoFilter');
    expect(content).toContain('fitToWidth="1"');
    expect(content).toContain('numFmtId="164"');
    expect(content).toContain('numFmtId="165"');
    expect(content).toContain('Não informado');
  });

  it('gera planilha válida sem depender de logo', async () => {
    const blob = createReportXlsxBlob([{ Paciente: 'Ana' }], ['Paciente'], {
      identity: { ...identity, logo: null },
    });
    const content = new TextDecoder().decode(await blob.arrayBuffer());
    expect(content).toContain('Clínica São José');
    expect(content).not.toContain('drawing1.xml');
    expect(content).not.toContain('xl/media/logo');
  });
});
