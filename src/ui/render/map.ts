// The knowledge graph as SVG.
import { DISCIPLINES, WARDS } from '../../content';
import {
  clusterColor,
  clusterActive,
  clusterHeld,
  clusterLocked,
  clusterName,
  clusterOf,
  edgeOpen,
  highlightFor,
  synthesisBonus,
  wardActive,
  type GameState,
  type MapNode,
} from '../../core';
import { $, esc } from '../dom';
import type { UiState } from '../state';
import { GEAR_BIG, GEAR_SMALL, TYPE_GLYPH } from '../symbols';

const KIND_FILL: Record<string, string> = {
  misconception: '#5c2520',
  dogma: '#3d2547',
  confusion: '#5c4519',
  paradigm: '#2b1712',
};
const FILL = { player: '#1d4a43', none: '#3a3020', enemy: '#4a2420' };

export type Flashes = Map<number, string>;

function computeViewBox(g: GameState): string {
  const xs = g.nodes.map((n) => n.x),
    ys = g.nodes.map((n) => n.y);
  const pad = 95;
  // extra room above for cluster labels and below for the banner
  const x0 = Math.min(...xs) - pad,
    y0 = Math.min(...ys) - pad - 30,
    x1 = Math.max(...xs) + pad,
    y1 = Math.max(...ys) + pad + 90;
  return `${x0} ${y0} ${x1 - x0} ${y1 - y0}`;
}

function nodeClasses(g: GameState, n: MapNode, flashes: Flashes): string {
  const c = ['node', 'own-' + n.owner];
  if (g.selected === n.id || (g.action && 'from' in g.action && g.action.from === n.id)) c.push('sel');
  if (n.owner === 'enemy' && !clusterActive(g, clusterOf(g, n))) c.push('dormant');
  const h = highlightFor(g, n);
  if (h) c.push(h);
  if (g.action?.t === 'attack' && g.action.to === n.id) c.push('engaged');
  const f = flashes.get(n.id);
  if (f) c.push('flash-' + f);
  if (n.shopClosed) c.push('closed');
  return c.join(' ');
}

function hullsSvg(g: GameState): string {
  let s = '';
  for (const cl of g.clusters) {
    const col = clusterColor(cl);
    const held = clusterHeld(g, cl);
    const locked = clusterLocked(g, cl);
    const R = cl.r + 42;
    s += `<g class="hull ${locked ? 'locked' : ''}"><circle cx="${cl.cx}" cy="${cl.cy}" r="${R}" fill="${col}" fill-opacity="${cl.role === 'middle' ? 0.1 : 0.06}" stroke="${col}" stroke-opacity="${held ? 0.95 : 0.5}" stroke-width="${held ? 4 : 2}" stroke-dasharray="${held ? '' : '7 6'}"/>`;
    const below = cl.role === 'center' || cl.cy > 100;
    const ly = below ? cl.cy + R + 22 : cl.cy - R - 12;
    const status = cl.mastered ? (held ? ' ✓' : ' (contested)') : locked ? ' ⊘' : '';
    const pips = cl.role === 'middle' ? '  ' + '●'.repeat(cl.diff + 1) : '';
    const glyph = cl.disc ? DISCIPLINES[cl.disc].glyph + ' ' : '';
    const name = cl.disc ? DISCIPLINES[cl.disc].name : clusterName(cl);
    s += `<text class="hull-label" x="${cl.cx}" y="${ly}" fill="${col}">${glyph}${esc(name)}${status}</text>`;
    s += `<text class="hull-sub" x="${cl.cx}" y="${ly + 15}" fill="${col}">Synthesis +${synthesisBonus(g, cl)}${pips}</text></g>`;
  }
  return s;
}

