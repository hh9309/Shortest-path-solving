import React, { useEffect, useRef, useState } from 'react';
import { AlgorithmType, Step, Node } from '../types';
import { 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  RotateCcw, 
  AlertCircle, 
  Sparkles,
  Terminal,
  Activity,
  Code,
  ListTodo,
  History
} from 'lucide-react';

interface StepSolverProps {
  algorithm: AlgorithmType;
  setAlgorithm: (alg: AlgorithmType) => void;
  heuristicType: 'Euclidean' | 'Manhattan' | 'Chebyshev';
  setHeuristicType: (type: 'Euclidean' | 'Manhattan' | 'Chebyshev') => void;
  steps: Step[];
  currentStepIndex: number;
  setCurrentStepIndex: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  playbackSpeed: number; // Interval ms
  setPlaybackSpeed: (speed: number) => void;
  generateSteps: () => void;
  nodes: Node[];
}

export default function StepSolver({
  algorithm,
  setAlgorithm,
  heuristicType,
  setHeuristicType,
  steps,
  currentStepIndex,
  setCurrentStepIndex,
  isPlaying,
  setIsPlaying,
  playbackSpeed,
  setPlaybackSpeed,
  generateSteps,
  nodes,
}: StepSolverProps) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [leftPanelTab, setLeftPanelTab] = useState<'log' | 'pseudocode'>('log');
  const logHistoryRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll chronological log history to bottom on step changes
  useEffect(() => {
    if (logHistoryRef.current) {
      logHistoryRef.current.scrollTop = logHistoryRef.current.scrollHeight;
    }
  }, [currentStepIndex, leftPanelTab, steps]);

  // Auto-play steps
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setCurrentStepIndex(prev => {
          if (prev < steps.length - 1) {
            return prev + 1;
          } else {
            setIsPlaying(false);
            return prev;
          }
        });
      }, playbackSpeed);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isPlaying, steps.length, playbackSpeed, setCurrentStepIndex, setIsPlaying]);

  const handlePlayPause = () => {
    if (steps.length === 0) {
      generateSteps();
    }
    setIsPlaying(!isPlaying);
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    } else if (steps.length === 0) {
      generateSteps();
    }
  };

  const handleStepBackward = () => {
    setIsPlaying(false);
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
  };

  // Real complete, executable TypeScript implementations of the shortest path algorithms
  const pseudocodes: Record<AlgorithmType, string[]> = {
    Dijkstra: [
      '// 1. 初始化距离数组与优先队列',
      'const dist: Record<string, number> = {};',
      'nodes.forEach(n => dist[n.id] = Infinity);',
      'dist[source] = 0;',
      'const pq = [{ id: source, dist: 0 }];',
      '// 2. 迭代松弛邻居，直至队列为空',
      'while (pq.length > 0) {',
      '  pq.sort((a, b) => a.dist - b.dist);',
      '  const { id: u } = pq.shift()!;',
      '  if (visited.has(u)) continue;',
      '  visited.add(u);',
      '  // 3. 对每一条邻接边进行松弛判定',
      '  for (const edge of outgoingEdges(u)) {',
      '    const v = edge.to;',
      '    if (dist[u] + edge.weight < dist[v]) {',
      '      dist[v] = dist[u] + edge.weight;',
      '      parent[v] = u;',
      '      pq.push({ id: v, dist: dist[v] });',
      '    }',
      '  }',
      '}'
    ],
    'Bellman-Ford': [
      '// 1. 初始化最短距离表 D[v]',
      'const dist: Record<string, number> = {};',
      'nodes.forEach(n => dist[n.id] = Infinity);',
      'dist[source] = 0;',
      '// 2. 执行 N-1 轮全局松弛，遍历所有边',
      'for (let i = 1; i < nodes.length; i++) {',
      '  let changed = false;',
      '  for (const edge of edges) {',
      '    const { from: u, to: v, weight: w } = edge;',
      '    if (dist[u] !== Infinity && dist[u] + w < dist[v]) {',
      '      dist[v] = dist[u] + w;',
      '      parent[v] = u;',
      '      changed = true;',
      '    }',
      '  }',
      '  if (!changed) break; // 提前收敛',
      '}',
      '// 3. 第 N 轮检测是否存在负权环',
      'for (const edge of edges) {',
      '  if (dist[edge.from] + edge.weight < dist[edge.to]) {',
      '    throw new Error("检测到可达的负权环回路！");',
      '  }',
      '}'
    ],
    SPFA: [
      '// 1. 队列与在队标记初始化',
      'const dist: Record<string, number> = {};',
      'nodes.forEach(n => dist[n.id] = Infinity);',
      'dist[source] = 0;',
      'const queue = [source];',
      'const inQueue = new Set([source]);',
      '// 2. 循环松弛直到队列为空',
      'while (queue.length > 0) {',
      '  const u = queue.shift()!;',
      '  inQueue.delete(u);',
      '  // 3. 遍历 u 的出边并执行松弛公式',
      '  for (const edge of outgoingEdges(u)) {',
      '    const v = edge.to;',
      '    if (dist[u] + edge.weight < dist[v]) {',
      '      dist[v] = dist[u] + edge.weight;',
      '      parent[v] = u;',
      '      if (!inQueue.has(v)) {',
      '        queue.push(v);',
      '        inQueue.add(v);',
      '        relaxedCount[v]++;',
      '        if (relaxedCount[v] >= N) throw new Error("负权环");',
      '      }',
      '    }',
      '  }',
      '}'
    ],
    'A*': [
      '// 1. 初始化 g 值，并计算估估值 f(v) = g(v) + h(v)',
      'const g: Record<string, number> = {};',
      'nodes.forEach(n => g[n.id] = Infinity);',
      'g[source] = 0;',
      'const pq = [{ id: source, f: h[source], g: 0 }];',
      '// 2. 优先队列贪心扩展 f 值最小的节点',
      'while (pq.length > 0) {',
      '  pq.sort((a, b) => a.f - b.f);',
      '  const { id: u } = pq.shift()!;',
      '  if (u === target) break; // 提前找到终点并终止',
      '  // 3. 松弛并重新结算估算函数',
      '  for (const edge of outgoingEdges(u)) {',
      '    const v = edge.to;',
      '    if (g[u] + edge.weight < g[v]) {',
      '      g[v] = g[u] + edge.weight;',
      '      parent[v] = u;',
      '      pq.push({ id: v, f: g[v] + h[v], g: g[v] });',
      '    }',
      '  }',
      '}'
    ],
    'Floyd-Warshall': [
      '// 1. 初始化 2D 邻接距离矩阵',
      'const dist: Record<string, Record<string, number>> = {};',
      'nodes.forEach(u => {',
      '  dist[u.id] = {};',
      '  nodes.forEach(v => dist[u.id][v.id] = u.id === v.id ? 0 : Infinity);',
      '});',
      'edges.forEach(e => dist[e.from][e.to] = e.weight);',
      '// 2. 三重嵌套循环松弛 (K: 中转站, I: 源点, J: 终点)',
      'for (const k of nodes) {',
      '  for (const i of nodes) {',
      '    for (const j of nodes) {',
      '      const cost = dist[i.id][k.id] + dist[k.id][j.id];',
      '      if (cost < dist[i.id][j.id]) {',
      '        dist[i.id][j.id] = cost;',
      '      }',
      '    }',
      '  }',
      '}'
    ],
  };

  const getStepChanges = (idx: number) => {
    if (idx < 0 || idx >= steps.length) return [];
    const curr = steps[idx];
    const prev = idx > 0 ? steps[idx - 1] : null;
    const changes: { type: 'info' | 'success' | 'warning' | 'state' | 'ds'; text: string }[] = [];

    const nodeStateLabel = (s: string) => {
      switch (s) {
        case 'unvisited': return '未访问 (Unvisited)';
        case 'queued': return '待访问/已入队 (Queued)';
        case 'processing': return '探索中 (Processing)';
        case 'determined': return '已确定最短路径 (Determined)';
        default: return s;
      }
    };

    // 1. Core action
    changes.push({
      type: 'info',
      text: curr.description
    });

    // 2. Data structure info
    changes.push({
      type: 'ds',
      text: `核心数据结构: ${curr.datastructure}`
    });

    if (!prev) {
      changes.push({
        type: 'state',
        text: '初始化：起点的最短距离 D[起点] 设为 0，其余节点最短距离设为正无穷 (∞)。'
      });
      return changes;
    }

    // 3. Distance changes
    Object.keys(curr.distances).forEach(nodeId => {
      const curDist = curr.distances[nodeId];
      const prevDist = prev.distances[nodeId];
      if (curDist !== prevDist) {
        changes.push({
          type: 'success',
          text: `最短路径更新：节点 ${nodeId} 的最短距离由 ${prevDist === Infinity ? '∞' : prevDist} ➔ 缩减为 ${curDist === Infinity ? '∞' : curDist}`
        });
      }
    });

    // 4. Parent pointer changes
    Object.keys(curr.parents).forEach(nodeId => {
      const curP = curr.parents[nodeId];
      const prevP = prev.parents[nodeId];
      if (curP !== prevP) {
        changes.push({
          type: 'state',
          text: `最优路径树父级变更：节点 ${nodeId} 的前驱指向由 [${prevP || '无'}] ➔ 更新为 [${curP || '无'}]`
        });
      }
    });

    // 5. Node state changes
    Object.keys(curr.nodeStates).forEach(nodeId => {
      const curS = curr.nodeStates[nodeId];
      const prevS = prev.nodeStates[nodeId];
      if (curS !== prevS) {
        changes.push({
          type: 'state',
          text: `拓扑状态转换：节点 ${nodeId} 转变为 [${nodeStateLabel(curS)}] 状态 (原为 [${nodeStateLabel(prevS)}])`
        });
      }
    });

    // 6. Active formula comparison
    if (curr.activeComparison) {
      const { from, to, du, w, dv, success } = curr.activeComparison;
      changes.push({
        type: success ? 'success' : 'warning',
        text: `边权松弛公式判定：D[${from}](${du}) + w(${w}) < D[${to}](${dv === Infinity ? '∞' : dv}) ? (${du + w} < ${dv === Infinity ? '∞' : dv}) ➔ 结果: ${success ? '✅ 松弛成功，更新最短路径！' : '❌ 松弛失败，跳过更新'}`
      });
    }

    return changes;
  };

  const activeStep: Step | null = steps[currentStepIndex] || null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col space-y-4">
      {/* Top Controller Header */}
      <div className="flex flex-col md:flex-row gap-3 justify-between items-start md:items-center border-b border-slate-100 pb-3 shrink-0">
        <div className="flex items-center gap-3">
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">选择最短路径算法</label>
            <select
              value={algorithm}
              onChange={(e) => {
                setAlgorithm(e.target.value as AlgorithmType);
                setIsPlaying(false);
                setCurrentStepIndex(0);
              }}
              className="text-xs font-semibold p-1.5 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white text-slate-800"
            >
              <option value="Dijkstra">Dijkstra 堆优化算法</option>
              <option value="Bellman-Ford">Bellman-Ford 算法 (可负权)</option>
              <option value="SPFA">SPFA 队列算法 (高效负权)</option>
              <option value="A*">A* 启发式搜索算法 (最优导航)</option>
              <option value="Floyd-Warshall">Floyd-Warshall 多源全局算法</option>
            </select>
          </div>

          {algorithm === 'A*' && (
            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">启发式函数 h(v)</label>
              <select
                value={heuristicType}
                onChange={(e) => {
                  setHeuristicType(e.target.value as any);
                  setIsPlaying(false);
                  setCurrentStepIndex(0);
                }}
                className="text-xs font-semibold p-1.5 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white text-slate-800"
              >
                <option value="Euclidean">欧氏几何距离 (Euclidean)</option>
                <option value="Manhattan">曼哈顿棋盘距离 (Manhattan)</option>
                <option value="Chebyshev">切比雪夫对角距离 (Chebyshev)</option>
              </select>
            </div>
          )}
        </div>

        {/* Micro-step control bar */}
        <div className="flex items-center gap-3">
          {/* Controls */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200/55">
            <button
              onClick={handleReset}
              disabled={steps.length === 0}
              className="p-1.5 rounded hover:bg-white text-slate-600 disabled:opacity-40 transition-all"
              title="重置到初始状态"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={handleStepBackward}
              disabled={currentStepIndex === 0 || steps.length === 0}
              className="p-1.5 rounded hover:bg-white text-slate-600 disabled:opacity-40 transition-all"
              title="后退一步"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={handlePlayPause}
              className="p-1.5 rounded bg-blue-600 text-white hover:bg-blue-700 transition-all flex items-center gap-1 px-3 text-xs font-semibold shadow"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
              {isPlaying ? '暂停' : '播放'}
            </button>
            <button
              onClick={handleStepForward}
              disabled={currentStepIndex === steps.length - 1 && steps.length > 0}
              className="p-1.5 rounded hover:bg-white text-slate-600 disabled:opacity-40 transition-all"
              title="前进一步"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* Speed slider */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">速度:</span>
            <input
              type="range"
              min="200"
              max="2000"
              step="100"
              value={2200 - playbackSpeed} // reverse so higher is faster
              onChange={(e) => setPlaybackSpeed(2200 - Number(e.target.value))}
              className="w-20 accent-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Scrubber slider info */}
      {steps.length > 0 && (
        <div className="flex items-center gap-3 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100 shrink-0">
          <span className="text-xs font-mono font-bold text-slate-700">
            步骤 {currentStepIndex + 1} / {steps.length}
          </span>
          <input
            type="range"
            min="0"
            max={steps.length - 1}
            value={currentStepIndex}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentStepIndex(Number(e.target.value));
            }}
            className="flex-1 accent-blue-600 h-1 rounded cursor-pointer"
          />
        </div>
      )}

      {/* Left-Right Dual Layout: Pseudocode & Data structures */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Column: Log and Pseudocode Tabbed Container */}
        <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col bg-white shadow-sm">
          {/* Header with Tabs */}
          <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-200 flex justify-between items-center shrink-0">
            <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              {algorithm} 算法单步执行跟踪
            </span>
            <div className="flex bg-slate-200/70 p-0.5 rounded-md text-[11px] gap-0.5 shrink-0">
              <button
                onClick={() => setLeftPanelTab('log')}
                className={`px-2 py-0.5 rounded font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  leftPanelTab === 'log'
                    ? 'bg-white text-blue-700 shadow-3xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Terminal className="w-2.5 h-2.5 text-blue-600" />
                状态变更日志
              </button>
              <button
                onClick={() => setLeftPanelTab('pseudocode')}
                className={`px-2 py-0.5 rounded font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  leftPanelTab === 'pseudocode'
                    ? 'bg-white text-blue-700 shadow-3xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Code className="w-2.5 h-2.5 text-indigo-600" />
                标准算法伪代码
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[220px] overflow-hidden flex flex-col">
            {leftPanelTab === 'pseudocode' ? (
              <div className="p-3 font-mono text-xs leading-relaxed overflow-y-auto h-[220px] text-slate-600">
                {pseudocodes[algorithm].map((line, idx) => {
                  const isHighlit = activeStep && activeStep.highlightedLine === idx;
                  return (
                    <div
                      key={idx}
                      className={`px-2 py-0.5 rounded transition-all duration-150 ${
                        isHighlit
                          ? 'bg-blue-50 text-blue-700 font-semibold border-l-2 border-blue-600 pl-1.5'
                          : 'text-slate-400 opacity-80'
                      }`}
                    >
                      {line}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col h-[220px] divide-y divide-slate-100 overflow-hidden">
                {/* 1. Precise Atomic Changes of current step */}
                <div className="flex-1 overflow-y-auto p-3 space-y-2 select-text text-left scrollbar-thin">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    <Activity className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
                    当前步骤状态微观变更 (Micro-State Changes)
                  </div>
                  {activeStep ? (
                    getStepChanges(currentStepIndex).map((change, cIdx) => {
                      let badgeBg = 'bg-slate-100 text-slate-700 border-slate-200';
                      let dotColor = 'bg-slate-400';
                      if (change.type === 'info') {
                        badgeBg = 'bg-blue-50/70 text-blue-800 border-blue-100';
                        dotColor = 'bg-blue-500';
                      } else if (change.type === 'success') {
                        badgeBg = 'bg-emerald-50 text-emerald-800 border-emerald-100';
                        dotColor = 'bg-emerald-500';
                      } else if (change.type === 'warning') {
                        badgeBg = 'bg-amber-50 text-amber-800 border-amber-100';
                        dotColor = 'bg-amber-500';
                      } else if (change.type === 'state') {
                        badgeBg = 'bg-purple-50 text-purple-800 border-purple-100';
                        dotColor = 'bg-purple-500';
                      } else if (change.type === 'ds') {
                        badgeBg = 'bg-slate-50 text-slate-700 border-slate-150 font-mono';
                        dotColor = 'bg-slate-500';
                      }

                      return (
                        <div
                          key={cIdx}
                          className={`p-2 rounded-lg border text-xs leading-relaxed flex items-start gap-2 ${badgeBg}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${dotColor}`} />
                          <span className="font-medium">{change.text}</span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-6 text-slate-400 text-xs font-medium">
                      点击上方“播放”或“前进一步”开始查看微观状态更变。
                    </div>
                  )}
                </div>

                {/* 2. Chronological History Output */}
                <div className="h-[95px] bg-slate-950 p-2.5 font-mono text-xs text-slate-300 flex flex-col overflow-hidden shrink-0">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-1 text-xs text-slate-500 shrink-0 uppercase font-bold tracking-wider">
                    <span className="flex items-center gap-1">
                      <Terminal className="w-3 h-3 text-emerald-400 animate-pulse" />
                      算法计算历史轨迹 (Chronological Trace)
                    </span>
                    <span>Step {currentStepIndex + 1}/{steps.length || 1}</span>
                  </div>
                  <div 
                    ref={logHistoryRef}
                    className="flex-1 overflow-y-auto space-y-1 scrollbar-thin text-left select-text"
                  >
                    {steps.length > 0 ? (
                      steps.slice(0, currentStepIndex + 1).map((step, sIdx) => (
                        <div key={sIdx} className="leading-relaxed">
                          <span className="text-blue-400 font-bold">[{sIdx + 1}]</span>{' '}
                          <span className={sIdx === currentStepIndex ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                            {step.description}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-600 italic">$ 沙盒准备就绪。等待运行单步寻路...</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Dynamic state and active comparison */}
        <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col bg-slate-50/30">
          <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-200 flex justify-between items-center">
            <span className="text-xs font-mono text-slate-500 uppercase tracking-wider">
              当前计算微观状态机 (Live State Twin)
            </span>
          </div>

          <div className="p-3 flex-1 overflow-y-auto h-[200px] space-y-3 text-xs">
            {/* Step explanation */}
            {activeStep ? (
              <div className="bg-white p-2.5 rounded border border-slate-200 shadow-sm flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 animate-pulse" />
                <p className="font-sans font-medium text-slate-700 leading-relaxed text-xs">
                  {activeStep.description}
                </p>
              </div>
            ) : (
              <div className="p-4 text-center text-slate-400 text-xs font-sans h-full flex items-center justify-center">
                点击上方“播放”或“前进一步”开始微观单步追踪...
              </div>
            )}

            {activeStep && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Global distances */}
                {algorithm !== 'Floyd-Warshall' && (
                  <div className="bg-white p-2.5 rounded border border-slate-150 shadow-sm">
                    <span className="text-xs font-semibold text-slate-400 block mb-1.5 uppercase tracking-wider">
                      全局距离数组 D[v] {algorithm === 'A*' ? '(g-value)' : ''}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {Object.keys(activeStep.distances).map(nodeId => {
                        const dist = activeStep.distances[nodeId];
                        return (
                          <div
                            key={nodeId}
                            className="p-1 rounded bg-slate-50 text-center font-mono border border-slate-100 text-xs"
                          >
                            <span className="font-semibold text-slate-400 block text-[10px]">{nodeId}</span>
                            <span className="text-slate-800 font-bold">{dist === Infinity ? '∞' : dist}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Data Structure Detail */}
                <div className="bg-white p-2.5 rounded border border-slate-150 shadow-sm">
                  <span className="text-xs font-semibold text-slate-400 block mb-1.5 uppercase tracking-wider">
                    核心数据结构 / 循环轮数
                  </span>
                  <div className="p-2 bg-slate-900 rounded text-emerald-400 font-mono text-xs leading-relaxed min-h-[46px] flex items-center justify-center text-center">
                    {activeStep.datastructure}
                  </div>
                </div>

                {/* Numerical comparison detail D[u] + w < D[v] */}
                {activeStep.activeComparison && (
                  <div className="col-span-1 md:col-span-2 bg-blue-50/60 border border-blue-100 p-2.5 rounded-lg flex flex-col space-y-1 shadow-sm">
                    <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
                      边权松弛微观对比 (Edge Relaxation Formula)
                    </span>
                    <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-800 pt-1">
                      <span>D[{activeStep.activeComparison.from}]</span>
                      <span className="text-blue-500">({activeStep.activeComparison.du})</span>
                      <span>+</span>
                      <span>w</span>
                      <span className="text-amber-600">({activeStep.activeComparison.w})</span>
                      <span>&lt;</span>
                      <span>D[{activeStep.activeComparison.to}]</span>
                      <span className="text-slate-500">({activeStep.activeComparison.dv === Infinity ? '∞' : activeStep.activeComparison.dv})</span>
                    </div>
                    <div className="text-xs font-medium text-slate-500 pt-1 flex items-center gap-1">
                      <span>执行结果：</span>
                      <span className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                        activeStep.activeComparison.success
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}>
                        {activeStep.activeComparison.success ? '成功松弛 (Success)' : '不需松弛 (Skipped)'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Floyd-Warshall Matrix Specific Rendering */}
                {algorithm === 'Floyd-Warshall' && activeStep.fwMatrix && (
                  <div className="col-span-1 md:col-span-2 bg-white p-2 rounded border border-slate-150 shadow-sm">
                    <span className="text-xs font-semibold text-slate-400 block mb-1.5 uppercase tracking-wider">
                      当前 2D 邻接距离矩阵 dist[i][j]
                    </span>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50">
                            <th className="p-1 font-semibold text-slate-400">i \ j</th>
                            {Object.keys(activeStep.fwMatrix).map(k => (
                              <th key={k} className="p-1 font-semibold text-slate-800 text-center">{k}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {Object.keys(activeStep.fwMatrix).map(rowKey => (
                            <tr key={rowKey} className="border-b border-slate-100 hover:bg-slate-50/50">
                              <td className="p-1 font-semibold text-slate-800 bg-slate-50">{rowKey}</td>
                              {Object.keys(activeStep.fwMatrix![rowKey]).map(colKey => {
                                const val = activeStep.fwMatrix![rowKey][colKey];
                                const isSrcDestPair = activeStep.activeComparison &&
                                  activeStep.activeComparison.from === rowKey &&
                                  activeStep.activeComparison.to === colKey;

                                return (
                                  <td
                                    key={colKey}
                                    className={`p-1 text-center font-bold text-slate-800 ${
                                      isSrcDestPair
                                        ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                        : ''
                                    }`}
                                  >
                                    {val === Infinity ? '∞' : val}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
