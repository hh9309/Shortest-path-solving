import { Node, Edge, Step, NodeState, EdgeState } from '../types';

// Helper to copy simple records
const cloneDistances = (d: Record<string, number>) => ({ ...d });
const cloneParents = (p: Record<string, string | null>) => ({ ...p });

// 1. DIJKSTRA STEP GENERATION
export function generateDijkstraSteps(nodes: Node[], edges: Edge[], sourceId: string, targetId: string): Step[] {
  const steps: Step[] = [];
  if (!sourceId) return [];

  // Init states
  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const nodeStates: Record<string, NodeState> = {};
  const edgeStates: Record<string, EdgeState> = {};

  nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
    nodeStates[n.id] = 'unvisited';
  });

  edges.forEach(e => {
    edgeStates[e.id] = 'idle';
  });

  distances[sourceId] = 0;
  nodeStates[sourceId] = 'queued';

  steps.push({
    description: `初始化：将所有节点的距离设为无穷大(∞)，起点 ${sourceId} 的距离设为 0。将起点放入优先队列。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(distances),
    parents: cloneParents(parents),
    datastructure: `优先队列 PQ = [(${sourceId}, 0)]`,
    highlightedLine: 0,
    activeComparison: null,
  });

  // Priority Queue representation: array of { id, dist }
  const pq: { id: string; dist: number }[] = [{ id: sourceId, dist: 0 }];
  const processed = new Set<string>();

  while (pq.length > 0) {
    // Sort to get minimum
    pq.sort((a, b) => a.dist - b.dist);
    const curr = pq.shift()!;
    const u = curr.id;

    if (processed.has(u)) {
      steps.push({
        description: `节点 ${u} 已经是确定状态，跳过出队。`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
        highlightedLine: 4,
        activeComparison: null,
      });
      continue;
    }

    // Set processing state
    nodeStates[u] = 'processing';
    steps.push({
      description: `从优先队列中取出当前距离最小的节点 ${u} (距离为 ${distances[u]})，开始对其进行松弛。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
      highlightedLine: 3,
      activeComparison: null,
    });

    // Find outgoing edges
    const outgoingEdges = edges.filter(e => {
      if (e.from === u) return true;
      if (!e.directed && e.to === u) return true;
      return false;
    });

    for (const edge of outgoingEdges) {
      const v = edge.from === u ? edge.to : edge.from;
      if (processed.has(v)) continue;

      // Examine edge state
      const oldEdgeState = edgeStates[edge.id];
      edgeStates[edge.id] = 'examining';

      const du = distances[u];
      const w = edge.weight;
      const dv = distances[v];
      const success = du + w < dv;

      steps.push({
        description: `考察边 ${u} -> ${v} (权重为 ${w})，检查是否可以松弛：D[${u}] (${du}) + ${w} < D[${v}] (${dv === Infinity ? '∞' : dv})`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
        highlightedLine: 6,
        activeComparison: { from: u, to: v, du, w, dv, success },
      });

      if (success) {
        distances[v] = du + w;
        parents[v] = u;
        nodeStates[v] = 'queued';
        edgeStates[edge.id] = 'relaxed_success';
        pq.push({ id: v, dist: distances[v] });

        steps.push({
          description: `松弛成功！更新 D[${v}] = ${distances[v]}，将节点 ${v} 放入优先队列，其前驱节点设为 ${u}。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
          highlightedLine: 7,
          activeComparison: null,
        });
      } else {
        edgeStates[edge.id] = 'idle';
        steps.push({
          description: `松弛失败：当前到达节点 ${v} 的路径距离并没有更短。不更新。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
          highlightedLine: 6,
          activeComparison: null,
        });
      }
    }

    // Mark current as determined
    nodeStates[u] = 'determined';
    processed.add(u);

    // Update edge states of the final shortest path
    edges.forEach(e => {
      const isPathEdge = (parents[e.to] === e.from && nodeStates[e.to] === 'determined') ||
                         (!e.directed && parents[e.from] === e.to && nodeStates[e.from] === 'determined');
      edgeStates[e.id] = isPathEdge ? 'path' : 'idle';
    });

    steps.push({
      description: `节点 ${u} 的所有出边处理完毕，将其标记为“已确定最短路径”状态(紫色)。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, ${item.dist})`).join(', ')}]`,
      highlightedLine: 4,
      activeComparison: null,
    });
  }

  steps.push({
    description: `算法执行完毕！已求得从 ${sourceId} 到各节点的可达最短路径树。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(distances),
    parents: cloneParents(parents),
    datastructure: `优先队列 PQ = []`,
    highlightedLine: 2,
    activeComparison: null,
  });

  return steps;
}