function edgesSvg(g: GameState, mouths: Set<number>): string {
  let s = '';
  const atk = g.action?.t === 'attack' ? g.action : null;
  const focus = (g.action && 'from' in g.action ? g.action.from : null) ?? g.selected;
  g.edges.forEach((e) => {
    const a = g.nodes[e.a]!,
      b = g.nodes[e.b]!;
    const open = edgeOpen(g, e.gate);
    const hot = atk?.from != null && ((e.a === atk.from && e.b === atk.to) || (e.b === atk.from && e.a === atk.to));
    const owned = a.owner === 'player' && b.owner === 'player';
    const lit = focus != null && (e.a === focus || e.b === focus);
    const cls = [
      'edge',
      !open && 'closed',
      e.gate && 'bridge',
      hot && 'hot',
      owned && 'owned',
      e.tunnel && 'tunnel',
      lit && 'lit',
    ]
      .filter(Boolean)
      .join(' ');
    if (e.tunnel) {
      mouths.add(e.a);
      mouths.add(e.b);
      const d = `M${a.x},${a.y} Q${e.qx},${e.qy} ${b.x},${b.y}`;
      s += `<g class="${cls}" data-a="${e.a}" data-b="${e.b}"><path d="${d}" class="pipe-o"/><path d="${d}" class="pipe-i"/></g>`;
    } else {
      const xy = `x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"`;
      s += `<g class="${cls}"><line ${xy} class="pipe-o"/><line ${xy} class="pipe-i"/></g>`;
      if (!open) s += `<text class="lock" x="${(a.x + b.x) / 2}" y="${(a.y + b.y) / 2 + 5}">⊘</text>`;
    }
  });
  return s;
}

function nodeSvg(g: GameState, n: MapNode, mouths: Set<number>, flashes: Flashes): string {
  const col = clusterColor(clusterOf(g, n));
  const r = n.type === 'keystone' ? 27 : n.elite ? 21 : 18;
  const fill = n.owner === 'enemy' ? (n.kind && KIND_FILL[n.kind]) || FILL.enemy : FILL[n.owner];
  let s = `<g class="${nodeClasses(g, n, flashes)}" data-id="${n.id}" transform="translate(${n.x},${n.y})">`;
  s += `<circle class="halo" r="${r + 10}"/>`;
  if (mouths.has(n.id)) s += `<circle class="mouth" r="${r + 5}"/>`;
  if (n.owner === 'player') {
    const big = n.type === 'keystone';
    s += `<path class="gear" d="${big ? GEAR_BIG : GEAR_SMALL}" transform="scale(${(r + 6) / (big ? 34 : 25)})"/>`;
  }
  s += `<circle class="body" r="${r}" fill="${fill}" stroke="${col}"/>`;
  s += `<circle class="rim" r="${r - 4}"/>`;
  if (n.owner === 'none') s += `<text class="glyph-big" y="7">${TYPE_GLYPH[n.type] ?? ''}</text>`;
  else s += `<text class="troops" y="6">${n.troops}</text>`;
  if (TYPE_GLYPH[n.type] && n.owner !== 'none')
    s += `<text class="badge" x="${r - 2}" y="${-r + 6}">${n.shopClosed ? '⊘' : TYPE_GLYPH[n.type]}</text>`;
  if (g.shields[n.id]) s += `<text class="badge shield" x="${-r + 1}" y="${-r + 6}">◈</text>`;
  if (n.wards.length && n.owner !== 'player') {
    const w = n.wards.length * 16;
    n.wards.forEach((wd, i) => {
      const D = DISCIPLINES[WARDS[wd].disc];
      s += `<text class="ward ${wardActive(g, n, wd) ? '' : 'off'}" x="${-w / 2 + 8 + i * 16}" y="${r + 16}" fill="${D.color}">${D.glyph}</text>`;
    });
  }
  return s + `</g>`;
}

export function renderMap(g: GameState, ui: UiState, flashes: Flashes): void {
  const svg = $<SVGSVGElement>('#map');
  ui.viewBox ??= computeViewBox(g);
  svg.setAttribute('viewBox', ui.viewBox);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const mouths = new Set<number>();
  const edges = edgesSvg(g, mouths); // fills `mouths`, which the nodes need
  svg.innerHTML = hullsSvg(g) + edges + g.nodes.map((n) => nodeSvg(g, n, mouths, flashes)).join('');
}

/** Highlight the tunnels ending at the hovered node. */
export function litTunnels(id: number | null): void {
  document.querySelectorAll('.edge.tunnel.hover').forEach((e) => e.classList.remove('hover'));
  if (id == null) return;
  document
    .querySelectorAll(`.edge.tunnel[data-a="${id}"], .edge.tunnel[data-b="${id}"]`)
    .forEach((e) => e.classList.add('hover'));
}
