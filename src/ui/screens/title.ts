import { randomSeed } from '../../core';
import type { App } from '../app';
import { $, esc } from '../dom';
import { GEAR_BIG } from '../symbols';

export function showTitle(app: App): void {
  app.showTitle();
  const urlSeed = new URLSearchParams(location.search).get('seed');
  $('#title').innerHTML = `<div class="tbox">
    <svg class="tgear" viewBox="-40 -40 80 80"><path d="${GEAR_BIG}"/><circle r="14"/></svg>
    <h1>Steam of Consciousness</h1>
    <div class="tsub">a deckbuilding conquest of knowledge</div>
    <p>From the Fog of Ignorance, push your Inquiries through the disciplines of natural philosophy toward the Theory of Everything.</p>
    <div class="btns"><button id="startbtn">Begin <kbd>Enter</kbd></button></div>
    <details class="seedbox" ${urlSeed ? 'open' : ''}><summary>seed</summary><input id="seedin" value="${esc(urlSeed || '')}" placeholder="random" spellcheck="false"></details>
    <div class="tfoot">Press <kbd>H</kbd> in game for help</div></div>`;
  $('#startbtn').onclick = () => app.startRun($<HTMLInputElement>('#seedin').value.trim() || randomSeed());
}
