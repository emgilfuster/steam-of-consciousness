// Human-readable names for clusters and nodes (nodes have no names of their own).
import { CENTER_CLUSTER, DISCIPLINES, NODE_TYPE_NAME, START_CLUSTER } from '../content';
import { clusterOf } from './queries';
import type { Cluster, GameState, MapNode } from './types';

export function clusterName(cl: Cluster): string {
  if (cl.role === 'start') return START_CLUSTER.name;
  if (cl.role === 'center') return CENTER_CLUSTER.name;
  return DISCIPLINES[cl.disc!].cluster;
}

export function clusterShort(cl: Cluster): string {
  if (cl.role === 'start') return 'the Fog';
  if (cl.role === 'center') return 'the Synthesis';
  return DISCIPLINES[cl.disc!].name;
}

export function clusterColor(cl: Cluster): string {
  if (cl.role === 'start') return START_CLUSTER.color;
  if (cl.role === 'center') return CENTER_CLUSTER.color;
  return DISCIPLINES[cl.disc!].color;
}

export function nodeLabel(g: GameState, n: MapNode): string {
  const cl = clusterOf(g, n);
  if (n.type === 'keystone')
    return cl.role === 'start'
      ? START_CLUSTER.keystone
      : cl.role === 'center'
        ? CENTER_CLUSTER.keystone
        : DISCIPLINES[cl.disc!].keystone;
  if (n.type === 'origin') return 'Curiosity';
  return `${NODE_TYPE_NAME[n.type]} in ${clusterShort(cl)}`;
}
