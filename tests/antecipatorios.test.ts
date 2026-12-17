// Testes antecipatórios (A109, 17/12/2026): metamórfico, golden e
// combinatorial sobre o verificador de link e validações.
import { describe, expect, it } from 'vitest';
import { checkLink } from '../src/lib/linkcheck';
import { isValidCnpj } from '../src/lib/cnpj';

describe('antecipatórios — metamórfico', () => {
  it('adicionar parâmetro de taxa nunca melhora o veredito de um clone', () => {
    const base = checkLink('https://correios-rastreio.site/rastreio');
    const comTaxa = checkLink('https://correios-rastreio.site/pagar?taxa=67,69');
    expect(comTaxa.score).toBeGreaterThanOrEqual(base.score);
    expect(comTaxa.verdict).toBe('golpe');
  });
  it('espaços ao redor do link não mudam o veredito', () => {
    const a = checkLink('https://www.correlos.com.br/rastreio');
    const b = checkLink('  https://www.correlos.com.br/rastreio  ');
    expect(b.verdict).toBe(a.verdict);
  });
});

describe('antecipatórios — golden + combinatorial', () => {
  it('golden: oficial passa, clone e encurtado não', () => {
    expect(checkLink('https://rastreamento.correios.com.br/app/index.php?objeto=AA123456789BR').verdict).not.toBe('golpe');
    expect(checkLink('https://bit.ly/3abcXYZ').verdict).not.toBe('seguro');
    expect(checkLink('').summary).toContain('Nenhum link');
  });
  it('combinatorial: CNPJ válido continua válido formatado ou cru', () => {
    for (const cnpj of ['11.222.333/0001-81', '11222333000181']) {
      expect(isValidCnpj(cnpj)).toBe(true);
    }
    expect(isValidCnpj('11.222.333/0001-82')).toBe(false);
  });
});
