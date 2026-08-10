import React from 'react';
import { X, HelpCircle, BookOpen, Lightbulb, GraduationCap } from 'lucide-react';

interface KnowledgeGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function KnowledgeGuide({ isOpen, onClose }: KnowledgeGuideProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex justify-end transition-all">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-[slideIn_0.3s_ease-out] border-l border-slate-200">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            <span className="text-sm font-bold text-slate-900">最短路径算法·知识导引</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-200 rounded-md transition-all text-slate-500 hover:text-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Scrollable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 select-text">
          {/* Quick core concept relaxation */}
          <div className="bg-amber-50/50 border border-amber-100 p-4 rounded-xl space-y-1.5">
            <span className="text-xs font-bold text-amber-800 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
              核心物理概念：边权松弛 (Relaxation)
            </span>
            <p className="text-xs text-amber-900 leading-relaxed">
              最短路径问题的本质就是<strong>不断寻找更近的替代路径</strong>。
              对于任意一条边 <code className="bg-amber-100 px-1 py-0.2 rounded font-mono">u -&gt; v</code> (权重为 <code className="font-mono">w</code>)，
              如果我们发现从起点走到 <code className="font-mono">u</code> 的距离再加上这条边的权重，
              比当前记录 of 走到 <code className="font-mono">v</code> 的距离还要短，即：
              <br />
              <strong className="font-mono text-xs block my-1 text-center bg-white border border-amber-200 p-1 rounded">D[u] + w(u, v) &lt; D[v]</strong>
              那么我们就成功找到了一条更优通路。通过更新 <code className="font-mono">D[v] = D[u] + w</code> 并重设前驱节点来实现距离的松弛。整个网络就是在这样的松弛迭代中最终确立最短路径树的。
            </p>
          </div>

          {/* Algorithm Breakdown details */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              五大经典最短路径算法解析
            </h3>

            {/* Dijkstra */}
            <div className="space-y-1 p-3 rounded-lg border border-slate-150 hover:bg-slate-50 transition-all">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-slate-800">1. Dijkstra 堆优化算法</span>
                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">贪心单源</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <strong>核心原理：</strong>基于贪心策略。每一轮选取当前已发现的距离起点最近的未访问节点，由于没有负边，该距离就是它的最终最短距离。然后对该点的所有出边执行松弛。
                <br />
                <strong>复杂度：</strong>利用二叉堆优化后，时间复杂度为 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">O((V + E) log V)</code>。
                <br />
                <strong>局限：</strong>绝对<strong>不支持负权边</strong>。因为负权边会推翻贪心的局部最优决策，造成提前确定状态 of 节点出现更短距离，使得算法结果出错。
              </p>
            </div>

            {/* Bellman-Ford */}
            <div className="space-y-1 p-3 rounded-lg border border-slate-150 hover:bg-slate-50 transition-all">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-slate-800">2. Bellman-Ford 算法</span>
                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-sky-100 text-sky-800">迭代松弛</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <strong>核心原理：</strong>动态规划思想。对图中的所有边进行 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">N - 1</code> 轮全局松弛。因为一条不含环的最短路径最多包含 <code className="font-mono text-xs">N - 1</code> 条边，因此必定能在这之后收敛。
                <br />
                <strong>复杂度：</strong>时间复杂度为 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">O(V * E)</code>。
                <br />
                <strong>优势：</strong>完美<strong>支持负权重边</strong>。且能在第 <code className="font-mono text-xs">N</code> 轮通过检测是否能继续松弛，来百分之百判定是否存在<strong>负权回路（Negative Cycle）</strong>。
              </p>
            </div>

            {/* SPFA */}
            <div className="space-y-1 p-3 rounded-lg border border-slate-150 hover:bg-slate-50 transition-all">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-slate-800">3. SPFA 队列优化算法</span>
                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800">队列响应</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <strong>核心原理：</strong>Bellman-Ford 的高效队列实现。并不是每条边都需要无脑重复松弛。只有在上一步被更新了的最短距离节点，它的邻居距离才有可能改变。通过先进先出队列维护这些已被更新的候选节点。
                <br />
                <strong>复杂度：</strong>稀疏图上可达 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">O(k * E)</code>，常数小；但在最差的网格稠密图上会退化至 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">O(V * E)</code>。
                <br />
                <strong>优势：</strong>支持负权，能通过检测单个节点入队松弛次数是否达到顶点数 <code className="font-mono text-xs">N</code> 来识别负权环。
              </p>
            </div>

            {/* A* */}
            <div className="space-y-1 p-3 rounded-lg border border-slate-150 hover:bg-slate-50 transition-all">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-slate-800">4. A* 启发式导航算法</span>
                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-purple-100 text-purple-800">启发式搜索</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <strong>核心原理：</strong>属于有向搜索，常用于游戏寻路和地图导航。结合起点实际距离 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">g(v)</code> 和当前点到终点的估价距离 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">h(v)</code>，以综合估价 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">f(v) = g(v) + h(v)</code> 进行节点选择。
                <br />
                <strong>启发可采性（Admissibility）：</strong>必须满足 <code className="font-mono text-xs">h(v) &lt;= 实际最短距离</code>。只要估价函数不悲观估高，A* 就百分百能找到全局最优最短路径，且速度远远快于 Dijkstra。
              </p>
            </div>

            {/* Floyd-Warshall */}
            <div className="space-y-1 p-3 rounded-lg border border-slate-150 hover:bg-slate-50 transition-all">
              <div className="flex justify-between items-center">
                <span className="font-bold text-xs text-slate-800">5. Floyd-Warshall 多源全局</span>
                <span className="text-xs font-bold px-1.5 py-0.2 rounded bg-pink-100 text-pink-800">多源插点</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                <strong>核心原理：</strong>多源全局最短路径算法。基于动态规划，引入中转变量。核心状态转移为：
                <br />
                <code className="font-mono text-xs block my-1 text-center bg-slate-50 border border-slate-150 p-1 rounded">dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])</code>
                每一层外层循环代表引入节点 <code className="font-mono text-xs">k</code> 作为桥梁进行插点。
                <br />
                <code className="font-mono text-xs block my-1 text-center bg-slate-50 border border-slate-150 p-1 rounded">dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j])</code>
                <br />
                <strong>复杂度：</strong>由于包含严格的三重嵌套循环，复杂度为 <code className="font-mono bg-slate-100 px-0.8 rounded text-xs">O(V^3)</code>，适用于节点数量较少的多点间路网评估。
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 text-center text-xs text-slate-400 shrink-0">
          最短路径算法智能可视化 · 旨在教学与分析闭环
        </div>
      </div>
      
      {/* SlideIn CSS */}
      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
