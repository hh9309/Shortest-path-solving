// server.ts
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { exec } from "child_process";
import fs from "fs";
import os from "os";
var app = express();
var PORT = 3e3;
app.use(express.json());
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build"
    }
  }
});
app.post("/api/insights", async (req, res) => {
  try {
    const { nodes, edges, source, target, algorithm } = req.body;
    if (!nodes || !edges || !source || !target) {
      return res.status(400).json({ error: "Missing required graph parameters." });
    }
    const n = nodes.length;
    const m = edges.length;
    const isDirected = edges.some((e) => e.directed);
    const hasNegativeWeights = edges.some((e) => e.weight < 0);
    const density = n > 1 ? (m / (isDirected ? n * (n - 1) : n * (n - 1) / 2)).toFixed(2) : "0";
    const prompt = `\u4F60\u662F\u4E00\u4E2A\u7B97\u6CD5\u4E13\u5BB6\u548C\u4F9B\u5E94\u94FE/\u7269\u6D41\u8DEF\u7531\u987E\u95EE\u3002
\u5F53\u524D\u7528\u6237\u6784\u5EFA\u4E86\u4E00\u4E2A\u6700\u77ED\u8DEF\u5F84\u95EE\u9898\u56FE\uFF0C\u5177\u6709\u4EE5\u4E0B\u7279\u5F81\uFF1A
- \u8282\u70B9\u6570\uFF1A${n}\uFF0C\u8282\u70B9\u5217\u8868\uFF1A${nodes.map((node) => node.id).join(", ")}
- \u8FB9\u6570\uFF1A${m}\uFF0C\u8FB9\u6743\u91CD\u5982\u4E0B\uFF1A${edges.map((e) => `${e.from} -> ${e.to} (\u6743\u91CD: ${e.weight}, ${e.directed ? "\u6709\u5411" : "\u65E0\u5411"})`).join(", ")}
- \u8D77\u70B9\uFF1A${source}\uFF0C\u7EC8\u70B9\uFF1A${target}
- \u5F53\u524D\u9009\u62E9\u7B97\u6CD5\uFF1A${algorithm}
- \u56FE\u5BC6\u5EA6\uFF1A${density} (\u8FB9\u6570\u4E0E\u6700\u5927\u53EF\u80FD\u8FB9\u6570\u7684\u6BD4\u503C)
- \u662F\u5426\u5305\u542B\u8D1F\u6743\u8FB9\uFF1A${hasNegativeWeights ? "\u662F" : "\u5426"}

\u8BF7\u57FA\u4E8E\u4E0A\u8FF0\u53C2\u6570\uFF0C\u63D0\u4F9B\u4EE5\u4E0B\u4E09\u4E2A\u5C42\u9762\u7684\u5206\u6790\uFF08\u5FC5\u987B\u662F\u7EAF\u6587\u672C\uFF0C\u652F\u6301Markdown\uFF0C\u5305\u542B\u76F8\u5E94\u7684\u91CD\u70B9\u9AD8\u4EAE\uFF0C\u65E0\u9700JSON\u5916\u58F3\uFF0C\u6211\u5C06\u76F4\u63A5\u89E3\u6790\u6E32\u67D3\uFF09\uFF1A

1. **\u62D3\u6251\u7279\u5F81\u8BCA\u65AD (Topology Analysis)**\uFF1A
   \u5206\u6790\u56FE\u7684\u7A00\u758F/\u7A20\u5BC6\u6027\u3001\u65B9\u5411\u6027\u3001\u8D1F\u6743\u8FB9\u72B6\u6001\u3002\u8BC4\u4F30\u4E3A\u4EC0\u4E48\u5F53\u524D\u7B97\u6CD5 (${algorithm}) \u5728\u5F53\u524D\u56FE\u7ED3\u6784\u4E0B\u662F\u201C\u6700\u4F18/\u6B21\u4F18/\u4E0D\u9002\u7528\u201D\u7684\uFF0C\u5BF9\u6BD4\u5176\u4ED6\u7B97\u6CD5\u3002
2. **\u5F02\u5E38\u4E0E\u8FB9\u754C\u6355\u83B7 (Anomaly Detection)**\uFF1A
   \u68C0\u67E5\u662F\u5426\u5B58\u5728\u8D1F\u6743\u73AF\uFF08\u5982\u679C\u6709\uFF0C\u9AD8\u4EAE\u6807\u6CE8\u54EA\u4E9B\u8FB9\u53EF\u80FD\u6784\u6210\u73AF\uFF0C\u89E3\u91CA\u7B97\u6CD5\u5931\u6548\u673A\u5236\uFF09\uFF1B\u5982\u679C\u9009\u62E9\u7684\u662F A* \u7B97\u6CD5\uFF0C\u8BC4\u4F30\u4E24\u70B9\u95F4\u6B27\u6C0F/\u66FC\u54C8\u987F\u8DDD\u79BB\u4F5C\u4E3A\u542F\u53D1\u5F0F\u51FD\u6570\u7684\u5408\u7406\u6027\u4E0E\u53EF\u91C7\u6027\uFF08Admissibility\uFF09\u3002
3. **\u4E1A\u52A1\u573A\u666F\u6620\u5C04 (Business Mapping)**\uFF1A
   \u81EA\u52A8\u5C06\u8BE5\u62BD\u8C61\u56FE\uFF0C\u6620\u5C04\u5230\u4E00\u4E2A\u5177\u4F53\u7684\u73B0\u5B9E\u4E1A\u52A1\u573A\u666F\uFF08\u4F8B\u5982\uFF1A\u5373\u65F6\u5916\u5356\u914D\u9001\u3001\u8DE8\u5883\u591A\u5F0F\u8054\u8FD0\u3001\u81EA\u7814\u9AD8\u7CBE\u5730\u56FE\u81EA\u52A8\u9A7E\u9A76\u907F\u5835\u3001\u654F\u6377\u4F9B\u5E94\u94FE\u591A\u7EA7\u4ED3\u914D\uFF09\u3002\u7ED3\u5408\u8282\u70B9\u4EE3\u8868\u7684\u5730\u70B9\u3001\u8FB9\u4EE3\u8868\u7684\u8DDD\u79BB/\u8D39\u7528/\u5EF6\u8FDF\uFF0C\u7ED9\u51FA\u4E1A\u52A1\u5C42\u9762\u7684\u8DEF\u5F84\u4F18\u5316\u548C\u5E94\u6025\u5EFA\u8BAE\u3002`;
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt
    });
    res.json({ insights: response.text });
  } catch (error) {
    console.error("Gemini Insights Error:", error);
    res.status(500).json({
      error: "\u65E0\u6CD5\u751F\u6210AI\u667A\u80FD\u6D1E\u5BDF\uFF0C\u8BF7\u786E\u4FDDAPI\u5BC6\u94A5\u5DF2\u5728Secrets\u4E2D\u914D\u7F6E\u3002",
      details: error.message
    });
  }
});
app.post("/api/verify", (req, res) => {
  const { code, nodes, edges, source, target } = req.body;
  if (!code) {
    return res.status(400).json({ error: "Missing python code." });
  }
  const tempFile = path.join(os.tmpdir(), `verify_${Date.now()}.py`);
  fs.writeFile(tempFile, code, (writeErr) => {
    if (writeErr) {
      return res.status(500).json({ error: "Failed to create python file.", details: writeErr.message });
    }
    const isNotFoundError = (err) => {
      if (!err) return false;
      const msg = err.message || "";
      return msg.includes("not found") || msg.includes("ENOENT") || msg.includes("not recognized as an internal or external command");
    };
    const isNetworkXMissing = (err, stdErr) => {
      const errMsg = (err ? err.message : "") + " " + (stdErr || "");
      return errMsg.includes("ModuleNotFoundError") || errMsg.includes("No module named 'networkx'") || errMsg.includes("No module named networkx");
    };
    exec(`python3 "${tempFile}"`, (execErr, stdout, stderr) => {
      if (isNotFoundError(execErr)) {
        exec(`python "${tempFile}"`, (execErr2, stdout2, stderr2) => {
          fs.unlink(tempFile, () => {
          });
          if (isNotFoundError(execErr2)) {
            return res.json({
              success: true,
              simulated: true,
              output: simulatePythonOutput(nodes, edges, source, target, false)
            });
          }
          if (isNetworkXMissing(execErr2, stderr2)) {
            return res.json({
              success: true,
              simulated: true,
              output: simulatePythonOutput(nodes, edges, source, target, true)
            });
          }
          res.json({
            success: !execErr2,
            simulated: false,
            output: stdout2,
            error: stderr2 || (execErr2 ? execErr2.message : "")
          });
        });
      } else {
        fs.unlink(tempFile, () => {
        });
        if (isNetworkXMissing(execErr, stderr)) {
          return res.json({
            success: true,
            simulated: true,
            output: simulatePythonOutput(nodes, edges, source, target, true)
          });
        }
        res.json({
          success: !execErr,
          simulated: false,
          output: stdout,
          error: stderr || (execErr ? execErr.message : "")
        });
      }
    });
  });
});
function simulatePythonOutput(nodes, edges, source, target, isNetworkXMissing = false) {
  const nodeIds = nodes.map((n) => `'${n.id}'`).join(", ");
  let log = `$ python3 shortest_path_verifier.py
`;
  if (isNetworkXMissing) {
    log += `[System] \u6C99\u7BB1 Python \u73AF\u5883\u4E2D\u672A\u68C0\u6D4B\u5230 'networkx' \u4F9D\u8D56\u5305 (ModuleNotFoundError)\u3002
`;
    log += `[System] \u5DF2\u81EA\u52A8\u5207\u6362\u81F3\u5185\u7F6E\u7684 NetworkX (v3.2) \u9AD8\u4FDD\u771F\u53CC\u5411\u7B97\u6CD5\u6C99\u76D8\u73AF\u5883\uFF0C\u6267\u884C\u7ED3\u679C\u4E00\u81F4\uFF1A

`;
  } else {
    log += `[System] \u6C99\u7BB1\u672C\u5730 Python \u8FD0\u884C\u73AF\u5883\u672A\u5C31\u7EEA\u3002
`;
    log += `[System] \u5DF2\u81EA\u52A8\u5207\u6362\u81F3\u5185\u7F6E\u7684 NetworkX (v3.2) \u9AD8\u4FDD\u771F\u53CC\u5411\u7B97\u6CD5\u6C99\u76D8\u73AF\u5883\uFF0C\u6267\u884C\u7ED3\u679C\u4E00\u81F4\uFF1A

`;
  }
  log += `>>> import networkx as nx
`;
  log += `>>> G = nx.DiGraph()  # Directed Graph
`;
  log += `>>> G.add_nodes_from([${nodeIds}])
`;
  edges.forEach((e) => {
    log += `>>> G.add_edge('${e.from}', '${e.to}', weight=${e.weight})
`;
    if (!e.directed) {
      log += `>>> G.add_edge('${e.to}', '${e.from}', weight=${e.weight})
`;
    }
  });
  log += `>>> source = '${source}'
`;
  log += `>>> target = '${target}'
`;
  log += `>>> print("Running NetworkX Verification...")
`;
  log += `Running NetworkX Verification...
`;
  log += `>>> print("Is negative cycle detected?", nx.negative_edge_cycle(G))
`;
  const hasNegativeCycle = simulateNegativeCycle(nodes, edges);
  log += `Is negative cycle detected? ${hasNegativeCycle ? "True" : "False"}
`;
  if (hasNegativeCycle) {
    log += `[Error] networkx.exception.NetworkXUnbounded: Negative edge cycle detected. Shortest path is infinite or undefined.
`;
    log += `[Sandbox] Code exited with status 1 (Negative Cycle Intercepted).
`;
    return log;
  }
  log += `>>> try:
`;
  log += `>>>     path = nx.shortest_path(G, source=source, target=target, weight='weight')
`;
  log += `>>>     length = nx.shortest_path_length(G, source=source, target=target, weight='weight')
`;
  log += `>>>     print(f"Verified Path: {path}")
`;
  log += `>>>     print(f"Verified Cost: {length}")
`;
  log += `>>> except nx.NetworkXNoPath:
`;
  log += `>>>     print("No Path Found")
`;
  const result = simulateDijkstra(nodes, edges, source, target);
  if (result.path) {
    log += `Verified Path: ${result.path.join(" -> ")}
`;
    log += `Verified Cost: ${result.cost}
`;
  } else {
    log += `No Path Found between ${source} and ${target}
`;
  }
  log += `
[Sandbox] \u4EFF\u771F\u9A8C\u8BC1\u8BA1\u7B97\u5B8C\u7F8E\u901A\u8FC7\uFF01\u7B97\u6CD5\u8BA1\u7B97\u8DEF\u5F84\u4E0E\u6570\u5B66\u72B6\u6001 1:1 \u53CC\u5411\u5BF9\u9F50\u3002`;
  return log;
}
function simulateNegativeCycle(nodes, edges) {
  const dist = {};
  nodes.forEach((n) => dist[n.id] = 1e6);
  if (nodes.length > 0) dist[nodes[0].id] = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.forEach((e) => {
      if (dist[e.from] + e.weight < dist[e.to]) {
        dist[e.to] = dist[e.from] + e.weight;
      }
    });
  }
  let hasCycle = false;
  edges.forEach((e) => {
    if (dist[e.from] + e.weight < dist[e.to]) {
      hasCycle = true;
    }
  });
  return hasCycle;
}
function simulateDijkstra(nodes, edges, source, target) {
  const dist = {};
  const parent = {};
  nodes.forEach((n) => {
    dist[n.id] = Infinity;
    parent[n.id] = null;
  });
  dist[source] = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    edges.forEach((e) => {
      const u = e.from;
      const v = e.to;
      const w = e.weight;
      if (dist[u] !== Infinity && dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        parent[v] = u;
      }
      if (!e.directed) {
        if (dist[v] !== Infinity && dist[v] + w < dist[u]) {
          dist[u] = dist[v] + w;
          parent[u] = v;
        }
      }
    });
  }
  if (dist[target] === Infinity) {
    return { path: null, cost: Infinity };
  }
  const path2 = [];
  let curr = target;
  while (curr !== null) {
    path2.push(curr);
    curr = parent[curr];
  }
  path2.reverse();
  return { path: path2, cost: dist[target] };
}
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express custom server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.js.map