// 2. BELLMAN-FORD STEP GENERATION
export function generateBellmanFordSteps(nodes: Node[], edges: Edge[], sourceId: string, targetId: string): Step[] {
  const steps: Step[] = [];
  if (!sourceId) return [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const nodeStates: Record<string, NodeState> = {};
  const edgeStates: Record<string, EdgeState> = {};

  nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
    nodeStates[n.id] = 'unvisited';
  });

  edges.forEach(e => {
    edgeStates[e.id] = 'idle';
  });

  distances[sourceId] = 0;
  nodeStates[sourceId] = 'determined';

  steps.push({
    description: `初始化：将起点距离设为 0，其他节点设为无穷大(∞)。Bellman-Ford 算法将进行 N-1 轮松弛。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(distances),
    parents: cloneParents(parents),
    datastructure: `当前轮数: 0 / ${nodes.length - 1} (准备开始)`,
    highlightedLine: 0,
    activeComparison: null,
  });

  let changed = false;
  const n = nodes.length;

  for (let i = 1; i < n; i++) {
    changed = false;
    steps.push({
      description: `开始第 ${i} 轮全局边松弛，将遍历图中的所有 ${edges.length} 条边。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `当前轮数: ${i} / ${n - 1}`,
      highlightedLine: 1,
      activeComparison: null,
    });

    for (const edge of edges) {
      const u = edge.from;
      const v = edge.to;
      const w = edge.weight;

      // Skip if starting point is infinite
      if (distances[u] === Infinity) {
        steps.push({
          description: `跳过边 ${u} -> ${v}：节点 ${u} 的当前距离仍为无穷大，不可松弛。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `当前轮数: ${i} / ${n - 1} | 边: ${u} -> ${v}`,
          highlightedLine: 3,
          activeComparison: null,
        });
        continue;
      }

      edgeStates[edge.id] = 'examining';
      const du = distances[u];
      const dv = distances[v];
      const success = du + w < dv;

      steps.push({
        description: `考察边 ${u} -> ${v} (权重 ${w})：D[${u}] (${du}) + ${w} < D[${v}] (${dv === Infinity ? '∞' : dv})`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `当前轮数: ${i} / ${n - 1}`,
        highlightedLine: 3,
        activeComparison: { from: u, to: v, du, w, dv, success },
      });

      if (success) {
        distances[v] = du + w;
        parents[v] = u;
        nodeStates[v] = 'determined';
        edgeStates[edge.id] = 'relaxed_success';
        changed = true;

        steps.push({
          description: `松弛成功！更新 D[${v}] = ${distances[v]}，前驱节点设为 ${u}。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `当前轮数: ${i} / ${n - 1}`,
          highlightedLine: 4,
          activeComparison: null,
        });
      } else {
        edgeStates[edge.id] = 'idle';
        steps.push({
          description: `松弛未生效：从 ${u} 到 ${v} 没有更近的路径。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `当前轮数: ${i} / ${n - 1}`,
          highlightedLine: 3,
          activeComparison: null,
        });
      }
    }

    // Set paths
    edges.forEach(e => {
      const isPathEdge = (parents[e.to] === e.from && distances[e.to] !== Infinity) ||
                         (!e.directed && parents[e.from] === e.to && distances[e.from] !== Infinity);
      edgeStates[e.id] = isPathEdge ? 'path' : 'idle';
    });

    if (!changed) {
      steps.push({
        description: `在第 ${i} 轮松弛中未检测到任何距离更新，算法已提前收敛，无需后续轮次松弛。`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `算法收敛于第 ${i} 轮`,
        highlightedLine: 1,
        activeComparison: null,
      });
      break;
    }
  }

  // 4. CHECK FOR NEGATIVE CYCLES
  steps.push({
    description: `完成 N-1 轮松弛后，进行第 N 轮全局检测，检查是否存在负权回路 (Negative Cycle)。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(distances),
    parents: cloneParents(parents),
    datastructure: `检测负权环中...`,
    highlightedLine: 5,
    activeComparison: null,
  });

  let hasNegativeCycle = false;
  for (const edge of edges) {
    const u = edge.from;
    const v = edge.to;
    const w = edge.weight;

    if (distances[u] !== Infinity && distances[u] + w < distances[v]) {
      edgeStates[edge.id] = 'examining';
      hasNegativeCycle = true;

      steps.push({
        description: `警告！检测到负权环：边 ${u} -> ${v} 仍然可以继续松弛（${distances[u]} + ${w} < ${distances[v]}）。这将导致算法无限松弛，最短路径不存在！`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `检测结果: 存在负权环！`,
        highlightedLine: 7,
        activeComparison: { from: u, to: v, du: distances[u], w, dv: distances[v], success: true },
      });
      break;
    }
  }

  if (!hasNegativeCycle) {
    steps.push({
      description: `第 N 轮检测完毕：未发现任何可继续松弛的边，说明图中不存在负权回路。求得正确最短路径！`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `检测结果: 无负权环，最优解确立。`,
      highlightedLine: 6,
      activeComparison: null,
    });
  }

  return steps;
}

// 3. SPFA STEP GENERATION
export function generateSPFASteps(nodes: Node[], edges: Edge[], sourceId: string, targetId: string): Step[] {
  const steps: Step[] = [];
  if (!sourceId) return [];

  const distances: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const nodeStates: Record<string, NodeState> = {};
  const edgeStates: Record<string, EdgeState> = {};
  const relaxedCount: Record<string, number> = {};

  nodes.forEach(n => {
    distances[n.id] = Infinity;
    parents[n.id] = null;
    nodeStates[n.id] = 'unvisited';
    relaxedCount[n.id] = 0;
  });

  edges.forEach(e => {
    edgeStates[e.id] = 'idle';
  });

  distances[sourceId] = 0;
  nodeStates[sourceId] = 'queued';
  relaxedCount[sourceId] = 1;

  const queue: string[] = [sourceId];
  const inQueue = new Set<string>([sourceId]);

  steps.push({
    description: `初始化：距离设为无穷大(∞)，起点 ${sourceId} 设为 0。将起点入队，开始队列松弛。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(distances),
    parents: cloneParents(parents),
    datastructure: `队列 Q = [${queue.join(', ')}]`,
    highlightedLine: 0,
    activeComparison: null,
  });

  const n = nodes.length;
  let hasCycle = false;

  while (queue.length > 0 && !hasCycle) {
    const u = queue.shift()!;
    inQueue.delete(u);
    nodeStates[u] = 'processing';

    steps.push({
      description: `从队列头部取出节点 ${u}，标记为当前处理中(蓝色)。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `队列 Q = [${queue.join(', ')}]`,
      highlightedLine: 3,
      activeComparison: null,
    });

    const outgoingEdges = edges.filter(e => {
      if (e.from === u) return true;
      if (!e.directed && e.to === u) return true;
      return false;
    });

    for (const edge of outgoingEdges) {
      const v = edge.from === u ? edge.to : edge.from;
      edgeStates[edge.id] = 'examining';

      const du = distances[u];
      const w = edge.weight;
      const dv = distances[v];
      const success = du + w < dv;

      steps.push({
        description: `考察边 ${u} -> ${v} (权重 ${w})：D[${u}] (${du}) + ${w} < D[${v}] (${dv === Infinity ? '∞' : dv})`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(distances),
        parents: cloneParents(parents),
        datastructure: `队列 Q = [${queue.join(', ')}]`,
        highlightedLine: 5,
        activeComparison: { from: u, to: v, du, w, dv, success },
      });

      if (success) {
        distances[v] = du + w;
        parents[v] = u;
        edgeStates[edge.id] = 'relaxed_success';

        steps.push({
          description: `松弛成功！更新 D[${v}] = ${distances[v]}，前驱设为 ${u}。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `队列 Q = [${queue.join(', ')}]`,
          highlightedLine: 6,
          activeComparison: null,
        });

        if (!inQueue.has(v)) {
          queue.push(v);
          inQueue.add(v);
          nodeStates[v] = 'queued';
          relaxedCount[v] = (relaxedCount[v] || 0) + 1;

          steps.push({
            description: `节点 ${v} 不在队列中，将其入队并标记为黄色，当前其松弛更新次数为 ${relaxedCount[v]}。`,
            nodeStates: { ...nodeStates },
            edgeStates: { ...edgeStates },
            distances: cloneDistances(distances),
            parents: cloneParents(parents),
            datastructure: `队列 Q = [${queue.join(', ')}]`,
            highlightedLine: 8,
            activeComparison: null,
          });

          // If a node is relaxed >= N times, there is a negative cycle
          if (relaxedCount[v] >= n) {
            hasCycle = true;
            steps.push({
              description: `警告！节点 ${v} 的松弛次数已达到其顶点数 ${n}，表明图中存在可达的负权环回路！算法中止。`,
              nodeStates: { ...nodeStates },
              edgeStates: { ...edgeStates },
              distances: cloneDistances(distances),
              parents: cloneParents(parents),
              datastructure: `检测到负权环，异常退出`,
              highlightedLine: 9,
              activeComparison: null,
            });
            break;
          }
        } else {
          steps.push({
            description: `节点 ${v} 已经在队列中，无需重复入队，但其最短距离值已更新。`,
            nodeStates: { ...nodeStates },
            edgeStates: { ...edgeStates },
            distances: cloneDistances(distances),
            parents: cloneParents(parents),
            datastructure: `队列 Q = [${queue.join(', ')}]`,
            highlightedLine: 7,
            activeComparison: null,
          });
        }
      } else {
        edgeStates[edge.id] = 'idle';
        steps.push({
          description: `松弛不成功。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(distances),
          parents: cloneParents(parents),
          datastructure: `队列 Q = [${queue.join(', ')}]`,
          highlightedLine: 5,
          activeComparison: null,
        });
      }
    }

    if (hasCycle) break;

    nodeStates[u] = 'determined';

    // Show path edges
    edges.forEach(e => {
      const isPathEdge = (parents[e.to] === e.from && distances[e.to] !== Infinity) ||
                         (!e.directed && parents[e.from] === e.to && distances[e.from] !== Infinity);
      edgeStates[e.id] = isPathEdge ? 'path' : 'idle';
    });

    steps.push({
      description: `节点 ${u} 的当前邻居松弛完毕，出队操作结束，再次将其设为确定状态。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `队列 Q = [${queue.join(', ')}]`,
      highlightedLine: 3,
      activeComparison: null,
    });
  }

  if (!hasCycle) {
    steps.push({
      description: `队列为空，SPFA 算法顺利完成！已得出最短路径。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(distances),
      parents: cloneParents(parents),
      datastructure: `队列 Q = [] (正常结束)`,
      highlightedLine: 2,
      activeComparison: null,
    });
  }

  return steps;
}

