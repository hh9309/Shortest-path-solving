import React, { useState, useEffect } from 'react';
import { Node, Edge, AlgorithmType, Step, PresetGraph, NodeState, EdgeState } from './types';
import DataConstructor from './components/DataConstructor';
import CentralVisualizer from './components/CentralVisualizer';
import StepSolver from './components/StepSolver';
import AIInsightPanel from './components/AIInsightPanel';
import PythonVerifierPanel from './components/PythonVerifierPanel';
import KnowledgeGuide from './components/KnowledgeGuide';
import ReportPreviewModal from './components/ReportPreviewModal';
import {
  generateDijkstraSteps,
  generateBellmanFordSteps,
  generateSPFASteps,
  generateASteps,
  generateFloydWarshallSteps,
} from './utils/algorithms';
import { Network, Sparkles, GraduationCap, FileDown, Trash2, HelpCircle, RefreshCcw } from 'lucide-react';

// Preset Graphs definition
const PRESETS: PresetGraph[] = [
  {
    name: '经典正权网状图 (Dijkstra 完美求解)',
    description: '标准全正数权值的连通图。Dijkstra 和 A* 算法的最优运作环境，松弛方向明确，没有冗余回路。',
    nodes: [
      { id: 'A', label: 'A', x: 100, y: 220 },
      { id: 'B', label: 'B', x: 260, y: 120 },
      { id: 'C', label: 'C', x: 260, y: 320 },
      { id: 'D', label: 'D', x: 440, y: 120 },
      { id: 'E', label: 'E', x: 440, y: 320 },
      { id: 'F', label: 'F', x: 600, y: 220 },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 4, directed: true },
      { id: 'e2', from: 'A', to: 'C', weight: 2, directed: true },
      { id: 'e3', from: 'B', to: 'C', weight: 1, directed: true },
      { id: 'e4', from: 'B', to: 'D', weight: 5, directed: true },
      { id: 'e5', from: 'C', to: 'D', weight: 8, directed: true },
      { id: 'e6', from: 'C', to: 'E', weight: 10, directed: true },
      { id: 'e7', from: 'D', to: 'E', weight: 2, directed: true },
      { id: 'e8', from: 'D', to: 'F', weight: 3, directed: true },
      { id: 'e9', from: 'E', to: 'F', weight: 5, directed: true },
    ],
    sourceId: 'A',
    targetId: 'F',
  },
  {
    name: '含负权边 DAG 图 (SPFA/BF 支持，Dijkstra 失败)',
    description: '包含负权边但是没有回路的DAG。由于存在负数（例如 B -> C 为 -2），Dijkstra 算法的贪心策略在 B 点处提前锁死了状态，会导致对 C 点的次短路径判定出现逻辑漏洞。此情境必须采用 SPFA 或 Bellman-Ford 算法。',
    nodes: [
      { id: 'A', label: 'A', x: 100, y: 220 },
      { id: 'B', label: 'B', x: 280, y: 120 },
      { id: 'C', label: 'C', x: 280, y: 320 },
      { id: 'D', label: 'D', x: 480, y: 120 },
      { id: 'E', label: 'E', x: 480, y: 320 },
      { id: 'F', label: 'F', x: 620, y: 220 },
    ],
    edges: [
      { id: 'e1', from: 'A', to: 'B', weight: 4, directed: true },
      { id: 'e2', from: 'A', to: 'C', weight: 3, directed: true },
      { id: 'e3', from: 'B', to: 'C', weight: -2, directed: true },
      { id: 'e4', from: 'B', to: 'D', weight: 5, directed: true },
      { id: 'e5', from: 'C', to: 'E', weight: 2, directed: true },
      { id: 'e6', from: 'D', to: 'E', weight: -3, directed: true },
      { id: 'e7', from: 'D', to: 'F', weight: 4, directed: true },
      { id: 'e8', from: 'E', to: 'F', weight: 2, directed: true },
    ],
    sourceId: 'A',
    targetId: 'F',
  },
];

