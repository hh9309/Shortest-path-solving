import React, { useRef, useState } from 'react';
import { Node, Edge, NodeState, EdgeState } from '../types';
import { Sparkles, Loader } from 'lucide-react';

interface CentralVisualizerProps {
  nodes: Node[];
  edges: Edge[];
  sourceId: string;
  targetId: string;
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
  setSourceId: (id: string) => void;
  setTargetId: (id: string) => void;
  toolMode: 'select' | 'addNode' | 'addEdge' | 'delete';
  edgeWeightInput: number;
  edgeDirectedInput: boolean;
  nodeStates: Record<string, NodeState>;
  edgeStates: Record<string, EdgeState>;
  parents?: Record<string, string | null>;
  activeComparison: {
    from: string;
    to: string;
    du: number;
    w: number;
    dv: number;
    success: boolean;
  } | null;
}

export default function CentralVisualizer({
  nodes,
  edges,
  sourceId,
  targetId,
  setNodes,
  setEdges,
  setSourceId,
  setTargetId,
  toolMode,
  edgeWeightInput,
  edgeDirectedInput,
  nodeStates,
  edgeStates,
  parents = {},
  activeComparison,
}: CentralVisualizerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [selectedSourceNodeId, setSelectedSourceNodeId] = useState<string | null>(null);

  const NODE_RADIUS = 22;
  const [isSimulating, setIsSimulating] = useState<boolean>(false);

  // Trace the shortest path from sourceId to targetId using parents
  const shortestPathEdges = new Set<string>();
  const shortestPathNodes = new Set<string>();
  
  if (sourceId && targetId && parents) {
    let curr = targetId;
    const visited = new Set<string>(); // to prevent infinite loops if cycle occurs
    while (curr && curr !== sourceId && !visited.has(curr)) {
      visited.add(curr);
      const parent = parents[curr];
      if (parent) {
        shortestPathNodes.add(curr);
        shortestPathNodes.add(parent);
        
        // Find the edge connecting parent to curr
        const edge = edges.find(e => 
          (e.from === parent && e.to === curr) ||
          (!e.directed && ((e.from === parent && e.to === curr) || (e.from === curr && e.to === parent)))
        );
        if (edge) {
          shortestPathEdges.add(edge.id);
        }
      }
      curr = parent || '';
    }
  }

  // Hierarchical left-to-right layered layout with smooth ease-out transitions
  const runForceDirectedLayout = () => {
    if (nodes.length === 0) return;

    const width = svgRef.current?.clientWidth || 700;
    const height = svgRef.current?.clientHeight || 400;
    const centerX = width / 2;
    const centerY = height / 2;

    // 1. Identify active source and target, or pick default ones
    const activeSourceId = sourceId || nodes[0]?.id;
    const activeTargetId = targetId || nodes[nodes.length - 1]?.id;

    // 2. Build adjacency list of the graph (undirected for reachability/layout grouping)
    const adj: Record<string, string[]> = {};
    nodes.forEach(n => {
      adj[n.id] = [];
    });
    edges.forEach(e => {
      if (adj[e.from] && !adj[e.from].includes(e.to)) adj[e.from].push(e.to);
      if (adj[e.to] && !adj[e.to].includes(e.from)) adj[e.to].push(e.from);
    });

    // 3. BFS from activeSourceId to compute levels
    const levels: Record<string, number> = {};
    const queue: string[] = [];

    if (activeSourceId) {
      levels[activeSourceId] = 0;
      queue.push(activeSourceId);
    }

    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const neighbors = adj[u] || [];
      neighbors.forEach(v => {
        if (levels[v] === undefined) {
          levels[v] = levels[u] + 1;
          queue.push(v);
        }
      });
    }

    // 4. Handle unreachable nodes
    nodes.forEach(n => {
      if (levels[n.id] === undefined) {
        levels[n.id] = 1;
      }
    });

    // 5. Place target node at the far right
    let maxOtherLevel = 1;
    nodes.forEach(n => {
      if (n.id !== activeSourceId && n.id !== activeTargetId) {
        maxOtherLevel = Math.max(maxOtherLevel, levels[n.id] || 1);
      }
    });

    // Explicitly enforce levels for source and target
    if (activeSourceId) {
      levels[activeSourceId] = 0;
    }
    if (activeTargetId && activeTargetId !== activeSourceId) {
      levels[activeTargetId] = maxOtherLevel + 1;
    }

    // 6. Group nodes by level to form columns
    const columnsMap: Record<number, string[]> = {};
    nodes.forEach(n => {
      const lvl = levels[n.id];
      if (!columnsMap[lvl]) {
        columnsMap[lvl] = [];
      }
      columnsMap[lvl].push(n.id);
    });

    // Sort column keys
    const sortedLevels = Object.keys(columnsMap)
      .map(Number)
      .sort((a, b) => a - b);

    // 7. Compute target positions
    const targetPositions: Record<string, { x: number; y: number }> = {};
    const numCols = sortedLevels.length;
    
    const marginX = NODE_RADIUS + 65; // Horizontal safety margin from edges
    const usableWidth = width - 2 * marginX;

    sortedLevels.forEach((lvl, colIndex) => {
      const colNodes = columnsMap[lvl];
      colNodes.sort((a, b) => a.localeCompare(b));

      let x = centerX;
      if (numCols > 1) {
        x = marginX + (colIndex / (numCols - 1)) * usableWidth;
      }

      const k = colNodes.length;
      const verticalMargin = NODE_RADIUS + 40;
      const usableHeight = height - 2 * verticalMargin;

      colNodes.forEach((nodeId, indexInCol) => {
        let y = centerY;
        if (k > 1) {
          const step = Math.min(85, usableHeight / (k - 1));
          y = centerY + (indexInCol - (k - 1) / 2) * step;
        }
        targetPositions[nodeId] = { x: Math.round(x), y: Math.round(y) };
      });
    });

    // 8. Run smooth transition animation from current position to target position
    const startPositions = nodes.map(n => ({
      id: n.id,
      label: n.label,
      x: n.x,
      y: n.y,
      heuristicVal: n.heuristicVal,
    }));

    const totalFrames = 40; // ~0.65s super smooth glide
    let currentFrame = 0;

    const animateTick = () => {
      if (currentFrame > totalFrames) {
        setIsSimulating(false);
        return;
      }

      const t = currentFrame / totalFrames;
      const easedT = 1 - Math.pow(1 - t, 3); // Cubic easeOut

      const nextNodes = startPositions.map(node => {
        const targetPos = targetPositions[node.id] || { x: node.x, y: node.y };
        const curX = node.x + (targetPos.x - node.x) * easedT;
        const curY = node.y + (targetPos.y - node.y) * easedT;
        return {
          id: node.id,
          label: node.label,
          x: Math.round(curX),
          y: Math.round(curY),
          heuristicVal: node.heuristicVal,
        };
      });

      setNodes(nextNodes);
      currentFrame++;
      requestAnimationFrame(animateTick);
    };

    setIsSimulating(true);
    requestAnimationFrame(animateTick);
  };

  // Handles canvas background click (adding nodes)
  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (toolMode !== 'addNode' || !svgRef.current) return;

    // Get click coords relative to SVG
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    // Generate unique alphabetical label/id (A, B, C...)
    const usedLabels = nodes.map(n => n.label);
    let nextLabel = 'A';
    let charCode = 65; // 'A'
    while (usedLabels.includes(nextLabel)) {
      if (charCode < 90) {
        charCode++;
        nextLabel = String.fromCharCode(charCode);
      } else {
        nextLabel = `N${nodes.length + 1}`;
        break;
      }
    }

    const newNode: Node = {
      id: nextLabel,
      label: nextLabel,
      x,
      y,
    };

    setNodes(prev => [...prev, newNode]);

    // If it's the first node, default it to Source
    if (nodes.length === 0) {
      setSourceId(newNode.id);
    } else if (nodes.length === 1) {
      setTargetId(newNode.id);
    }
  };

  // Dragging nodes
  const handleNodeMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();

    if (toolMode === 'delete') {
      // Delete node and all attached edges
      setNodes(prev => prev.filter(n => n.id !== nodeId));
      setEdges(prev => prev.filter(edge => edge.from !== nodeId && edge.to !== nodeId));
      if (sourceId === nodeId) setSourceId('');
      if (targetId === nodeId) setTargetId('');
      return;
    }

    if (toolMode === 'addEdge') {
      if (!selectedSourceNodeId) {
        setSelectedSourceNodeId(nodeId);
      } else {
        if (selectedSourceNodeId !== nodeId) {
          // Create edge
          const edgeId = `edge_${Date.now()}`;
          const newEdge: Edge = {
            id: edgeId,
            from: selectedSourceNodeId,
            to: nodeId,
            weight: edgeWeightInput,
            directed: edgeDirectedInput,
          };

          // Check if edge already exists
          const exists = edges.some(edge =>
            (edge.from === newEdge.from && edge.to === newEdge.to) ||
            (!newEdge.directed && edge.from === newEdge.to && edge.to === newEdge.from)
          );

          if (!exists) {
            setEdges(prev => [...prev, newEdge]);
          }
        }
        setSelectedSourceNodeId(null);
      }
      return;
    }

    if (toolMode === 'select') {
      setDraggedNodeId(nodeId);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!draggedNodeId || toolMode !== 'select' || !svgRef.current) return;

    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);

    // Keep within bounds
    const boundedX = Math.max(NODE_RADIUS, Math.min(rect.width - NODE_RADIUS, x));
    const boundedY = Math.max(NODE_RADIUS, Math.min(rect.height - NODE_RADIUS, y));

    setNodes(prev =>
      prev.map(n => (n.id === draggedNodeId ? { ...n, x: boundedX, y: boundedY } : n))
    );
  };

  const handleCanvasMouseUp = () => {
    setDraggedNodeId(null);
  };

  // Double click sets Source / Target
  const handleNodeDoubleClick = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (sourceId === nodeId) {
      // Toggle off source
      setSourceId('');
    } else if (!sourceId) {
      setSourceId(nodeId);
    } else if (targetId === nodeId) {
      setTargetId('');
    } else {
      setTargetId(nodeId);
    }
  };

  // Handles clicking on an edge (for deletion or weight editing)
  const handleEdgeClick = (e: React.MouseEvent, edgeId: string) => {
    e.stopPropagation();
    if (toolMode === 'delete') {
      setEdges(prev => prev.filter(edge => edge.id !== edgeId));
    } else {
      // Prompt weight edit
      const edge = edges.find(ed => ed.id === edgeId);
      if (edge) {
        const newWeightStr = prompt(`修改边权 (${edge.from} -> ${edge.to}):`, String(edge.weight));
        if (newWeightStr !== null) {
          const newWeight = parseFloat(newWeightStr);
          if (!isNaN(newWeight)) {
            setEdges(prev => prev.map(ed => ed.id === edgeId ? { ...ed, weight: newWeight } : ed));
          }
        }
      }
    }
  };

  // Precise line coordinate calculation for arrowhead landing
  const getEdgeCoordinates = (edge: Edge) => {
    const fromNode = nodes.find(n => n.id === edge.from);
    const toNode = nodes.find(n => n.id === edge.to);

    if (!fromNode || !toNode) return null;

    const dx = toNode.x - fromNode.x;
    const dy = toNode.y - fromNode.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance === 0) return null;

    // Source boundary point
    const x1 = fromNode.x + (dx * NODE_RADIUS) / distance;
    const y1 = fromNode.y + (dy * NODE_RADIUS) / distance;

    // Target boundary point
    const x2 = toNode.x - (dx * NODE_RADIUS) / distance;
    const y2 = toNode.y - (dy * NODE_RADIUS) / distance;

    // Midpoint for text weight bubble
    // Offset slightly for curved lines if undirected edges overlap, but let's keep it simple and clean
    const mx = (fromNode.x + toNode.x) / 2;
    const my = (fromNode.y + toNode.y) / 2;

    return { x1, y1, x2, y2, mx, my, distance };
  };

  return (
    <div className="relative w-full h-[460px] bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col shadow-sm">
      {/* Visual Canvas Info overlays */}
      <div className="absolute top-3 left-3 flex gap-2 pointer-events-none z-10">
        <span className="text-[10px] font-semibold px-2 py-1 rounded bg-white/90 backdrop-blur border border-slate-200 shadow-sm text-slate-600 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          起点 (Source): 双击设绿
        </span>
        <span className="text-[10px] font-semibold px-2 py-1 rounded bg-white/90 backdrop-blur border border-slate-200 shadow-sm text-slate-600 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
          终点 (Target): 双击设红
        </span>
      </div>

      <div className="absolute top-3 right-3 flex gap-1.5 items-center z-10">
        <button
          onClick={runForceDirectedLayout}
          disabled={nodes.length === 0 || isSimulating}
          className="text-[10px] font-bold px-2.5 py-1 rounded-md bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-blue-600 hover:border-blue-300 shadow-sm flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSimulating ? (
            <Loader className="w-3 h-3 animate-spin text-blue-600" />
          ) : (
            <Sparkles className="w-3 h-3 text-amber-500 animate-pulse" />
          )}
          自动布局
        </button>
        <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-blue-600 text-white font-medium shadow-sm capitalize">
          模式: {toolMode === 'select' ? '选择与拖拽' : toolMode === 'addNode' ? '画点模式' : toolMode === 'addEdge' ? '连线模式' : '删除模式'}
        </span>
      </div>

      {/* SVG Canvas Viewport */}
      <svg
        ref={svgRef}
        className="w-full flex-1 cursor-crosshair select-none bg-white bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:24px_24px]"
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
      >
        {/* Definition for arrowhead markers */}
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#a1a1aa" />
          </marker>
          <marker
            id="arrowhead-examining"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#3b82f6" />
          </marker>
          <marker
            id="arrowhead-relaxed"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#10b981" />
          </marker>
          <marker
            id="arrowhead-path"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#8b5cf6" />
          </marker>
          <marker
            id="arrowhead-path-gold"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#f59e0b" />
          </marker>
        </defs>

        {/* 1. Draw Edges */}
        {edges.map(edge => {
          const coords = getEdgeCoordinates(edge);
          if (!coords) return null;

          const edgeState = edgeStates[edge.id] || 'idle';
          const isHighlighted = edgeState === 'path';
          const isExamining = edgeState === 'examining';
          const isRelaxed = edgeState === 'relaxed_success';

          // Active edge relaxation check comparison
          const isActiveComp = activeComparison &&
            activeComparison.from === edge.from &&
            activeComparison.to === edge.to;

          const isOnShortestPathEdge = shortestPathEdges.has(edge.id);

          // Determine stroke styles
          let strokeColor = '#cbd5e1'; // gray border
          let strokeWidth = 2;
          let markerId = 'arrowhead';
          let dashArray = undefined;

          if (isOnShortestPathEdge) {
            strokeColor = '#f59e0b'; // premium gold for verified shortest path
            strokeWidth = 4.5;
            markerId = 'arrowhead-path-gold';
          } else if (isExamining || isActiveComp) {
            strokeColor = '#3b82f6'; // vibrant blue
            strokeWidth = 3;
            markerId = 'arrowhead-examining';
          } else if (isRelaxed) {
            strokeColor = '#10b981'; // green relaxation success
            strokeWidth = 3.5;
            markerId = 'arrowhead-relaxed';
          } else if (isHighlighted) {
            strokeColor = '#8b5cf6'; // premium purple shortest path tree
            strokeWidth = 3.5;
            markerId = 'arrowhead-path';
          }

          return (
            <g key={edge.id} className="group/edge cursor-pointer">
              {/* Outer thicker invisible path for easy hover-clicking */}
              <line
                x1={coords.x1}
                y1={coords.y1}
                x2={coords.x2}
                y2={coords.y2}
                stroke="transparent"
                strokeWidth={14}
                onClick={(e) => handleEdgeClick(e, edge.id)}
              />

              {/* Visualized path edge */}
              <line
                x1={coords.x1}
                y1={coords.y1}
                x2={coords.x2}
                y2={coords.y2}
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                markerEnd={edge.directed ? `url(#${markerId})` : undefined}
                className="transition-all duration-300"
                onClick={(e) => handleEdgeClick(e, edge.id)}
              />

              {/* Edge path relaxation running ripple line animation if active */}
              {(isHighlighted || isRelaxed || isOnShortestPathEdge) && (
                <line
                  x1={coords.x1}
                  y1={coords.y1}
                  x2={coords.x2}
                  y2={coords.y2}
                  stroke={isOnShortestPathEdge ? '#fcd34d' : isHighlighted ? '#c084fc' : '#34d399'}
                  strokeWidth={strokeWidth}
                  strokeDasharray="8,8"
                  className="animate-[dash_1.5s_linear_infinite]"
                  style={{ animationName: 'dash' }}
                  onClick={(e) => handleEdgeClick(e, edge.id)}
                />
              )}

              {/* Text Weight bubble label */}
              <g transform={`translate(${coords.mx}, ${coords.my})`} onClick={(e) => handleEdgeClick(e, edge.id)}>
                <rect
                  x="-14"
                  y="-10"
                  width="28"
                  height="20"
                  rx="4"
                  fill="white"
                  stroke={isActiveComp ? '#3b82f6' : isHighlighted ? '#8b5cf6' : '#e4e4e7'}
                  strokeWidth="1"
                  className="shadow-sm transition-all"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fontWeight="600"
                  fill={edge.weight < 0 ? '#ef4444' : isActiveComp ? '#2563eb' : isHighlighted ? '#7c3aed' : '#3f3f46'}
                  fontFamily="monospace"
                >
                  {edge.weight}
                </text>
              </g>
            </g>
          );
        })}

        {/* 2. Edge drawing guide indicator */}
        {selectedSourceNodeId && (() => {
          const srcNode = nodes.find(n => n.id === selectedSourceNodeId);
          if (!srcNode) return null;
          return (
            <line
              x1={srcNode.x}
              y1={srcNode.y}
              x2={srcNode.x}
              y2={srcNode.y}
              stroke="#cbd5e1"
              strokeWidth={1.5}
              strokeDasharray="4,4"
              className="pointer-events-none"
            />
          );
        })()}

        {/* 3. Draw Nodes */}
        {nodes.map(node => {
          const isSource = sourceId === node.id;
          const isTarget = targetId === node.id;
          const isSelectedForEdge = selectedSourceNodeId === node.id;

          const state = nodeStates[node.id] || 'unvisited';
          const isShortestPathNode = shortestPathNodes.has(node.id);

          // Node styling configurations
          let strokeColor = '#d4d4d8';
          let fillColor = '#ffffff';
          let textColor = '#27272a';
          let ringEffect = null;

          if (isSource) {
            strokeColor = '#10b981'; // green source border
            fillColor = '#ecfdf5';
            textColor = '#065f46';
          } else if (isTarget) {
            strokeColor = '#ef4444'; // red target border
            fillColor = '#fef2f2';
            textColor = '#991b1b';
          } else if (isShortestPathNode) {
            strokeColor = '#f59e0b'; // gold shortest path node border
            fillColor = '#fffbeb';
            textColor = '#b45309';
          } else if (state === 'processing') {
            strokeColor = '#3b82f6'; // blue
            fillColor = '#eff6ff';
            textColor = '#1e40af';
            ringEffect = 'animate-ping duration-1000 bg-blue-400';
          } else if (state === 'queued') {
            strokeColor = '#f59e0b'; // yellow
            fillColor = '#fffbeb';
            textColor = '#92400e';
          } else if (state === 'determined') {
            strokeColor = '#8b5cf6'; // purple
            fillColor = '#f5f3ff';
            textColor = '#5b21b6';
          }

          if (isSelectedForEdge) {
            strokeColor = '#3b82f6';
            fillColor = '#eff6ff';
          }

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              onMouseDown={(e) => handleNodeMouseDown(e, node.id)}
              onDoubleClick={(e) => handleNodeDoubleClick(e, node.id)}
              className="group/node cursor-grab active:cursor-grabbing node-element"
            >
              {/* Shortest path glowing outer ring */}
              {isShortestPathNode && (
                <circle
                  r={NODE_RADIUS + 5}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2"
                  className="path-node-ring"
                />
              )}

              {/* Animation Ping background ripple if processed */}
              {state === 'processing' && (
                <circle
                  r={NODE_RADIUS + 4}
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="2"
                  className="opacity-75 animate-ping"
                />
              )}

              {/* Main circle */}
              <circle
                r={NODE_RADIUS}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={isSource || isTarget || state !== 'unvisited' || isShortestPathNode ? 2.5 : 1.5}
                className="transition-colors duration-300 shadow-sm hover:brightness-95 node-element-circle"
              />

              {/* Node ID Label */}
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="12"
                fontWeight="700"
                fill={textColor}
                className="font-sans pointer-events-none"
              >
                {node.label}
              </text>

              {/* A* Heuristic display small text above node */}
              {node.heuristicVal !== undefined && node.heuristicVal !== null && (
                <text
                  y={-(NODE_RADIUS + 6)}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#71717a"
                  fontFamily="monospace"
                  className="pointer-events-none"
                >
                  h={node.heuristicVal}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Tailwind raw CSS for dash flowing animation of path */}
      <style>{`
        @keyframes dash {
          to {
            stroke-dashoffset: -20;
          }
        }
      `}</style>
    </div>
  );
}