// 4. A* STEP GENERATION
export function generateASteps(
  nodes: Node[],
  edges: Edge[],
  sourceId: string,
  targetId: string,
  heuristicType: 'Euclidean' | 'Manhattan' | 'Chebyshev'
): Step[] {
  const steps: Step[] = [];
  if (!sourceId || !targetId) return [];

  // Calculate coordinates-based heuristics for all nodes relative to Target Node
  const targetNode = nodes.find(n => n.id === targetId);
  if (!targetNode) return [];

  const h: Record<string, number> = {};
  nodes.forEach(node => {
    // scale coordinates slightly so the numbers are nice (say 1 unit = 40 pixels)
    const dx = Math.abs(node.x - targetNode.x) / 40;
    const dy = Math.abs(node.y - targetNode.y) / 40;

    let val = 0;
    if (heuristicType === 'Euclidean') {
      val = Math.sqrt(dx * dx + dy * dy);
    } else if (heuristicType === 'Manhattan') {
      val = dx + dy;
    } else { // Chebyshev
      val = Math.max(dx, dy);
    }
    h[node.id] = Math.round(val * 10) / 10; // keep 1 decimal place
    node.heuristicVal = h[node.id]; // save back onto node for rendering
  });

  const g: Record<string, number> = {};
  const f: Record<string, number> = {};
  const parents: Record<string, string | null> = {};
  const nodeStates: Record<string, NodeState> = {};
  const edgeStates: Record<string, EdgeState> = {};

  nodes.forEach(n => {
    g[n.id] = Infinity;
    f[n.id] = Infinity;
    parents[n.id] = null;
    nodeStates[n.id] = 'unvisited';
  });

  edges.forEach(e => {
    edgeStates[e.id] = 'idle';
  });

  g[sourceId] = 0;
  f[sourceId] = h[sourceId];
  nodeStates[sourceId] = 'queued';

  const pq: { id: string; f: number; g: number }[] = [{ id: sourceId, f: f[sourceId], g: 0 }];

  steps.push({
    description: `初始化：将起点距离值 g[${sourceId}] 设为 0。使用 ${heuristicType === 'Euclidean' ? '欧氏' : heuristicType === 'Manhattan' ? '曼哈顿' : '切比雪夫'}距离计算各节点到终点 ${targetId} 的启发估算值 h[v]。起点估价 f[${sourceId}] = g + h = 0 + ${h[sourceId]} = ${f[sourceId]}。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: cloneDistances(g), // Render distances as g-values
    parents: cloneParents(parents),
    datastructure: `优先队列 PQ = [(${sourceId}, f:${f[sourceId]})]`,
    highlightedLine: 0,
    activeComparison: null,
  });

  const processed = new Set<string>();
  let pathFound = false;

  while (pq.length > 0) {
    // Sort by f value
    pq.sort((a, b) => a.f - b.f);
    const curr = pq.shift()!;
    const u = curr.id;

    if (processed.has(u)) continue;

    if (u === targetId) {
      nodeStates[u] = 'determined';
      pathFound = true;

      // Show final shortest path
      edges.forEach(e => {
        const isPathEdge = (parents[e.to] === e.from && g[e.to] !== Infinity) ||
                           (!e.directed && parents[e.from] === e.to && g[e.from] !== Infinity);
        edgeStates[e.id] = isPathEdge ? 'path' : 'idle';
      });

      steps.push({
        description: `目标终点 ${targetId} 已出队！A* 算法成功提前终止，已经找到从 ${sourceId} 到 ${targetId} 的最短路径！`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(g),
        parents: cloneParents(parents),
        datastructure: `目标终点已找到！`,
        highlightedLine: 4,
        activeComparison: null,
      });
      break;
    }

    nodeStates[u] = 'processing';
    steps.push({
      description: `从优先队列中取出当前估估估价 f 最小的节点 ${u} (g=${g[u]}, h=${h[u]}, f=${f[u]}) 进行扩展。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(g),
      parents: cloneParents(parents),
      datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, f:${item.f})`).join(', ')}]`,
      highlightedLine: 3,
      activeComparison: null,
    });

    const outgoingEdges = edges.filter(e => {
      if (e.from === u) return true;
      if (!e.directed && e.to === u) return true;
      return false;
    });

    for (const edge of outgoingEdges) {
      const v = edge.from === u ? edge.to : edge.from;
      if (processed.has(v)) continue;

      edgeStates[edge.id] = 'examining';

      const gu = g[u];
      const w = edge.weight;
      const gv = g[v];
      const success = gu + w < gv;

      steps.push({
        description: `考察邻居 ${v}，检查是否可以更新到达其的距离 g：g[${u}] (${gu}) + 边权 (${w}) < g[${v}] (${gv === Infinity ? '∞' : gv})`,
        nodeStates: { ...nodeStates },
        edgeStates: { ...edgeStates },
        distances: cloneDistances(g),
        parents: cloneParents(parents),
        datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, f:${item.f})`).join(', ')}]`,
        highlightedLine: 6,
        activeComparison: { from: u, to: v, du: gu, w, dv: gv, success },
      });

      if (success) {
        g[v] = gu + w;
        f[v] = g[v] + h[v];
        parents[v] = u;
        nodeStates[v] = 'queued';
        edgeStates[edge.id] = 'relaxed_success';

        // Add to PQ
        pq.push({ id: v, f: f[v], g: g[v] });

        steps.push({
          description: `成功松弛！更新 g[${v}] = ${g[v]}，计算新的 f[${v}] = g + h = ${g[v]} + ${h[v]} = ${f[v]}。将节点 ${v} 加回优先队列。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(g),
          parents: cloneParents(parents),
          datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, f:${item.f})`).join(', ')}]`,
          highlightedLine: 7,
          activeComparison: null,
        });
      } else {
        edgeStates[edge.id] = 'idle';
        steps.push({
          description: `无法提供更优路径，不更新。`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: cloneDistances(g),
          parents: cloneParents(parents),
          datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, f:${item.f})`).join(', ')}]`,
          highlightedLine: 6,
          activeComparison: null,
        });
      }
    }

    nodeStates[u] = 'determined';
    processed.add(u);

    steps.push({
      description: `节点 ${u} 的所有出边扩展完毕，标记为已扩展状态。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(g),
      parents: cloneParents(parents),
      datastructure: `优先队列 PQ = [${pq.map(item => `(${item.id}, f:${item.f})`).join(', ')}]`,
      highlightedLine: 3,
      activeComparison: null,
    });
  }

  if (!pathFound) {
    steps.push({
      description: `优先队列为空，未找到从 ${sourceId} 到 ${targetId} 的可行路径！`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: cloneDistances(g),
      parents: cloneParents(parents),
      datastructure: `PQ = [] (路径不存在)`,
      highlightedLine: 2,
      activeComparison: null,
    });
  }

  return steps;
}