export default function App() {
  const [nodes, setNodes] = useState<Node[]>(PRESETS[0].nodes);
  const [edges, setEdges] = useState<Edge[]>(PRESETS[0].edges);
  const [sourceId, setSourceId] = useState<string>(PRESETS[0].sourceId);
  const [targetId, setTargetId] = useState<string>(PRESETS[0].targetId);

  // Manual Editor state
  const [toolMode, setToolMode] = useState<'select' | 'addNode' | 'addEdge' | 'delete'>('select');
  const [edgeWeightInput, setEdgeWeightInput] = useState<number>(1);
  const [edgeDirectedInput, setEdgeDirectedInput] = useState<boolean>(true);

  // Step-by-Step Solver state
  const [algorithm, setAlgorithm] = useState<AlgorithmType>('Dijkstra');
  const [heuristicType, setHeuristicType] = useState<'Euclidean' | 'Manhattan' | 'Chebyshev'>('Euclidean');
  
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(600); // 600ms

  // Modals state
  const [isKnowledgeOpen, setIsKnowledgeOpen] = useState<boolean>(false);
  const [isReportOpen, setIsReportOpen] = useState<boolean>(false);

  // Generate steps reactively whenever graph, algorithm or parameters change
  useEffect(() => {
    generateSteps();
  }, [nodes, edges, sourceId, targetId, algorithm, heuristicType]);

  const generateSteps = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);

    if (nodes.length === 0) {
      setSteps([]);
      return;
    }

    let calculatedSteps: Step[] = [];

    switch (algorithm) {
      case 'Dijkstra':
        calculatedSteps = generateDijkstraSteps(nodes, edges, sourceId, targetId);
        break;
      case 'Bellman-Ford':
        calculatedSteps = generateBellmanFordSteps(nodes, edges, sourceId, targetId);
        break;
      case 'SPFA':
        calculatedSteps = generateSPFASteps(nodes, edges, sourceId, targetId);
        break;
      case 'A*':
        calculatedSteps = generateASteps(nodes, edges, sourceId, targetId, heuristicType);
        break;
      case 'Floyd-Warshall':
        calculatedSteps = generateFloydWarshallSteps(nodes, edges);
        break;
      default:
        calculatedSteps = [];
    }

    setSteps(calculatedSteps);
  };

  const loadPreset = (preset: PresetGraph) => {
    setNodes(preset.nodes);
    setEdges(preset.edges);
    setSourceId(preset.sourceId);
    setTargetId(preset.targetId);
    setToolMode('select');
  };

  const handleClearCanvas = () => {
    setNodes([]);
    setEdges([]);
    setSourceId('');
    setTargetId('');
    setSteps([]);
    setCurrentStepIndex(0);
    setIsPlaying(false);
  };

  // Export full reports
  const handleExportReport = () => {
    setIsReportOpen(true);
  };

  // Extract visual states from current step
  const activeStep = steps[currentStepIndex];
  const nodeStates = activeStep ? activeStep.nodeStates : {};
  const edgeStates = activeStep ? activeStep.edgeStates : {};
  const activeComparison = activeStep ? activeStep.activeComparison : null;

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-slate-50 flex flex-col font-sans select-none text-slate-800">
      {/* 1. Header Top Navigation Bar */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex justify-between items-center shrink-0 shadow-sm z-10">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-1.5 rounded text-white shadow">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-slate-900 tracking-tight flex items-center gap-2">
              最短路算法
              <span className="text-[9px] bg-blue-100 text-blue-800 font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                Full-Stack AI Twin
              </span>
            </h1>
            <p className="text-[10px] text-slate-400">
              适用于“起点-终点、边权松弛、拓扑路径”的最短路径大一体积木系统
            </p>
          </div>
        </div>

        {/* Global Toolbar buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsKnowledgeOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 transition-all text-slate-700 bg-white shadow-sm"
          >
            <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
            知识导引
          </button>
          <button
            onClick={handleExportReport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 transition-all text-slate-700 bg-white shadow-sm"
          >
            <FileDown className="w-3.5 h-3.5 text-blue-600" />
            导出报告
          </button>
          <button
            onClick={handleClearCanvas}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold hover:bg-rose-50 transition-all text-rose-600 bg-white shadow-sm"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空画布
          </button>
        </div>
      </header>

      {/* 2. Main Content Quad Layout Workspace */}
      <div className="flex-1 flex overflow-hidden p-3 gap-3">
        {/* Center Content Pane - Data Constructor + Visualizer + Solver */}
        <main className="flex-1 h-full overflow-y-auto space-y-3 flex flex-col min-w-0">
          {/* Data Constructor (placed directly above the canvas) */}
          <DataConstructor
            nodes={nodes}
            edges={edges}
            sourceId={sourceId}
            targetId={targetId}
            setNodes={setNodes}
            setEdges={setEdges}
            setSourceId={setSourceId}
            setTargetId={setTargetId}
            toolMode={toolMode}
            setToolMode={setToolMode}
            edgeWeightInput={edgeWeightInput}
            setEdgeWeightInput={setEdgeWeightInput}
            edgeDirectedInput={edgeDirectedInput}
            setEdgeDirectedInput={setEdgeDirectedInput}
            presets={PRESETS}
            loadPreset={loadPreset}
          />

          {/* Central canvas window */}
          <div className="flex-1 min-h-[380px] flex flex-col">
            <CentralVisualizer
              nodes={nodes}
              edges={edges}
              sourceId={sourceId}
              targetId={targetId}
              setNodes={setNodes}
              setEdges={setEdges}
              setSourceId={setSourceId}
              setTargetId={setTargetId}
              toolMode={toolMode}
              edgeWeightInput={edgeWeightInput}
              edgeDirectedInput={edgeDirectedInput}
              nodeStates={nodeStates}
              edgeStates={edgeStates}
              parents={activeStep ? activeStep.parents : {}}
              activeComparison={activeComparison}
            />
          </div>

          {/* Bottom Solver controller */}
          <div className="shrink-0">
            <StepSolver
              algorithm={algorithm}
              setAlgorithm={setAlgorithm}
              heuristicType={heuristicType}
              setHeuristicType={setHeuristicType}
              steps={steps}
              currentStepIndex={currentStepIndex}
              setCurrentStepIndex={setCurrentStepIndex}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              playbackSpeed={playbackSpeed}
              setPlaybackSpeed={setPlaybackSpeed}
              generateSteps={generateSteps}
              nodes={nodes}
            />
          </div>
        </main>

        {/* Right sidebar - AI decision & Python verification */}
        <aside className="w-[340px] shrink-0 h-full hidden xl:flex flex-col gap-3 overflow-y-auto pr-1 scrollbar-thin">
          <div className="h-[480px] shrink-0">
            <PythonVerifierPanel
              nodes={nodes}
              edges={edges}
              sourceId={sourceId}
              targetId={targetId}
            />
          </div>
          <div className="h-[580px] shrink-0">
            <AIInsightPanel
              nodes={nodes}
              edges={edges}
              sourceId={sourceId}
              targetId={targetId}
              algorithm={algorithm}
              exportReport={handleExportReport}
            />
          </div>
        </aside>
      </div>

      {/* Slide-over Pedagogy Knowledge modal Drawer */}
      <KnowledgeGuide
        isOpen={isKnowledgeOpen}
        onClose={() => setIsKnowledgeOpen(false)}
      />

      {/* Report Preview workspace Modal Dialog */}
      <ReportPreviewModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        algorithm={algorithm}
        heuristicType={heuristicType}
        sourceId={sourceId}
        targetId={targetId}
        nodes={nodes}
        edges={edges}
        steps={steps}
      />
    </div>
  );
}
