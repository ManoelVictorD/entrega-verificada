import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const css = readFileSync('src/index.css', 'utf8');
describe('personalidade — refinamento 17/12/2026', () => {
  it('papel de envelope, sem camada parametrizada da onda 3', () => {
    expect(css).toContain('Refinamento de personalidade');
    expect(css).not.toContain('Personalidade onda 3');
  });
});
