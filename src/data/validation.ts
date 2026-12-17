export const BLOCKED_FREE_EMAIL_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'live.com',
  'bol.com.br',
  'uol.com.br',
  'terra.com.br',
  'aol.com',
  'protonmail.com',
] as const;

export const EMAIL_VALIDATION_CONFIG = {
  infoComment: 'Email Validation',
  selectorTemplate: `const EMAIL_FIELD_SELECTOR = 'input[name="\${fieldSelectorToReplace}"]';`,
  originalCode: `document.addEventListener("DOMContentLoaded",()=>{const e=new Set(["gmail.com","yahoo.com","hotmail.com","outlook.com","icloud.com","live.com","bol.com.br","uol.com.br","terra.com.br","aol.com","protonmail.com"]),t=e=>/^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$/i.test(e),o=t=>{const o=t.trim().toLowerCase().split("@")[1];return!!o&&!e.has(o)},r=e=>{e.value=e.value.trim();const r=e.value;e.setCustomValidity(""),r.length>0&&(t(r)?o(r)||e.setCustomValidity("Por favor, insira um e-mail corporativo."):e.setCustomValidity("Por favor, insira um e-mail válido."))},a=e=>{e.setAttribute("title","Por favor, insira um e-mail corporativo válido."),e.setAttribute("autocomplete","email"),e.setAttribute("type","email"),e.addEventListener("blur",()=>r(e)),e.addEventListener("input",()=>e.setCustomValidity(""))};document.querySelectorAll(EMAIL_FIELD_SELECTOR).forEach(a)});`,
} as const;
