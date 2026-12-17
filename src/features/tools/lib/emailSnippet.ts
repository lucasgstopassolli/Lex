import { EMAIL_VALIDATION_CONFIG } from '@/data/validation';

/**
 * Generates the exact minified corporate email validation <script> snippet
 * compatible with Lex v1 output.
 */
export function buildEmailValidationSnippet(fieldName: string): string {
  const cleaned = fieldName.trim();
  if (!cleaned) return '';

  const { infoComment, selectorTemplate, originalCode } = EMAIL_VALIDATION_CONFIG;
  const finalSelector = selectorTemplate.replace('${fieldSelectorToReplace}', cleaned);
  const scriptBlock = `<script>${finalSelector}${originalCode}</script>\n`;

  return `<!-- ${infoComment} -->\n${scriptBlock}<!-- END ${infoComment} -->`;
}
