import DOMPurify from 'dompurify';

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  const purified = DOMPurify.sanitize(dirty, {
    USE_PROFILES: { html: true },
  });

  // Defensive second pass (also protects environments like happy-dom where DOMPurify quirks occur)
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(purified, 'text/html');
    doc.querySelectorAll('script, iframe, object, embed, style').forEach((el) => el.remove());
    doc.body.querySelectorAll('*').forEach((el) => {
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith('on') || value.startsWith('javascript:')) {
          el.removeAttribute(attr.name);
        }
      }
    });
    return doc.body.innerHTML;
  }

  return purified;
}

export function stripHtml(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent ?? '';
  }
  return html.replace(/<[^>]*>/g, '');
}
