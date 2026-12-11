import { describe, expect, it } from 'vitest';
import { formatarData, linkWhatsapp, preencherModelo, primeiroNome, telefoneWhatsapp } from './whatsappMessage';

describe('mensagem do WhatsApp (#417)', () => {
  it('usa só o primeiro nome, com capitalização', () => {
    expect(primeiroNome('  MARIA aparecida da Silva ')).toBe('Maria');
    expect(primeiroNome('')).toBe('');
    expect(primeiroNome(null)).toBe('');
  });

  it('preenche só as variáveis seguras e marca as vazias como "a definir"', () => {
    const texto = preencherModelo('Oi {primeiroNome}, {data} às {hora} no {hospital}. {diagnostico}', {
      primeiroNome: 'Maria', data: '08/12/2026', hora: '', hospital: 'UMC',
    });
    expect(texto).toBe('Oi Maria, 08/12/2026 às a definir no UMC. {diagnostico}');
  });

  it('aceita telefone brasileiro com ou sem DDI e recusa inválidos', () => {
    expect(telefoneWhatsapp('+55 (34) 99999-0000')).toBe('5534999990000');
    expect(telefoneWhatsapp('(34) 3333-4444')).toBe('553433334444');
    expect(telefoneWhatsapp('34999990000')).toBe('5534999990000');
    for (const invalid of ['', null, '12345', '+1 (415) 555-0100', '(04) 99999-0000', '(34) 09999-0000', '+44 34 99999 0000'])
      expect(telefoneWhatsapp(invalid)).toBeNull();
  });

  it('codifica o texto no link wa.me e formata a data sem fuso', () => {
    expect(linkWhatsapp('5534999990000', 'Olá & até já?')).toBe('https://wa.me/5534999990000?text=Ol%C3%A1%20%26%20at%C3%A9%20j%C3%A1%3F');
    expect(formatarData('2026-12-08')).toBe('08/12/2026');
    expect(formatarData('')).toBe('');
  });
});