// 5. FLOYD-WARSHALL STEP GENERATION
export function generateFloydWarshallSteps(nodes: Node[], edges: Edge[]): Step[] {
  const steps: Step[] = [];
  const n = nodes.length;
  if (n === 0) return [];

  // Initialize Matrix with node pairs
  const matrix: Record<string, Record<string, number>> = {};
  const parents: Record<string, string | null> = {}; // Standard next-hop but for steps display let's do parents representation

  nodes.forEach(u => {
    matrix[u.id] = {};
    nodes.forEach(v => {
      if (u.id === v.id) {
        matrix[u.id][v.id] = 0;
      } else {
        matrix[u.id][v.id] = Infinity;
      }
    });
  });

  // Load actual weights
  edges.forEach(e => {
    const u = e.from;
    const v = e.to;
    if (matrix[u] && matrix[u][v] !== undefined) {
      matrix[u][v] = Math.min(matrix[u][v], e.weight);
    }
    if (!e.directed && matrix[v] && matrix[v][u] !== undefined) {
      matrix[v][u] = Math.min(matrix[v][u], e.weight);
    }
  });

  const nodeStates: Record<string, NodeState> = {};
  const edgeStates: Record<string, EdgeState> = {};
  nodes.forEach(node => { nodeStates[node.id] = 'unvisited'; });
  edges.forEach(edge => { edgeStates[edge.id] = 'idle'; });

  // Deep clone matrix
  const cloneMatrix = (m: Record<string, Record<string, number>>) => {
    const copy: Record<string, Record<string, number>> = {};
    Object.keys(m).forEach(k => {
      copy[k] = { ...m[k] };
    });
    return copy;
  };

  steps.push({
    description: `初始化：创建二维距离矩阵。对有直接相连边的主对角线和边赋值，其余无连接点对距离设为无穷大(∞)。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: {},
    parents: {},
    datastructure: `Floyd-Warshall 准备启动`,
    highlightedLine: 0,
    fwMatrix: cloneMatrix(matrix),
    activeComparison: null,
  });

  // Triple nested loop
  for (let kIdx = 0; kIdx < n; kIdx++) {
    const kNode = nodes[kIdx];
    const k = kNode.id;

    // Reset states for step visualization
    nodes.forEach(node => {
      nodeStates[node.id] = node.id === k ? 'processing' : 'unvisited';
    });

    steps.push({
      description: `【中转节点 K = ${k}】开始以节点 ${k} 为中转中心，尝试松弛所有节点对之间的距离。`,
      nodeStates: { ...nodeStates },
      edgeStates: { ...edgeStates },
      distances: {},
      parents: {},
      datastructure: `当前中转中心 (k): ${k}`,
      highlightedLine: 1,
      fwMatrix: cloneMatrix(matrix),
      activeComparison: null,
    });

    for (let iIdx = 0; iIdx < n; iIdx++) {
      const iNode = nodes[iIdx];
      const i = iNode.id;

      for (let jIdx = 0; jIdx < n; jIdx++) {
        const jNode = nodes[jIdx];
        const j = jNode.id;

        // Skip non-meaningful transits
        if (i === k || j === k || i === j) continue;

        const dik = matrix[i][k];
        const dkj = matrix[k][j];
        const dij = matrix[i][j];
        const success = dik + dkj < dij;

        // Highlight active nodes in this comparison
        nodeStates[i] = 'queued';
        nodeStates[j] = 'queued';

        steps.push({
          description: `中转节点 ${k}：检查点对 ${i} -> ${j}：dist[${i}][${k}] (${dik === Infinity ? '∞' : dik}) + dist[${k}][${j}] (${dkj === Infinity ? '∞' : dkj}) < dist[${i}][${j}] (${dij === Infinity ? '∞' : dij})`,
          nodeStates: { ...nodeStates },
          edgeStates: { ...edgeStates },
          distances: {},
          parents: {},
          datastructure: `检查中转: ${i} -> ${k} -> ${j}`,
          highlightedLine: 4,
          fwMatrix: cloneMatrix(matrix),
          activeComparison: { from: i, to: j, du: dik, w: dkj, dv: dij, success },
        });

        if (success) {
          matrix[i][j] = dik + dkj;
          steps.push({
            description: `更短路径达成！更新矩阵 dist[${i}][${j}] = ${matrix[i][j]}。`,
            nodeStates: { ...nodeStates },
            edgeStates: { ...edgeStates },
            distances: {},
            parents: {},
            datastructure: `矩阵单元格 [${i}][${j}] 已更新`,
            highlightedLine: 5,
            fwMatrix: cloneMatrix(matrix),
            activeComparison: null,
          });
        }

        // Restore state
        nodeStates[i] = 'unvisited';
        nodeStates[j] = 'unvisited';
        nodeStates[k] = 'processing';
      }
    }
  }

  steps.push({
    description: `Floyd-Warshall 算法顺利完成！所有点对之间的多源最短路径矩阵已最终确定。`,
    nodeStates: { ...nodeStates },
    edgeStates: { ...edgeStates },
    distances: {},
    parents: {},
    datastructure: `多源最短路径收敛完毕`,
    highlightedLine: 1,
    fwMatrix: cloneMatrix(matrix),
    activeComparison: null,
  });

  return steps;
}
