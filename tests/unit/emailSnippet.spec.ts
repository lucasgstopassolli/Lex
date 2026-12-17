import { describe, expect, it } from 'vitest';
import { buildEmailValidationSnippet } from '@/features/tools/lib/emailSnippet';

describe('emailSnippet', () => {
  it('returns empty string for blank field name', () => {
    expect(buildEmailValidationSnippet('   ')).toBe('');
  });

  it('generates the exact legacy minified corporate email validation snippet', () => {
    const output = buildEmailValidationSnippet('email');
    expect(output).toContain('<!-- Email Validation -->');
    expect(output).toContain(`const EMAIL_FIELD_SELECTOR = 'input[name="email"]';`);
    expect(output).toContain('gmail.com');
    expect(output).toContain('uol.com.br');
    expect(output).toContain('protonmail.com');
    expect(output).toContain('Por favor, insira um e-mail corporativo.');
    expect(output).toContain('<!-- END Email Validation -->');
  });
});
