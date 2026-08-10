import React, { useState } from 'react';
import { Node, Edge, PresetGraph } from '../types';
import { Plus, Trash2, ArrowRight, FileText, Upload, HelpCircle, Code, Settings, AlertTriangle, FileJson, CheckCircle, Shuffle } from 'lucide-react';

interface DataConstructorProps {
  nodes: Node[];
  edges: Edge[];
  sourceId: string;
  targetId: string;
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  setSourceId: (id: string) => void;
  setTargetId: (id: string) => void;
  toolMode: 'select' | 'addNode' | 'addEdge' | 'delete';
  setToolMode: (mode: 'select' | 'addNode' | 'addEdge' | 'delete') => void;
  edgeWeightInput: number;
  setEdgeWeightInput: (w: number) => void;
  edgeDirectedInput: boolean;
  setEdgeDirectedInput: (d: boolean) => void;
  presets: PresetGraph[];
  loadPreset: (preset: PresetGraph) => void;
}

export default function DataConstructor({
  nodes,
  edges,
  sourceId,
  targetId,
  setNodes,
  setEdges,
  setSourceId,
  setTargetId,
  toolMode,
  setToolMode,
  edgeWeightInput,
  setEdgeWeightInput,
  edgeDirectedInput,
  setEdgeDirectedInput,
  presets,
  loadPreset,
}: DataConstructorProps) {
  const [csvText, setCsvText] = useState<string>('');
  const [jsonText, setJsonText] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'presets' | 'manual' | 'import'>('presets');
  const [validationMsg, setValidationMsg] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [randomNodeCount, setRandomNodeCount] = useState<number>(6);
  const [randomEdgeDirected, setRandomEdgeDirected] = useState<boolean>(true);

  // Parse CSV adjacency matrix
  const handleCsvImport = () => {
    try {
      if (!csvText.trim()) {
        throw new Error('请输入CSV内容');
      }

      const lines = csvText.trim().split('\n').map(l => l.split(',').map(cell => cell.trim()));
      if (lines.length < 2) {
        throw new Error('CSV行数不足，请提供完整的邻接矩阵（包含表头）');
      }

      const headers = lines[0].slice(1); // Node IDs
      if (headers.some(h => !h)) {
        throw new Error('表头中的节点名称不能为空');
      }

      // Generate nodes at default circular/grid positions
      const newNodes: Node[] = [];
      const centerX = 350;
      const centerY = 220;
      const radius = 150;

      headers.forEach((name, idx) => {
        const angle = (idx / headers.length) * 2 * Math.PI;
        newNodes.push({
          id: name,
          label: name,
          x: Math.round(centerX + radius * Math.cos(angle)),
          y: Math.round(centerY + radius * Math.sin(angle)),
        });
      });

      const newEdges: Edge[] = [];
      let edgeCounter = 1;

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i];
        const fromNode = row[0];
        if (!fromNode) continue;

        for (let j = 1; j < row.length; j++) {
          const valStr = row[j];
          if (!valStr || valStr === '-' || valStr === '0' || valStr === 'inf' || valStr === '∞') continue;

          const weight = parseFloat(valStr);
          if (isNaN(weight)) continue;

          const toNode = headers[j - 1];
          if (!toNode) continue;

          newEdges.push({
            id: `edge_${edgeCounter++}`,
            from: fromNode,
            to: toNode,
            weight: weight,
            directed: true, // Default to directed, user can toggle
          });
        }
      }

      setNodes(newNodes);
      setEdges(newEdges);

      // Set source/target defaults
      if (newNodes.length > 0) {
        setSourceId(newNodes[0].id);
        if (newNodes.length > 1) {
          setTargetId(newNodes[newNodes.length - 1].id);
        } else {
          setTargetId(newNodes[0].id);
        }
      }

      // Validation check
      runValidation(newNodes, newEdges);
    } catch (err: any) {
      setValidationMsg({ type: 'error', text: err.message });
    }
  };

  // Parse JSON adjacency list
  const handleJsonImport = () => {
    try {
      if (!jsonText.trim()) {
        throw new Error('请输入JSON内容');
      }

      const data = JSON.parse(jsonText);
      const nodeKeys = Object.keys(data);
      if (nodeKeys.length === 0) {
        throw new Error('JSON对象不能为空');
      }

      const newNodes: Node[] = [];
      const centerX = 350;
      const centerY = 220;
      const radius = 150;

      nodeKeys.forEach((name, idx) => {
        const angle = (idx / nodeKeys.length) * 2 * Math.PI;
        newNodes.push({
          id: name,
          label: name,
          x: Math.round(centerX + radius * Math.cos(angle)),
          y: Math.round(centerY + radius * Math.sin(angle)),
        });
      });

      const newEdges: Edge[] = [];
      let edgeCounter = 1;

      nodeKeys.forEach(fromNode => {
        const targets = data[fromNode];
        if (targets && typeof targets === 'object') {
          Object.keys(targets).forEach(toNode => {
            const weight = parseFloat(targets[toNode]);
            if (!isNaN(weight)) {
              newEdges.push({
                id: `edge_${edgeCounter++}`,
                from: fromNode,
                to: toNode,
                weight: weight,
                directed: true,
              });
            }
          });
        }
      });

      setNodes(newNodes);
      setEdges(newEdges);

      if (newNodes.length > 0) {
        setSourceId(newNodes[0].id);
        if (newNodes.length > 1) {
          setTargetId(newNodes[newNodes.length - 1].id);
        } else {
          setTargetId(newNodes[0].id);
        }
      }

      runValidation(newNodes, newEdges);
    } catch (err: any) {
      setValidationMsg({ type: 'error', text: `JSON 解析失败: ${err.message}` });
    }
  };

  // Run graph validations
  const runValidation = (ns: Node[], es: Edge[]) => {
    const nodeIds = ns.map(n => n.id);
    const isolated: string[] = [];
    let hasNegativeWeights = false;

    ns.forEach(node => {
      const hasConnection = es.some(e => e.from === node.id || e.to === node.id);
      if (!hasConnection) {
        isolated.push(node.id);
      }
    });

    es.forEach(e => {
      if (e.weight < 0) hasNegativeWeights = true;
    });

    if (isolated.length > 0 && hasNegativeWeights) {
      setValidationMsg({
        type: 'warning',
        text: `图导入成功！提示: 包含孤立节点 [${isolated.join(', ')}]，且检测到负权重边。部分最短路径算法（如 Dijkstra）在有负权边时可能无法正确工作。`,
      });
    } else if (isolated.length > 0) {
      setValidationMsg({
        type: 'warning',
        text: `图导入成功！提示: 包含孤立节点 [${isolated.join(', ')}]，可能会导致起点到该节点无通路。`,
      });
    } else if (hasNegativeWeights) {
      setValidationMsg({
        type: 'warning',
        text: `图导入成功！提示: 检测到负权重边。Dijkstra 算法不支持负权边，请在下方选择 Bellman-Ford 或 SPFA 算法求解。`,
      });
    } else {
      setValidationMsg({
        type: 'success',
        text: `图结构校验通过！共 ${ns.length} 个节点，${es.length} 条边。结构完整无孤立点。`,
      });
    }
  };

  const handleGenerateRandomTopology = () => {
    try {
      const count = randomNodeCount;
      if (count < 3 || count > 20) {
        throw new Error('节点数量建议在 3 到 20 之间');
      }

      const charStart = 'A'.charCodeAt(0);
      const newNodes: Node[] = [];
      const centerX = 330;
      const centerY = 210;
      const radius = 135;

      // 1. Create nodes in a circular layout
      for (let i = 0; i < count; i++) {
        const nodeId = i < 26 ? String.fromCharCode(charStart + i) : `N${i + 1}`;
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2; // Offset by -90deg so A is on top
        newNodes.push({
          id: nodeId,
          label: nodeId,
          x: Math.round(centerX + radius * Math.cos(angle)),
          y: Math.round(centerY + radius * Math.sin(angle)),
        });
      }

      // 2. Guaranteed path from first to last to ensure a solution exists
      const newEdges: Edge[] = [];
      let edgeCounter = 1;
      for (let i = 0; i < count - 1; i++) {
        const fromNode = newNodes[i].id;
        const toNode = newNodes[i + 1].id;
        const weight = Math.floor(Math.random() * 8) + 2; // weights 2 to 9
        newEdges.push({
          id: `edge_${edgeCounter++}`,
          from: fromNode,
          to: toNode,
          weight: weight,
          directed: randomEdgeDirected,
        });
      }

      // 3. Optional extra random shortcut edges for topological complexity
      const p = 0.4;
      for (let i = 0; i < count; i++) {
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          if (i + 1 === j) continue; // Skip already connected path edge

          // Out degree limit to keep it beautiful
          const existingOutCount = newEdges.filter(e => e.from === newNodes[i].id).length;
          if (existingOutCount >= 2) continue;

          if (Math.random() < p) {
            const fromNode = newNodes[i].id;
            const toNode = newNodes[j].id;

            // Check duplicate
            const isDuplicate = newEdges.some(e => 
              (e.from === fromNode && e.to === toNode) ||
              (!randomEdgeDirected && e.from === toNode && e.to === fromNode)
            );

            if (!isDuplicate) {
              const weight = Math.floor(Math.random() * 10) + 1; // weights 1 to 10
              newEdges.push({
                id: `edge_${edgeCounter++}`,
                from: fromNode,
                to: toNode,
                weight: weight,
                directed: randomEdgeDirected,
              });
            }
          }
        }
      }

      setNodes(newNodes);
      setEdges(newEdges);

      // Set source and target
      setSourceId(newNodes[0].id);
      setTargetId(newNodes[count - 1].id);

      runValidation(newNodes, newEdges);
    } catch (err: any) {
      setValidationMsg({ type: 'error', text: err.message });
    }
  };

  const loadCsvTemplate = () => {
    setCsvText(`,A,B,C,D\nA,0,4,2,-\nB,-,0,1,5\nC,-,-,0,2\nD,-,-,-,0`);
  };

  const loadJsonTemplate = () => {
    setJsonText(JSON.stringify({
      "A": { "B": 4, "C": 2 },
      "B": { "C": 1, "D": 5 },
      "C": { "D": 2 },
      "D": {}
    }, null, 2));
  };

  return (
    <div className="flex flex-col bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden shrink-0">
      {/* Top Flex Header Bar with integrated Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 bg-slate-50/50 px-4 py-3 gap-3">
        <div className="flex items-center gap-2.5">
          <div className="bg-blue-50 p-1.5 rounded-lg text-blue-600">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              数据集成与图构建
            </h2>
            <p className="text-[10px] text-slate-400">
              配置图节点、边与权重，或快速导入 CSV 与 JSON 邻接数据
            </p>
          </div>
        </div>

        {/* Integrated Horizontal Tab Switches */}
        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/60 text-xs font-semibold max-w-md">
          <button
            onClick={() => setActiveTab('presets')}
            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
              activeTab === 'presets'
                ? 'bg-white text-blue-700 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            经典预设与随机生成
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-white text-blue-700 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            手动建图模式
          </button>
          <button
            onClick={() => setActiveTab('import')}
            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
              activeTab === 'import'
                ? 'bg-white text-blue-700 shadow-2xs font-bold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            结构化数据导入
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-4 bg-white">
        {activeTab === 'presets' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Column: Preset Templates */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">经典图结构模板</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {presets.map((p, index) => (
                  <button
                    key={index}
                    onClick={() => loadPreset(p)}
                    className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-600 hover:shadow-sm transition-all bg-slate-50/50 hover:bg-white group flex flex-col justify-between"
                  >
                    <div className="flex justify-between items-start gap-1 w-full">
                      <span className="font-semibold text-xs text-slate-800 group-hover:text-blue-600 leading-snug">{p.name}</span>
                      <span className="text-[10px] bg-slate-200/60 px-1.5 py-0.5 rounded text-slate-500 shrink-0">
                        点:{p.nodes.length} 边:{p.edges.length}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-1 leading-relaxed">
                      {p.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column: Random Generator */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between gap-2">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Shuffle className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">网络拓扑随机生成器</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  设定节点数量，快速生成符合连通性且包含替代捷径与随机权值的网络。
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-2.5 rounded-lg border border-slate-100">
                  <div className="flex flex-col justify-center">
                    <div className="flex justify-between items-center text-xs text-slate-600 mb-1">
                      <span>生成点数:</span>
                      <span className="font-bold text-blue-600 font-mono text-xs">{randomNodeCount} 点</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="15"
                      step="1"
                      value={randomNodeCount}
                      onChange={(e) => setRandomNodeCount(Number(e.target.value))}
                      className="w-full h-1 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 mt-0.5">
                      <span>3 点</span>
                      <span>15 点</span>
                    </div>
                  </div>

                  <div className="flex flex-col justify-center">
                    <span className="text-xs text-slate-600 mb-1">连线类型:</span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="radio"
                          name="random_directed"
                          checked={randomEdgeDirected}
                          onChange={() => setRandomEdgeDirected(true)}
                          className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500"
                        />
                        有向图
                      </label>
                      <label className="inline-flex items-center gap-1 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="radio"
                          name="random_directed"
                          checked={!randomEdgeDirected}
                          onChange={() => setRandomEdgeDirected(false)}
                          className="w-3.5 h-3.5 text-blue-600 focus:ring-blue-500"
                        />
                        无向图
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <button
                onClick={handleGenerateRandomTopology}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                一键生成随机网络图
              </button>
            </div>
          </div>
        )}

        {activeTab === 'manual' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Column 1: Tool Mode Buttons */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">画布工具模式</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setToolMode('select')}
                  className={`flex items-center justify-center gap-1.5 p-2 rounded border text-xs font-medium transition-all cursor-pointer ${
                    toolMode === 'select'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-bold'
                      : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  <ArrowRight className="w-3.5 h-3.5 rotate-45" />
                  选择与移动
                </button>
                <button
                  onClick={() => setToolMode('addNode')}
                  className={`flex items-center justify-center gap-1.5 p-2 rounded border text-xs font-medium transition-all cursor-pointer ${
                    toolMode === 'addNode'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-bold'
                      : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  新增节点
                </button>
                <button
                  onClick={() => setToolMode('addEdge')}
                  className={`flex items-center justify-center gap-1.5 p-2 rounded border text-xs font-medium transition-all col-span-2 cursor-pointer ${
                    toolMode === 'addEdge'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-bold'
                      : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  新增连线 (连结边属性)
                </button>
                <button
                  onClick={() => setToolMode('delete')}
                  className={`flex items-center justify-center gap-1.5 p-2 rounded border text-xs font-medium transition-all col-span-2 cursor-pointer ${
                    toolMode === 'delete'
                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 font-bold'
                      : 'border-slate-200 text-slate-600 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  删除元素 (点/边)
                </button>
              </div>
            </div>

            {/* Column 2: Edge Properties */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between">
              <span className="text-xs font-bold text-slate-700 block mb-1">连线边默认属性设置</span>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">默认边权 (Weight):</span>
                  <input
                    type="number"
                    value={edgeWeightInput}
                    onChange={(e) => setEdgeWeightInput(Number(e.target.value))}
                    className="w-20 text-xs p-1 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white font-mono text-center font-bold"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">是否为有向边 (Directed):</span>
                  <input
                    type="checkbox"
                    checked={edgeDirectedInput}
                    onChange={(e) => setEdgeDirectedInput(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                提示: 输入负数边权(如 -2)可测试 SPFA 或 Bellman-Ford 负边松弛及负权环诊断。
              </p>
            </div>

            {/* Column 3: Manual Guide (Instructions) */}
            <div className="text-xs text-slate-500 space-y-1 bg-slate-50/50 p-2.5 rounded-xl border border-slate-150 overflow-y-auto max-h-[140px] scrollbar-thin">
              <div className="flex items-center gap-1.5 font-bold text-slate-700 mb-0.5">
                <HelpCircle className="w-3.5 h-3.5 text-blue-500" />
                画布交互手势说明
              </div>
              <p className="leading-relaxed text-[11px]">• <strong>新增点:</strong> 切换到“新增节点”模式，在画布空白处点击鼠标。</p>
              <p className="leading-relaxed text-[11px]">• <strong>移动点:</strong> 切换到“选择与移动”模式，按住节点不放并拖拽。</p>
              <p className="leading-relaxed text-[11px]">• <strong>新增边:</strong> 切换到“新增连线”，先点击起点，再点击终点。</p>
              <p className="leading-relaxed text-[11px]">• <strong>起点/终点:</strong> 在任何模式下，<strong>双击</strong>某个节点可将其设为起点（绿），双击另一个设为终点（红）。</p>
            </div>
          </div>
        )}

        {activeTab === 'import' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: CSV Import */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                    CSV 邻接矩阵导入 (CSV Matrix)
                  </span>
                  <button
                    onClick={loadCsvTemplate}
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    加载标准模板
                  </button>
                </div>
                <textarea
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="例如：&#10;,A,B,C&#10;A,0,4,2&#10;B,-,0,1&#10;C,-,-,0"
                  rows={3}
                  className="w-full text-xs font-mono p-1.5 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white"
                />
              </div>
              <button
                onClick={handleCsvImport}
                className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                解析并导入 CSV 矩阵
              </button>
            </div>

            {/* Right: JSON Import */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                    JSON 邻接表导入 (Adjacency List)
                  </span>
                  <button
                    onClick={loadJsonTemplate}
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    加载标准模板
                  </button>
                </div>
                <textarea
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='例如：&#10;{&#10;  "A": { "B": 4, "C": 2 },&#10;  "B": { "C": 1 },&#10;  "C": {}&#10;}'
                  rows={3}
                  className="w-full text-xs font-mono p-1.5 border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white"
                />
              </div>
              <button
                onClick={handleJsonImport}
                className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                解析并导入 JSON 邻接表
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Validation Panel */}
      {validationMsg && (
        <div className={`p-2.5 border-t ${
          validationMsg.type === 'success'
            ? 'bg-emerald-50/60 border-emerald-100 text-emerald-800'
            : validationMsg.type === 'warning'
            ? 'bg-amber-50/60 border-amber-100 text-amber-800'
            : 'bg-rose-50/60 border-rose-100 text-rose-800'
        } transition-all`}>
          <div className="flex gap-2 items-start">
            {validationMsg.type === 'success' && <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />}
            {validationMsg.type === 'warning' && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />}
            {validationMsg.type === 'error' && <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />}
            <div className="text-xs flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-2 justify-between">
              <div className="flex gap-1.5 items-center">
                <span className="font-bold">
                  {validationMsg.type === 'success' ? '结构验证通过' : validationMsg.type === 'warning' ? '结构检验提示' : '结构解析出错'}:
                </span>
                <span className="opacity-90">{validationMsg.text}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
