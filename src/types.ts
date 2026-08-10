export interface Node {
  id: string;
  label: string;
  x: number;
  y: number;
  heuristicVal?: number; // Heuristic value to Target
}

export interface Edge {
  id: string;
  from: string;
  to: string;
  weight: number;
  directed: boolean;
}

export type AlgorithmType = 'Dijkstra' | 'Bellman-Ford' | 'SPFA' | 'A*' | 'Floyd-Warshall';

export type NodeState = 'unvisited' | 'queued' | 'processing' | 'determined';
export type EdgeState = 'idle' | 'examining' | 'relaxed_success' | 'path';

export interface Step {
  description: string;
  nodeStates: Record<string, NodeState>;
  edgeStates: Record<string, EdgeState>;
  distances: Record<string, number>;
  parents: Record<string, string | null>;
  datastructure: string; // Priority Queue, Queue, Iteration info, Matrix etc.
  highlightedLine: number; // 0-indexed pseudocode line
  // Floyd-Warshall specific matrix
  fwMatrix?: Record<string, Record<string, number>>;
  activeComparison?: {
    from: string;
    to: string;
    du: number;
    w: number;
    dv: number;
    success: boolean;
  } | null;
}

export interface PresetGraph {
  name: string;
  description: string;
  nodes: Node[];
  edges: Edge[];
  sourceId: string;
  targetId: string;
}
