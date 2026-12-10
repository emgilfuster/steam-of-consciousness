export function $<T extends Element = HTMLElement>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing element ${sel}`);
  return el;
}

export const $maybe = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Escape text for use inside HTML (content or attribute values). */
export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ESC[c]!);
