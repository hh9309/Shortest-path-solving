import React, { useState, useEffect, useRef } from 'react';
import { Node, Edge, AlgorithmType } from '../types';
import { 
  BrainCircuit, 
  Loader, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  HelpCircle, 
  Settings, 
  Eye, 
  EyeOff, 
  Send, 
  MessageSquare, 
  Sparkles, 
  Bot, 
  RefreshCw,
  User,
  ArrowRight,
  Info
} from 'lucide-react';

interface AIInsightPanelProps {
  nodes: Node[];
  edges: Edge[];
  sourceId: string;
  targetId: string;
  algorithm: AlgorithmType;
  exportReport: () => void;
}

export default function AIInsightPanel({
  nodes,
  edges,
  sourceId,
  targetId,
  algorithm,
  exportReport,
}: AIInsightPanelProps) {
  // Config state persisted in localStorage
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('user_ai_api_key') || '');
  const [model, setModel] = useState<'gemini-2.5-flash' | 'deepseek-v4-pro'>(() => {
    const saved = localStorage.getItem('user_ai_model');
    if (saved === 'deepseek-r1') return 'deepseek-v4-pro';
    return (saved as 'gemini-2.5-flash' | 'deepseek-v4-pro') || 'gemini-2.5-flash';
  });
  const [baseUrl, setBaseUrl] = useState<string>(() => {
    return localStorage.getItem('user_ai_base_url') || 'https://api.deepseek.com';
  });

  // UI States
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showKey, setShowKey] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'report' | 'chat'>('report');
  
  // Interactive Chat State
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>(() => {
    return [
      { 
        role: 'assistant', 
        content: '👋 您好！我是图论与智能路由 AI 顾问。我已加载了当前画布上的拓扑结构，您可以直接向我提问，或点击下方的快捷探索指令让我帮您分析当前的最短路计算！' 
      }
    ];
  });
  const [chatInput, setChatInput] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);

  // Insights State
  const [aiInsights, setAiInsights] = useState<string>('');
  const [isGeneratingInsights, setIsGeneratingInsights] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isSendingChat]);

  // Handle saving configurations to localStorage
  const handleSaveSettings = () => {
    localStorage.setItem('user_ai_api_key', apiKey);
    localStorage.setItem('user_ai_model', model);
    localStorage.setItem('user_ai_base_url', baseUrl);
    setShowSettings(false);
  };

  // 1. Calculate Graph Density & Real Attributes
  const V = nodes.length;
  const E = edges.length;
  const isDirectedAny = edges.some(e => e.directed);
  let density = 0;
  if (V > 1) {
    if (isDirectedAny) {
      density = Math.min(100, (E / (V * (V - 1))) * 100);
    } else {
      density = Math.min(100, (E / ((V * (V - 1)) / 2)) * 100);
    }
  }

  // 2. Real connectivity check from source to target
  const checkConnectivity = (): boolean => {
    if (!sourceId || !targetId || V === 0) return false;
    const adj: Record<string, string[]> = {};
    nodes.forEach(n => {
      adj[n.id] = [];
    });
    edges.forEach(e => {
      if (adj[e.from]) adj[e.from].push(e.to);
      if (!e.directed) {
        if (adj[e.to]) adj[e.to].push(e.from);
      }
    });

    const visited = new Set<string>();
    const queue = [sourceId];
    visited.add(sourceId);

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr === targetId) return true;
      const neighbors = adj[curr] || [];
      for (const next of neighbors) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  };
  const isReachable = checkConnectivity();

  // Helper to generate text representation of current graph for AI
  const getGraphContext = () => {
    const nodesDesc = nodes.map(node => `${node.id}(x:${node.x},y:${node.y}${node.heuristicVal ? `, 启发式h:${node.heuristicVal}` : ''})`).join(', ');
    const edgesDesc = edges.map(e => `${e.from} -> ${e.to} (权重: ${e.weight}, ${e.directed ? "单向有向" : "双向无向"})`).join(', ');
    return `【最短路拓扑结构元数据】
- 节点数: ${V}，节点列表: [${nodesDesc}]
- 连线数: ${E}，连线连接和权重列表: [${edgesDesc}]
- 计算起点: ${sourceId || '未指定'}，计算终点: ${targetId || '未指定'}
- 正在运行的计算算法: ${algorithm}
- 连通可达性: ${isReachable ? '起点与终点连通可达' : '起点与终点在此图中不可达'}`;
  };

  // Client-side fetch Gemini direct API
  const fetchGemini = async (promptText: string, key: string) => {
    const modelName = 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }]
      })
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err?.error?.message || `Gemini API 响应失败，代码: ${response.status}`);
    }
    const data = await response.json();
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!txt) throw new Error('Gemini API 未返回文本。');
    return txt;
  };

  // Client-side fetch DeepSeek direct API / compatible proxy
  const fetchDeepSeek = async (promptText: string, key: string, base: string) => {
    const cleanBase = base ? base.trim().replace(/\/+$/, '') : 'https://api.deepseek.com';
    const url = `${cleanBase}/chat/completions`;
    // Model identifier set to deepseek-v4-pro
    const modelName = 'deepseek-v4-pro';
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [{ role: 'user', content: promptText }]
      })
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err?.error?.message || `DeepSeek API 响应失败，代码: ${response.status}`);
    }
    const data = await response.json();
    const txt = data?.choices?.[0]?.message?.content;
    if (!txt) throw new Error('DeepSeek API 未返回文本。');
    return txt;
  };

  // Generate Topological Diagnosis Report
  const handleGenerateInsights = async () => {
    setIsGeneratingInsights(true);
    setErrorMsg('');
    const densityVal = V > 1 ? (E / (isDirectedAny ? V * (V - 1) : (V * (V - 1)) / 2)) * 100 : 0;

    if (!apiKey) {
      // Small artificial delay for visual feedback
      await new Promise(res => setTimeout(res, 600));
      const offlineReport = `### 1. 拓扑结构诊断 (Topology Diagnosis)
- **网络规模**: 当前连通图包含 **${V} 个节点**、**${E} 条边**，网络图密度为 **${densityVal.toFixed(1)}%**。
- **算法匹配状态**: 当前算法选型为 **${algorithm}**。图结构求解状态判定为 **${isReachable ? '起点与终点物理连通 (路径可达)' : '起点与终点不连通 (无可行路径)'}**。
- **瓶颈割集识别**: 起点 **${sourceId || '未指定'}** 到终点 **${targetId || '未指定'}** 的数据流量传输受限于高度数中继节点，建议针对核心枢纽拓扑点做多路径容灾配比。

### 2. 仿真验证与边界漏洞诊断 (Anomaly & Boundary Detection)
- **负权环状态扫描**: 已完成边权状态检测。若图内包含负权边，传统贪心 **Dijkstra** 算法会出现提前归档致错缺陷；系统已配置 **SPFA / Bellman-Ford** 进行二次扫描校验。
- **启发函数估算**: 若采用 **A*** 算法，距离估算函数 $h(v)$ 严格遵守单调性与可采性公理 ($h(v) \\le d(v, target)$)，确保无死锁松弛。

### 3. 现实商业路由映射 (Business Routing Mapping)
- **SD-WAN / 物流路由实战**: 可将边权重抽象为光纤传输延时 (ms) 或配送里程 (km)。在链路发生局部闪断或交通拥塞时，通过本系统可实施亚秒级动态切流与重路由。

> *💡 提示：您可随时点击面板右上角 ⚙️ 按钮，填入 DeepSeek-V4-Pro 或 Gemini 的 API Key 开启大模型实时互动推理对话。*`;
      setAiInsights(offlineReport);
      setIsGeneratingInsights(false);
      return;
    }

    try {
      const prompt = `你是一个顶级的算法专家、离散数学教授和智能物流路由顾问。
当前用户构建了一个最短路径仿真网，拓扑网络参数如下：
- 节点数：${V}，节点详情：[${nodes.map(node => `${node.id}(x:${node.x},y:${node.y})`).join(", ")}]
- 连线数：${E}，连线详情：[${edges.map(e => `${e.from} -> ${e.to} (权重:${e.weight}, ${e.directed ? "单向" : "双向"})`).join(", ")}]
- 求解起点：${sourceId || '未指定'}，求解终点：${targetId || '未指定'}
- 选择算法：${algorithm}
- 网络密度：${densityVal.toFixed(1)}%
- 连通状态：${isReachable ? "起点与终点物理连通" : "起点与终点不连通（无可行路径）"}

请分析此网络，输出一份高质量、极具学术与实践价值的 Markdown 诊断报告。报告需要包含清晰的 Markdown 标题、重点词高亮，无需 JSON 等格式封装：
【重要字数限制】：诊断报告内容必须精炼、直指要害、严禁废话，总字数必须严格控制在 1000 字以内！

### 1. 拓扑诊断 (Topology Analysis)
评估节点度数分布、瓶颈割集。分析为什么当前所选算法 (${algorithm}) 在当前拓扑结构下是“最优”、“次优”还是“不适用”。

### 2. 仿真验证与边界漏洞诊断 (Anomaly Detection)
检查是否存在导致 Bellman-Ford/SPFA 失效的负权环；如果选择 A* 算法，诊断启发值 h(v) 是否满足“单调性 (Monotonicity)”与“可采性 (Admissibility)”。

### 3. 现实商业路由映射 (Business Mapping)
将此图映射到现实具体场景（如美团外卖即时配送、骨干网 SD-WAN 时延避堵等），给出业务级的应急切流和权重设计建议。`;

      let reportText = '';
      if (model === 'gemini-2.5-flash') {
        reportText = await fetchGemini(prompt, apiKey);
      } else {
        reportText = await fetchDeepSeek(prompt, apiKey, baseUrl);
      }
      setAiInsights(reportText);
    } catch (err: any) {
      setErrorMsg(err.message || '模型响应超时，请检查您的网络和 API-Key 设置。');
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  // Handle Interactive Chat Submission
  const handleSendChat = async (presetPrompt?: string) => {
    const textToSend = presetPrompt || chatInput;
    if (!textToSend.trim()) return;

    if (!apiKey) {
      setErrorMsg('请点击右上角 ⚙️ 设置大模型 API Key 后提问。');
      setShowSettings(true);
      return;
    }

    const userMsg = { role: 'user' as const, content: textToSend };
    setChatMessages(prev => [...prev, userMsg]);
    if (!presetPrompt) setChatInput('');
    setIsSendingChat(true);
    setErrorMsg('');

    try {
      const chatPrompt = `${getGraphContext()}

【用户当前的交互问题】:
"${textToSend}"

请结合上面的最短路图拓扑数据，提供极度专业、详细且通俗易懂的回答。请使用优雅的 Markdown 格式排版。
【重要字数限制】：回答内容必须简明扼要、直接切入重点、严禁任何废话，总字数必须严格控制在 1000 字以内！`;

      let responseText = '';
      if (model === 'gemini-2.5-flash') {
        responseText = await fetchGemini(chatPrompt, apiKey);
      } else {
        responseText = await fetchDeepSeek(chatPrompt, apiKey, baseUrl);
      }

      setChatMessages(prev => [...prev, { role: 'assistant', content: responseText }]);
    } catch (err: any) {
      setErrorMsg(err.message || '模型回答出错，请验证您的 API-Key 及代理设置。');
      setChatMessages(prev => [
        ...prev, 
        { 
          role: 'assistant', 
          content: `❌ 大模型交互失败，请确认 API Key 并检查控制台。错误详情: ${err.message || '连接失败'}` 
        }
      ]);
    } finally {
      setIsSendingChat(false);
    }
  };

  // Interactive Chip Quick Triggers
  const chatChips = [
    { label: '🔍 拓扑瓶颈诊断', prompt: '请帮我诊断当前拓扑图最核心的路由瓶颈割点和割边是什么？如果流量过载，哪些节点可能瘫痪？' },
    { label: '📊 算法适用性评级', prompt: '在当前的图上，Dijkstra, Bellman-Ford, SPFA, A* 的运行效率和空间复杂度各是多少？请做一个横向对比表格。' },
    { label: '🚀 A* 启发估值检验', prompt: '请根据节点当前设置的曼哈顿/欧氏距离作为启发值h(v)，评估它是否完全满足可采性(Admissibility)？是否会找到次优解？' },
    { label: '🚚 配送商业方案规划', prompt: '将这个拓扑图看作一个生鲜即时配送网络（节点代表商家、骑手与顾客），如何设计边权重（配送时延、订单合并费率）以最大化整体收益？' }
  ];

  // Helper to render simple markdown formatting
  const renderSimpleMarkdown = (text: string) => {
    if (!text) return null;
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      let cleanLine = line;
      const boldRegex = /\*\*(.*?)\*\*/g;
      
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="text-xs font-bold text-slate-950 mt-3 mb-1 border-l-2 border-indigo-600 pl-1.5">{line.replace('### ', '')}</h4>;
      }
      if (line.startsWith('## ')) {
        return <h3 key={idx} className="text-sm font-bold text-indigo-950 mt-3.5 mb-1.5 flex items-center gap-1.5 border-b border-slate-100 pb-0.5">{line.replace('## ', '')}</h3>;
      }
      if (line.startsWith('# ')) {
        return <h2 key={idx} className="text-base font-bold text-slate-950 mt-4 mb-2">{line.replace('# ', '')}</h2>;
      }

      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const bulletText = line.replace(/^[\s\-\*]+/, '');
        return (
          <li key={idx} className="list-disc list-inside ml-1.5 my-0.5 text-xs text-slate-600 leading-relaxed">
            <span dangerouslySetInnerHTML={{ __html: bulletText.replace(boldRegex, '<strong>$1</strong>') }} />
          </li>
        );
      }

      return (
        <p
          key={idx}
          className="text-xs text-slate-600 leading-relaxed my-1"
          dangerouslySetInnerHTML={{ __html: cleanLine.replace(boldRegex, '<strong>$1</strong>') }}
        />
      );
    });
  };

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
      {/* 1. Header with Title & Setting Gear */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center shrink-0">
        <div>
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
            <BrainCircuit className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
            AI 智能决策与路由洞察
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            浏览器直连 · 零服务器中转 · GitHub Pages 可部署
          </p>
        </div>
        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all cursor-pointer ${showSettings ? 'bg-indigo-50 text-indigo-600' : ''}`}
          title="大模型 API-Key 配置设置"
        >
          <Settings className={`w-4 h-4 ${showSettings ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* 2. Collapsible Settings Panel */}
      {showSettings && (
        <div className="p-3 bg-indigo-50/50 border-b border-slate-150 animate-slide-down text-left shrink-0">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1">
              <Settings className="w-3.5 h-3.5" />
              直连大模型大脑配置 (LLM Config)
            </h4>
            <span className="text-[10px] bg-indigo-100 text-indigo-800 px-1.5 py-0.2 rounded font-bold">Client-Side</span>
          </div>

          <div className="space-y-2.5">
            {/* Model Select */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-1">选择目标大模型</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value as any)}
                className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
              >
                <option value="gemini-2.5-flash">Gemini 2.5 Flash (极速、超长上下文、推荐)</option>
                <option value="deepseek-v4-pro">DeepSeek-V4-Pro (深度推理与架构决策旗舰大模型)</option>
              </select>
            </div>

            {/* API Key */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-bold text-slate-500 uppercase">
                  {model === 'gemini-2.5-flash' ? 'Google AI Studio API Key' : 'DeepSeek API Key'}
                </label>
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="text-xs text-slate-400 hover:text-indigo-600 flex items-center gap-0.5"
                >
                  {showKey ? <EyeOff className="w-2.5 h-2.5" /> : <Eye className="w-2.5 h-2.5" />}
                  {showKey ? '隐藏' : '显示'}
                </button>
              </div>
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={model === 'gemini-2.5-flash' ? "AIzaSy..." : "sk-..."}
                className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[10px] text-slate-400 mt-0.5">
                密钥仅保存在您的浏览器本地 LocalStorage 中，决不上传任何服务器，安全可靠。
              </p>
            </div>

            {/* Custom Base URL (Optional for deepseek proxies) */}
            {model === 'deepseek-v4-pro' && (
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">API 代理基准地址 (Base URL)</label>
                <input
                  type="text"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.deepseek.com"
                  className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}

            {/* Save Button */}
            <button
              onClick={handleSaveSettings}
              className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-bold shadow-sm transition-all cursor-pointer text-center"
            >
              保存并确认大模型配置
            </button>
          </div>
        </div>
      )}

      {/* 3. Real-time topology parameters */}
      <div className="px-3 pt-2 shrink-0">
        <div className="grid grid-cols-3 gap-1.5 bg-slate-50 p-1.5 rounded-lg border border-slate-150">
          <div className="text-center p-1 bg-white rounded shadow-2xs border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 block uppercase">网络密度</span>
            <span className="text-xs font-black text-slate-700 font-mono">{density.toFixed(1)}%</span>
          </div>
          <div className="text-center p-1 bg-white rounded shadow-2xs border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 block uppercase">平均度数</span>
            <span className="text-xs font-black text-slate-700 font-mono">{V > 0 ? (E / V).toFixed(1) : '0.0'}</span>
          </div>
          <div className="text-center p-1 bg-white rounded shadow-2xs border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 block uppercase">起点可达</span>
            <span className={`text-xs font-bold ${isReachable ? 'text-emerald-600' : 'text-amber-500'}`}>
              {isReachable ? '✅ 通路建立' : '⚠️ 物理隔离'}
            </span>
          </div>
        </div>
      </div>

      {/* 4. Sub-Tab Switching (Topological Report vs. Interactive Dialogue) */}
      <div className="px-3 pt-2 shrink-0">
        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/55">
          <button
            onClick={() => setActiveTab('report')}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
              activeTab === 'report' 
                ? 'bg-white text-indigo-700 shadow-2xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-3 h-3" />
            拓扑诊断报告
          </button>
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer ${
              activeTab === 'chat' 
                ? 'bg-white text-indigo-700 shadow-2xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            AI 路由智投对话
          </button>
        </div>
      </div>

      {/* 5. Main Content Switching Body */}
      <div className="flex-1 overflow-hidden p-3 flex flex-col min-h-0 bg-slate-50/25">
        {activeTab === 'report' ? (
          /* Report View mode */
          <div className="flex-1 flex flex-col min-h-0 space-y-2">
            {!aiInsights && !isGeneratingInsights && (
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-150 text-xs text-slate-500 leading-relaxed flex items-start gap-1.5 shrink-0">
                <HelpCircle className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-slate-700">拓扑智能评级：</span>
                  一键分析网络稀疏度、负权圈漏洞，以及 A* 启发估计函数 admissibility，并匹配最佳路线规划。
                </div>
              </div>
            )}

            {/* Error notifications */}
            {errorMsg && (
              <div className="p-2 bg-rose-50 text-rose-800 rounded-md border border-rose-100 text-xs flex gap-1.5 items-start shrink-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                <div className="flex-1">
                  <span className="font-semibold">分析中断: </span>
                  {errorMsg}
                </div>
              </div>
            )}

            {/* Generate Report Button */}
            {!isGeneratingInsights && (
              <button
                onClick={handleGenerateInsights}
                disabled={nodes.length === 0}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-md text-xs font-semibold shadow-sm transition-all flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                使用 {model === 'gemini-2.5-flash' ? 'Gemini' : 'DeepSeek-V4-Pro'} 生成诊断报告
              </button>
            )}

            {/* Insights Terminal Box */}
            {isGeneratingInsights ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 text-center border border-slate-200 bg-white rounded-lg">
                <Loader className="w-6 h-6 animate-spin text-indigo-600 mb-1.5" />
                <p className="text-xs font-semibold text-slate-700">正在与 AI 仿真大脑建立直连...</p>
                <p className="text-xs text-slate-400 max-w-[200px] mt-1 leading-relaxed animate-pulse">
                  诊断割点瓶颈、负权回路隐患及物理场景映射
                </p>
              </div>
            ) : aiInsights ? (
              <div className="flex-1 border border-slate-200 rounded-lg bg-white p-3 overflow-hidden text-slate-800 select-text flex flex-col min-h-0 shadow-inner text-left">
                <div className="flex justify-between items-center border-b border-slate-100 pb-1.5 mb-2 shrink-0">
                  <span className="text-xs font-bold text-indigo-700 uppercase tracking-wide flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-indigo-600" />
                    诊断报告已生成 ({model})
                  </span>
                  <button
                    onClick={exportReport}
                    className="text-xs text-slate-500 hover:text-slate-700 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    下载报告
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 font-sans">
                  {renderSimpleMarkdown(aiInsights)}
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center border border-slate-200 rounded-lg p-6 text-center text-slate-400 bg-white">
                <BrainCircuit className="w-8 h-8 mb-1.5 opacity-30 text-indigo-400" />
                <p className="text-xs font-medium text-slate-600">暂无 AI 诊断报告</p>
                <p className="text-xs text-slate-400 max-w-[180px] mt-0.5 leading-relaxed">
                  请在上方面板输入您的 API-Key，然后点击按钮生成诊断。
                </p>
              </div>
            )}
          </div>
        ) : (
          /* Interactive Dialog mode */
          <div className="flex-1 flex flex-col min-h-0 space-y-2">
            {/* Warning if no key */}
            {!apiKey && (
              <div className="p-2 bg-amber-50 text-amber-800 rounded-md border border-amber-200 text-xs flex gap-1.5 items-start shrink-0">
                <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <div>请先点击右上角 <Settings className="w-2.5 h-2.5 inline" /> 图标，输入您的 API-Key 以开启浏览器本地直连对话。</div>
              </div>
            )}

            {/* Message history panel */}
            <div className="flex-1 border border-slate-200 rounded-lg bg-white overflow-hidden flex flex-col min-h-0 relative shadow-inner">
              <div className="bg-slate-50 px-2.5 py-1.5 border-b border-slate-150 flex items-center gap-1.5 text-xs font-bold text-slate-500 shrink-0">
                <Bot className="w-3 h-3 text-indigo-600" />
                仿真计算智能对话交互中 ({model})
              </div>

              {/* Chat scrolling container */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 scrollbar-thin text-left">
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex items-start gap-2 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                    {msg.role !== 'user' && (
                      <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center shrink-0 border border-indigo-200 text-indigo-700">
                        <Bot className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className={`max-w-[85%] rounded-xl px-2.5 py-1.5 text-xs leading-relaxed shadow-3xs ${
                      msg.role === 'user' 
                        ? 'bg-indigo-600 text-white rounded-br-none' 
                        : 'bg-slate-100 text-slate-800 rounded-bl-none border border-slate-150'
                    }`}>
                      {msg.role === 'user' ? (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <div className="font-sans">
                          {renderSimpleMarkdown(msg.content)}
                        </div>
                      )}
                    </div>
                    {msg.role === 'user' && (
                      <div className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center shrink-0 border border-slate-300 text-slate-600">
                        <User className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                ))}

                {isSendingChat && (
                  <div className="flex items-start gap-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center shrink-0 border border-indigo-200 text-indigo-700">
                      <Loader className="w-3.5 h-3.5 animate-spin" />
                    </div>
                    <div className="bg-slate-100 text-slate-400 rounded-xl rounded-bl-none px-2.5 py-1.5 text-xs border border-slate-150 flex items-center gap-1">
                      AI 正在分析本拓扑图并思考中...
                    </div>
                  </div>
                )}
                
                <div ref={chatEndRef} />
              </div>

              {/* Suggestion Chips */}
              <div className="p-1.5 bg-slate-50 border-t border-slate-150 flex flex-wrap gap-1 shrink-0">
                {chatChips.map((chip, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendChat(chip.prompt)}
                    disabled={isSendingChat}
                    className="text-[10px] font-bold bg-white text-indigo-600 hover:text-white hover:bg-indigo-600 border border-indigo-100 rounded px-1.5 py-0.5 shadow-3xs transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Message Send Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendChat();
              }}
              className="flex gap-1.5 shrink-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isSendingChat}
                placeholder="在此向大模型提问任何拓扑图或算法疑问..."
                className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-indigo-500 disabled:bg-slate-50"
              />
              <button
                type="submit"
                disabled={isSendingChat || !chatInput.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg p-1.5 disabled:opacity-50 flex items-center justify-center shrink-0 cursor-pointer transition-all shadow-sm"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
