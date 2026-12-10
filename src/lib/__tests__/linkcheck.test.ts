// Verificador de link: o golpe real (ESET 07/12/2026) tem que ser pego,
// o site oficial tem que passar, e o adversário não pode contornar.
import { describe, expect, it } from 'vitest';
import { checkLink } from '../linkcheck';

describe('verificador de link suspeito', () => {
  it('site oficial dos Correios é seguro', () => {
    const r = checkLink('https://rastreamento.correios.com.br/app/index.php?objeto=AA123456789BR');
    expect(r.verdict).toBe('seguro');
    expect(r.score).toBe(0);
    expect(r.host).toBe('rastreamento.correios.com.br');
  });

  it('golpe clonado com typosquatting é golpe', () => {
    const r = checkLink('https://correios-rastreio.site/rastrear?objeto=AA123456789BR');
    expect(r.verdict).toBe('golpe');
    expect(r.findings.some((f) => f.reason.includes('imitação'))).toBe(true);
  });

  it('golpe com "taxa" de R$ 67,69 é golpe', () => {
    const r = checkLink('https://rastreamento-correios.top/pagar?taxa=67,69');
    expect(r.verdict).toBe('golpe');
    expect(r.findings.some((f) => f.reason.includes('67,69'))).toBe(true);
  });

  it('letra trocada (correlos) é golpe', () => {
    const r = checkLink('https://www.correlos.com.br/rastreio');
    expect(r.verdict).toBe('golpe');
  });

  it('domínio parecido mas sem palavra de correios ainda é suspeito por TLD', () => {
    const r = checkLink('https://entrega-rapida.xyz/pedido/123');
    expect(r.verdict).toBe('suspeito');
  });

  it('encurtador é suspeito', () => {
    const r = checkLink('https://bit.ly/3abcXYZ');
    expect(r.verdict).toBe('suspeito');
    expect(r.findings.some((f) => f.reason.includes('encurtado'))).toBe(true);
  });

  it('http sem cadeado soma pontos', () => {
    const r = checkLink('http://rastreamento.correios.com.br/app/');
    // Domínio oficial compensa (-40) mas o http soma (+25): fica suspeito, não seguro.
    expect(r.findings.some((f) => f.reason.includes('http://'))).toBe(true);
    expect(r.verdict).not.toBe('golpe');
  });

  it('IP no lugar do nome é golpe', () => {
    const r = checkLink('https://45.90.12.34/rastreio');
    expect(r.verdict).toBe('golpe');
  });

  it('"@" escondendo o destino é golpe', () => {
    const r = checkLink('https://correios.com.br@malicioso.site/rastreio');
    expect(r.verdict).toBe('golpe');
    expect(r.findings.some((f) => f.reason.includes('"@"'))).toBe(true);
  });

  it('subdomínio do oficial continua seguro', () => {
    const r = checkLink('https://www.correios.com.br/rastreamento');
    expect(r.verdict).toBe('seguro');
  });

  it('domínio oficial escrito como subdomínio de golpista é golpe', () => {
    // correios.com.br.evil.com NÃO é o oficial — o domínio real é evil.com.
    const r = checkLink('https://correios.com.br.rastreio-pago.site/entrega');
    expect(r.verdict).toBe('golpe');
  });

  it('entrada vazia não quebra e não diz "seguro"', () => {
    const r = checkLink('   ');
    expect(r.verdict).toBe('suspeito');
  });

  it('texto que não é URL não quebra', () => {
    const r = checkLink('não é um link @@@');
    expect(r.verdict).toBe('suspeito');
  });

  it('texto gigante é recusado (limite de entrada)', () => {
    const r = checkLink('https://exemplo.com/' + 'a'.repeat(3000));
    expect(r.verdict).toBe('suspeito');
  });

  it('punycode é suspeito/golpe', () => {
    const r = checkLink('https://xn--correios-9za.com.br/rastreio');
    expect(['golpe', 'suspeito']).toContain(r.verdict);
  });

  it('todo veredito traz motivos em linguagem simples', () => {
    const r = checkLink('https://correios-pagamento.site/taxa');
    expect(r.findings.length).toBeGreaterThan(0);
    for (const f of r.findings) {
      expect(f.reason.length).toBeGreaterThan(10);
      expect(f.advice.length).toBeGreaterThan(10);
    }
    expect(r.summary).toContain('Veredito');
  });

  it('score fica sempre entre 0 e 100', () => {
    const inputs = [
      'https://correios.com.br',
      'http://1.2.3.4@bit.ly/x?url=https://evil.com&taxa=67,69',
      'https://a.b.c.d.e.correios-pago.xyz/pagar?taxa=67,69&urgente=1',
    ];
    for (const input of inputs) {
      const r = checkLink(input);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});
