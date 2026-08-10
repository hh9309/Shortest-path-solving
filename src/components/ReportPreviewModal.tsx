import React, { useState } from 'react';
import { AlgorithmType, Step, Node, Edge } from '../types';
import { X, Download, Copy, Check, FileText, FileCode, Layers, Activity, Sparkles, CheckCircle, Info, HelpCircle } from 'lucide-react';

interface ReportPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  algorithm: AlgorithmType;
  heuristicType: string;
  sourceId: string;
  targetId: string;
  nodes: Node[];
  edges: Edge[];
  steps: Step[];
}

export default function ReportPreviewModal({
  isOpen,
  onClose,
  algorithm,
  heuristicType,
  sourceId,
  targetId,
  nodes,
  edges,
  steps,
}: ReportPreviewModalProps) {
  const [activeTab, setActiveTab] = useState<'rich' | 'markdown'>('rich');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // 1. Generate text-based detailed steps for Markdown/Text report
  const generateMarkdownReport = (): string => {
    let md = `# 最短路径算法求解与松弛计算分析报告\n`;
    md += `> **生成时间:** ${new Date().toLocaleString()} | **求解算法:** ${algorithm} ${algorithm === 'A*' ? `(启发式: ${heuristicType})` : ''}\n\n`;

    md += `## 1. 拓扑网络结构元数据 (Topology Metadata)\n`;
    md += `- **起点 (Source Node):** \`${sourceId || '未指定'}\`\n`;
    md += `- **终点 (Target Node):** \`${targetId || '未指定'}\`\n`;
    md += `- **节点总数 (V):** ${nodes.length}\n`;
    md += `- **连线总数 (E):** ${edges.length}\n\n`;

    md += `### 节点坐标及配置\n`;
    md += `| 节点 ID | 节点标签 | 坐标位置 (X, Y) | ${algorithm === 'A*' ? '启发式估值 h(v)' : ''} |\n`;
    md += `| :--- | :--- | :--- | :--- |\n`;
    nodes.forEach(n => {
      md += `| ${n.id} | ${n.label} | (${n.x}, ${n.y}) | ${algorithm === 'A*' ? (n.heuristicVal ?? '0') : 'N/A'} |\n`;
    });
    md += `\n`;

    md += `### 边及其权重详情\n`;
    md += `| 序号 | 起点 | 终点 | 权重 | 类型 |\n`;
    md += `| :--- | :--- | :--- | :--- | :--- |\n`;
    edges.forEach((e, idx) => {
      md += `| ${idx + 1} | ${e.from} | ${e.to} | ${e.weight} | ${e.directed ? '有向边' : '无向边'} |\n`;
    });
    md += `\n`;

    md += `## 2. 算法微观逐步松弛推演过程 (Micro-Relaxation Execution Trace)\n`;
    md += `本章节包含所有由计算引擎输出的单步微观状态，展示了节点着色状态、队列结构、以及实时的松弛不等式判定。\n\n`;

    steps.forEach((step, idx) => {
      md += `### [步骤 ${idx + 1}] ${step.datastructure}\n`;
      md += `**操作描述:** ${step.description}\n\n`;

      if (algorithm === 'Floyd-Warshall' && step.fwMatrix) {
        md += `**当前 2D 距离矩阵 dist[i][j]:**\n\n`;
        const keys = Object.keys(step.fwMatrix);
        md += `| i \\ j | ` + keys.map(k => k).join(' | ') + ` |\n`;
        md += `| :--- | ` + keys.map(() => '---').join(' | ') + ` |\n`;
        keys.forEach(r => {
          md += `| **${r}** | ` + keys.map(c => {
            const v = step.fwMatrix![r][c];
            return v === Infinity ? '∞' : String(v);
          }).join(' | ') + ` |\n`;
        });
        md += `\n`;
      } else {
        md += `**状态信息:**\n`;
        md += `- **核心数据结构状态:** \`${step.datastructure}\`\n`;
        md += `- **各点当前到达距离 D[v]:** \n`;
        const distItems: string[] = [];
        Object.keys(step.distances).forEach(nodeId => {
          const dVal = step.distances[nodeId];
          distItems.push(`  - \`${nodeId}\`: ${dVal === Infinity ? '∞ (无法到达)' : `${dVal} (前驱: ${step.parents[nodeId] || '无'})`}`);
        });
        md += distItems.join('\n') + `\n\n`;
      }

      if (step.activeComparison) {
        const { from, to, du, w, dv, success } = step.activeComparison;
        md += `> 🔍 **松弛计算公式:** D[${from}] (${du}) + w(${from}, ${to}) (${w}) < D[${to}] (${dv === Infinity ? '∞' : dv})\n`;
        md += `> 判定结果: **${success ? '不等式成立，执行松弛 (Relaxation Succeeded)' : '不等式不成立，跳过 (No Change)'}**\n\n`;
      }
      md += `---\n\n`;
    });

    // Final path summary
    md += `## 3. 求解结论与寻路计算结果 (Pathfinding Conclusion)\n`;
    if (steps.length > 0) {
      const lastStep = steps[steps.length - 1];
      md += `- **最末轮求解状态:** ${lastStep.datastructure}\n`;
      md += `- **最终各点距离 D[v]:**\n`;
      Object.keys(lastStep.distances).forEach(nodeId => {
        const val = lastStep.distances[nodeId];
        md += `  - 节点 ${nodeId}: ${val === Infinity ? '不可达 (∞)' : `距离为 ${val}`}\n`;
      });

      if (sourceId && targetId && lastStep.distances[targetId] !== Infinity) {
        const path: string[] = [];
        let curr: string | null = targetId;
        const parents = lastStep.parents;
        while (curr !== null) {
          path.push(curr);
          curr = parents[curr] || null;
          if (curr === sourceId) {
            path.push(sourceId);
            break;
          }
        }
        path.reverse();
        const cleanPath = Array.from(new Set(path));
        md += `- **求得最优路径:** \`${cleanPath.join(' -> ')}\`\n`;
        md += `- **最短路径总权值 (Total Cost):** **${lastStep.distances[targetId]}**\n`;
      } else {
        md += `- **通达性状态:** 起点 ${sourceId} 与终点 ${targetId} 之间在该拓扑结构中不连通，无可行解。\n`;
      }
    } else {
      md += `暂无计算步骤，请在主界面点击“运行”或“播放”生成推演数据。\n`;
    }

    md += `\n\n*报告生成完毕。基于图形化学术最短路径仿真系统。*`;
    return md;
  };

  // 2. HTML template with inline styled tables and metrics
  const generateHtmlReport = (): string => {
    const md = generateMarkdownReport();
    // Convert markdown headings and simple tables to styled HTML elements
    const lastStep = steps[steps.length - 1];
    let finalPath = '无可行路径';
    let finalCost = '∞';
    if (lastStep && sourceId && targetId && lastStep.distances[targetId] !== Infinity) {
      const path: string[] = [];
      let curr: string | null = targetId;
      const parents = lastStep.parents;
      while (curr !== null) {
        path.push(curr);
        curr = parents[curr] || null;
        if (curr === sourceId) {
          path.push(sourceId);
          break;
        }
      }
      path.reverse();
      finalPath = Array.from(new Set(path)).join(' ➔ ');
      finalCost = String(lastStep.distances[targetId]);
    }

    let stepsHtml = '';
    steps.forEach((step, idx) => {
      let comparisonHtml = '';
      if (step.activeComparison) {
        const { from, to, du, w, dv, success } = step.activeComparison;
        comparisonHtml = `
          <div class="formula-box ${success ? 'success' : 'failed'}">
            <strong>等式判定:</strong> D[${from}] (${du}) + w(${from}, ${to}) (${w}) &lt; D[${to}] (${dv === Infinity ? '∞' : dv}) <br/>
            <strong>判定结果:</strong> ${success ? '✅ 不等式成立，执行松弛 D[' + to + '] = ' + (du + w) : '❌ 距离未变短，跳过更新'}
          </div>
        `;
      }

      let innerStateHtml = '';
      if (algorithm === 'Floyd-Warshall' && step.fwMatrix) {
        const keys = Object.keys(step.fwMatrix);
        let tableHeader = keys.map(k => `<th>${k}</th>`).join('');
        let tableRows = keys.map(r => {
          let cols = keys.map(c => {
            const val = step.fwMatrix![r][c];
            const isComparing = step.activeComparison && step.activeComparison.from === r && step.activeComparison.to === c;
            return `<td class="${isComparing ? 'highlight-cell' : ''}">${val === Infinity ? '∞' : val}</td>`;
          }).join('');
          return `<tr><td class="row-header">${r}</td>${cols}</tr>`;
        }).join('');

        innerStateHtml = `
          <table class="fw-table">
            <thead><tr><th>i \\ j</th>${tableHeader}</tr></thead>
            <tbody>${tableRows}</tbody>
          </table>
        `;
      } else {
        const dists = Object.keys(step.distances).map(nodeId => {
          const dVal = step.distances[nodeId];
          const parentNode = step.parents[nodeId] ? ` (前驱: ${step.parents[nodeId]})` : '';
          return `<li><span class="node-badge">${nodeId}</span>: <strong>${dVal === Infinity ? '∞' : dVal}</strong>${parentNode}</li>`;
        }).join('');
        innerStateHtml = `<ul class="dist-list">${dists}</ul>`;
      }

      stepsHtml += `
        <div class="step-card">
          <div class="step-header">步骤 ${idx + 1} - ${step.datastructure}</div>
          <div class="step-body">
            <p class="desc">${step.description}</p>
            ${comparisonHtml}
            <div class="state-title">节点路径距离状态 D[v]</div>
            ${innerStateHtml}
          </div>
        </div>
      `;
    });

    const nodesHtml = nodes.map(n => `
      <tr>
        <td>${n.id}</td>
        <td>${n.label}</td>
        <td>(${n.x}, ${n.y})</td>
        <td>${algorithm === 'A*' ? (n.heuristicVal ?? 'N/A') : 'N/A'}</td>
      </tr>
    `).join('');

    const edgesHtml = edges.map((e, i) => `
      <tr>
        <td>${i + 1}</td>
        <td>${e.from}</td>
        <td>${e.to}</td>
        <td><strong>${e.weight}</strong></td>
        <td>${e.directed ? '有向 ➔' : '双向 ➔ ➔'}</td>
      </tr>
    `).join('');

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>算法仿真计算报告 - ${algorithm}</title>
  <style>
    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.6;
      color: #1e293b;
      background-color: #f8fafc;
      margin: 0;
      padding: 40px 20px;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background: #ffffff;
      padding: 40px;
      border-radius: 16px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
      border: 1px solid #e2e8f0;
    }
    .header {
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 24px;
      margin-bottom: 30px;
    }
    .header h1 {
      font-size: 28px;
      margin: 0 0 8px 0;
      color: #0f172a;
      letter-spacing: -0.025em;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 15px;
      margin-top: 15px;
      font-size: 13px;
      color: #64748b;
    }
    .meta-item {
      background: #f1f5f9;
      padding: 8px 12px;
      border-radius: 8px;
    }
    .meta-item strong {
      color: #334155;
    }
    h2 {
      font-size: 20px;
      color: #0f172a;
      border-left: 4px solid #2563eb;
      padding-left: 10px;
      margin-top: 35px;
      margin-bottom: 15px;
    }
    .conclusion-box {
      background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%);
      border: 1px solid #bfdbfe;
      padding: 20px;
      border-radius: 12px;
      margin-top: 20px;
    }
    .conclusion-title {
      font-size: 16px;
      font-weight: bold;
      color: #1e40af;
      margin-bottom: 8px;
    }
    .path-text {
      font-size: 22px;
      font-weight: 800;
      color: #1d4ed8;
      font-family: monospace;
      margin: 10px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 15px 0;
      font-size: 14px;
    }
    th, td {
      border: 1px solid #e2e8f0;
      padding: 10px 12px;
      text-align: left;
    }
    th {
      background-color: #f1f5f9;
      color: #475569;
      font-weight: 600;
    }
    .step-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      margin-bottom: 15px;
      overflow: hidden;
    }
    .step-header {
      background-color: #f8fafc;
      padding: 10px 15px;
      font-weight: bold;
      border-b: 1px solid #e2e8f0;
      font-size: 14px;
      color: #1e293b;
      font-family: monospace;
    }
    .step-body {
      padding: 15px;
    }
    .desc {
      margin: 0 0 10px 0;
      font-size: 13.5px;
      color: #334155;
    }
    .formula-box {
      font-family: monospace;
      font-size: 12.5px;
      padding: 10px 12px;
      border-radius: 6px;
      margin: 10px 0;
    }
    .formula-box.success {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #15803d;
    }
    .formula-box.failed {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      color: #475569;
    }
    .state-title {
      font-size: 11px;
      font-weight: bold;
      text-transform: uppercase;
      color: #94a3b8;
      margin-top: 12px;
      margin-bottom: 6px;
    }
    .dist-list {
      list-style-type: none;
      padding: 0;
      margin: 0;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .dist-list li {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12.5px;
    }
    .node-badge {
      font-weight: bold;
      color: #2563eb;
      background: #dbeafe;
      padding: 1px 5px;
      border-radius: 3px;
    }
    .fw-table {
      font-family: monospace;
      font-size: 12px;
      width: auto;
    }
    .fw-table th, .fw-table td {
      padding: 6px 10px;
      text-align: center;
    }
    .row-header {
      font-weight: bold;
      background: #f1f5f9;
    }
    .highlight-cell {
      background: #dbeafe !important;
      border: 2px solid #2563eb !important;
      font-weight: bold;
    }
    .footer {
      text-align: center;
      margin-top: 50px;
      font-size: 12px;
      color: #94a3b8;
      border-top: 1px solid #e2e8f0;
      padding-top: 20px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>最短路径松弛计算分析报告</h1>
      <div class="meta-grid">
        <div class="meta-item"><strong>求解算法:</strong> ${algorithm}</div>
        <div class="meta-item"><strong>启发式函数:</strong> ${algorithm === 'A*' ? heuristicType : '无'}</div>
        <div class="meta-item"><strong>报告生成时间:</strong> ${new Date().toLocaleString()}</div>
        <div class="meta-item"><strong>点数 / 边数:</strong> ${nodes.length} 点 / ${edges.length} 边</div>
      </div>
    </div>

    <div class="conclusion-box">
      <div class="conclusion-title">🏁 寻路计算最终结论 (Final Answer)</div>
      <div><strong>起点:</strong> <span class="node-badge">${sourceId}</span> ➔ <strong>终点:</strong> <span class="node-badge">${targetId}</span></div>
      <div class="path-text">${finalPath}</div>
      <div><strong>路径总长度 (Total Distance):</strong> <strong style="font-size: 18px; color:#1d4ed8;">${finalCost}</strong></div>
    </div>

    <h2>1. 拓扑图网络构成 (Graph Topology)</h2>
    <h3>顶点配置 (Vertices)</h3>
    <table>
      <thead>
        <tr>
          <th>节点 ID</th>
          <th>节点标签</th>
          <th>仿真画布坐标</th>
          <th>A* 启发估值 h(v)</th>
        </tr>
      </thead>
      <tbody>
        ${nodesHtml}
      </tbody>
    </table>

    <h3>边权重配置 (Edges Matrix)</h3>
    <table>
      <thead>
        <tr>
          <th>序号</th>
          <th>源节点</th>
          <th>目标节点</th>
          <th>连线权重 (Weight)</th>
          <th>有向/无向</th>
        </tr>
      </thead>
      <tbody>
        ${edgesHtml}
      </tbody>
    </table>

    <h2>2. 全步骤状态机计算推演 (Step-by-Step State Relaxation Trace)</h2>
    <p style="font-size:13.5px; color:#64748b; margin-bottom: 20px;">
      以下记录了算法从零初始化开始，经由每一步边权松弛、队列进出，直到路径最终收敛的完整数学计算过程。 D[v] 代表当前各节点的最短路径估计值。
    </p>
    <div>
      ${stepsHtml}
    </div>

    <div class="footer">
      本报告由最短路径算法智能可视化平台自动计算生成 &copy; 2026. Standalone Portable Report.
    </div>
  </div>
</body>
</html>`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateMarkdownReport());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = (format: 'txt' | 'md' | 'html') => {
    let content = '';
    let mimeType = 'text/plain';
    let filename = `Pathfinding_Report_${algorithm}_${sourceId}_to_${targetId}`;

    if (format === 'txt' || format === 'md') {
      content = generateMarkdownReport();
      mimeType = format === 'txt' ? 'text/plain;charset=utf-8' : 'text/markdown;charset=utf-8';
      filename += format === 'txt' ? '.txt' : '.md';
    } else {
      content = generateHtmlReport();
      mimeType = 'text/html;charset=utf-8';
      filename += '.html';
    }

    const blob = new Blob([content], { type: mimeType });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const lastStep = steps[steps.length - 1];
  let shortestPathString = '未连通';
  let totalWeightVal = '∞';

  if (lastStep && sourceId && targetId && lastStep.distances[targetId] !== Infinity) {
    const path: string[] = [];
    let curr: string | null = targetId;
    const parents = lastStep.parents;
    while (curr !== null) {
      path.push(curr);
      curr = parents[curr] || null;
      if (curr === sourceId) {
        path.push(sourceId);
        break;
      }
    }
    path.reverse();
    shortestPathString = Array.from(new Set(path)).join(' ➔ ');
    totalWeightVal = String(lastStep.distances[targetId]);
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
      <div className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header bar */}
        <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-100 rounded-lg text-blue-700">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">计算推演与松弛过程报告预览 (Report Workspace)</h3>
              <p className="text-[11px] text-slate-400">一键导出含详细松弛不等式判定、距离状态、矩阵的仿真学术报告</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-700 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar with mode tabs and download dropdown */}
        <div className="bg-white border-b border-slate-100 px-6 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 shrink-0">
          {/* Format Tabs */}
          <div className="flex bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('rich')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                activeTab === 'rich'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              排版美化预览
            </button>
            <button
              onClick={() => setActiveTab('markdown')}
              className={`flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                activeTab === 'markdown'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              Markdown 格式
            </button>
          </div>

          {/* Download and copy buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold hover:bg-slate-50 text-slate-600 transition-all cursor-pointer bg-white shadow-sm"
              title="复制报告为 Markdown"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已复制 Markdown' : '复制 MD 源码'}
            </button>

            <span className="h-5 w-px bg-slate-200 hidden sm:inline" />

            {/* Quick download options */}
            <div className="flex gap-1.5">
              <button
                onClick={() => downloadFile('html')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                下载 HTML 网页报告
              </button>
              <button
                onClick={() => downloadFile('md')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-all cursor-pointer bg-white"
              >
                下载 MD
              </button>
              <button
                onClick={() => downloadFile('txt')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-all cursor-pointer bg-white"
              >
                下载 TXT
              </button>
            </div>
          </div>
        </div>

        {/* Report Content Panel */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
          {activeTab === 'markdown' ? (
            <div className="bg-slate-900 text-slate-200 rounded-xl p-5 font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre selection:bg-blue-600 selection:text-white border border-slate-850 h-full shadow-inner">
              {generateMarkdownReport()}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 max-w-3xl mx-auto font-sans">
              {/* Header Title Block */}
              <div className="border-b border-slate-200 pb-5">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-[9px] bg-blue-100 text-blue-800 font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">学术报告</span>
                    <h2 className="text-lg font-bold text-slate-900 mt-1.5">最短路径算法计算分析报告</h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">算法计算引擎逐步推演 & 松弛公式校验历史</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    <p className="font-mono">DATE: {new Date().toLocaleDateString()}</p>
                    <p>SYSTEM: Active Sim 2026</p>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">求解算法</span>
                    <span className="text-xs font-bold text-slate-800">{algorithm}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">节点/边数</span>
                    <span className="text-xs font-bold text-slate-800 font-mono">{nodes.length} 点 / {edges.length} 边</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">起点 (Source)</span>
                    <span className="text-xs font-bold text-blue-600 font-mono">{sourceId || '无'}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase">终点 (Target)</span>
                    <span className="text-xs font-bold text-indigo-600 font-mono">{targetId || '无'}</span>
                  </div>
                </div>
              </div>

              {/* Answer block */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1">
                    <CheckCircle className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-blue-800">寻路结论 (Pathfinding Output)</span>
                  </div>
                  <div className="text-sm font-black font-mono text-blue-900 tracking-wide">
                    {shortestPathString}
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="text-[10px] text-blue-500 font-semibold block uppercase">总距离 / 权值代价值</span>
                  <span className="text-xl font-extrabold text-blue-700 font-mono">{totalWeightVal}</span>
                </div>
              </div>

              {/* Step Sequence Details */}
              <div className="space-y-4">
                <div className="flex items-center gap-1">
                  <Activity className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">完整微观松弛推演步骤清单 ({steps.length} 步)</h4>
                </div>

                <div className="space-y-3">
                  {steps.map((step, idx) => {
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/20 hover:bg-slate-50/60 transition-all space-y-2.5"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                            步骤 {idx + 1}
                          </span>
                          <span className="text-[10px] font-mono text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded font-bold">
                            {step.datastructure}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 font-medium leading-relaxed">
                          {step.description}
                        </p>

                        {/* Inequality Box */}
                        {step.activeComparison && (
                          <div className={`p-2.5 rounded-lg text-[11px] font-mono font-bold flex flex-col gap-1 border ${
                            step.activeComparison.success
                              ? 'bg-emerald-50/50 border-emerald-150 text-emerald-800'
                              : 'bg-slate-50/60 border-slate-150 text-slate-600'
                          }`}>
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] uppercase tracking-wider text-slate-400">松弛判定不等式:</span>
                              <span className={`text-[9px] px-1 py-0.2 rounded font-bold uppercase ${
                                step.activeComparison.success ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                              }`}>
                                {step.activeComparison.success ? '松弛成功 (Success)' : '未发生松弛'}
                              </span>
                            </div>
                            <div className="pt-0.5 text-xs">
                              D[{step.activeComparison.from}] ({step.activeComparison.du}) + w({step.activeComparison.from}, {step.activeComparison.to}) ({step.activeComparison.w}) &lt; D[{step.activeComparison.to}] ({step.activeComparison.dv === Infinity ? '∞' : step.activeComparison.dv})
                            </div>
                          </div>
                        )}

                        {/* Distances or Matrix */}
                        {algorithm === 'Floyd-Warshall' && step.fwMatrix ? (
                          <div className="bg-white p-2 rounded-lg border border-slate-200 text-[9px] font-mono">
                            <span className="text-[8px] text-slate-400 font-semibold uppercase block mb-1">2D 距离矩阵 dist[i][j]</span>
                            <div className="overflow-x-auto">
                              <table className="w-full text-center border-collapse">
                                <thead>
                                  <tr className="border-b border-slate-200 bg-slate-50">
                                    <th className="p-1 font-semibold text-slate-400">i\j</th>
                                    {Object.keys(step.fwMatrix).map(k => (
                                      <th key={k} className="p-1 font-bold text-slate-700">{k}</th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {Object.keys(step.fwMatrix).map(row => (
                                    <tr key={row} className="border-b border-slate-100">
                                      <td className="p-1 font-bold bg-slate-50 text-slate-700">{row}</td>
                                      {Object.keys(step.fwMatrix![row]).map(col => {
                                        const isComparing = step.activeComparison && step.activeComparison.from === row && step.activeComparison.to === col;
                                        return (
                                          <td
                                            key={col}
                                            className={`p-1 ${isComparing ? 'bg-blue-100 text-blue-800 font-bold' : 'text-slate-600'}`}
                                          >
                                            {step.fwMatrix![row][col] === Infinity ? '∞' : step.fwMatrix![row][col]}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {Object.keys(step.distances).map(nodeId => {
                              const dVal = step.distances[nodeId];
                              return (
                                <div
                                  key={nodeId}
                                  className="p-1.5 rounded bg-white text-center font-mono border border-slate-250/50"
                                >
                                  <span className="font-bold text-slate-400 block text-[9px]">{nodeId}</span>
                                  <span className="text-slate-800 font-extrabold text-[11px]">{dVal === Infinity ? '∞' : dVal}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex justify-end shrink-0 gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-lg transition-all cursor-pointer"
          >
            关闭预览
          </button>
        </div>
      </div>
    </div>
  );
}
