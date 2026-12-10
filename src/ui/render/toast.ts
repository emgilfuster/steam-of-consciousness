import { $ } from '../dom';

let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(msg: string): void {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => el.classList.remove('show'), 3200);
}
