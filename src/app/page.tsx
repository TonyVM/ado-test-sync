"use client";

import { useState, useEffect } from "react";
import { Settings, Play, CheckCircle2, XCircle, AlertCircle, RefreshCw, Server, Search, ExternalLink } from "lucide-react";

interface TestRun {
  id: number;
  name: string;
  url: string;
  state: string;
  createdDate?: string;
  startedDate?: string;
  webAccessUrl?: string;
}

export default function Dashboard() {
  const [pat, setPat] = useState("");
  const [org, setOrg] = useState("");
  const [project, setProject] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testRuns, setTestRuns] = useState<TestRun[]>([]);
  const [selectedRuns, setSelectedRuns] = useState<Set<number>>(new Set());
  const [message, setMessage] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Load configuration from localStorage
  useEffect(() => {
    const savedPat = localStorage.getItem("ado_pat");
    const savedOrg = localStorage.getItem("ado_org");
    const savedProj = localStorage.getItem("ado_project");
    if (savedPat) setPat(savedPat);
    if (savedOrg) setOrg(savedOrg);
    if (savedProj) setProject(savedProj);
  }, []);

  const saveConfig = () => {
    localStorage.setItem("ado_pat", pat);
    localStorage.setItem("ado_org", org);
    localStorage.setItem("ado_project", project);
    setIsConnected(true);
    setMessage({ type: "success", text: "Credenciales guardadas y aplicadas." });
    setTimeout(() => setMessage(null), 3000);
  };

  const adoFetch = async (url: string, method: string = "GET", data?: any) => {
    const response = await fetch("/api/ado", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, pat, method, data }),
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || err.details || "API Error");
    }
    return response.json();
  };

  const fetchInProgressRuns = async () => {
    if (!org || !project || !pat) {
      setMessage({ type: "error", text: "Please configure PAT, Org, and Project first." });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const encodedOrg = encodeURIComponent(org);
      const encodedProject = encodeURIComponent(project);
      
      // First, get runs. We request max 100 recent runs.
      const runUrl = `https://dev.azure.com/${encodedOrg}/${encodedProject}/_apis/test/runs?api-version=7.0&$top=100`;
      const res = await adoFetch(runUrl);
      const runs: TestRun[] = res.value || [];
      
      // Filter those that are InProgress
      const inProgress = runs.filter((r) => r.state === "InProgress" || r.state === "NeedsInvestigation");
      setTestRuns(inProgress);
      setSelectedRuns(new Set());
      if (inProgress.length === 0) {
        setMessage({ type: "info", text: "No se encontraron ejecuciones (Test Runs) en estado In progress." });
      }
    } catch (error: any) {
      setMessage({ type: "error", text: `Error: ${error.message}` });
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (id: number) => {
    const newSet = new Set(selectedRuns);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedRuns(newSet);
  };

  const toggleAll = () => {
    if (selectedRuns.size === testRuns.length) setSelectedRuns(new Set());
    else setSelectedRuns(new Set(testRuns.map((r) => r.id)));
  };

  const syncSelectedRuns = async () => {
    if (selectedRuns.size === 0) return;
    setSyncing(true);
    setMessage(null);
    
    let successCount = 0;
    try {
      const encodedOrg = encodeURIComponent(org);
      const encodedProject = encodeURIComponent(project);
      
      for (const runId of Array.from(selectedRuns)) {
        // To complete a run, we PATCH its state to 'Completed'
        const patchUrl = `https://dev.azure.com/${encodedOrg}/${encodedProject}/_apis/test/runs/${runId}?api-version=7.0`;
        await adoFetch(patchUrl, "PATCH", { state: "Completed" });
        successCount++;
      }
      setMessage({ type: "success", text: `¡Se completaron exitosamente ${successCount} ejecuciones y Test Points sincronizados!` });
      // Remove successful runs from the list
      setTestRuns((prev) => prev.filter((r) => !selectedRuns.has(r.id)));
      setSelectedRuns(new Set());
    } catch (error: any) {
      setMessage({ type: "error", text: `Ocurrió un error sincronizando: ${error.message}` });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen p-8">
      <header className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600/20 p-2 rounded-xl">
            <RefreshCw className="text-blue-500 w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">
              ADO Test Sync
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Fix 'In progress' stuck test cases</p>
          </div>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Configuration */}
        <div className="lg:col-span-1 space-y-6">
          <div className="glass flex flex-col p-6 rounded-2xl">
            <div className="flex items-center gap-2 mb-4">
              <Settings className="w-5 h-5 text-gray-400" />
              <h2 className="text-lg font-semibold">Configuración</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Organización</label>
                <input
                  type="text"
                  className="glass-input w-full"
                  placeholder="ej. myorganization"
                  value={org}
                  onChange={(e) => setOrg(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Proyecto</label>
                <input
                  type="text"
                  className="glass-input w-full"
                  placeholder="ej. MyWebProject"
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Personal Access Token</label>
                <input
                  type="password"
                  className="glass-input w-full"
                  placeholder="••••••••••••••"
                  value={pat}
                  onChange={(e) => setPat(e.target.value)}
                />
              </div>
              <button onClick={saveConfig} className="btn-primary w-full mt-4 flex justify-center items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                Guardar Configuración
              </button>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="lg:col-span-3 flex flex-col">
          <div className="glass-card flex-1 p-6 flex flex-col min-h-[500px]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <Server className="w-5 h-5 text-blue-400" /> Test Cases en Curso (In Progress)
              </h2>
              <div className="flex gap-3">
                <button
                  onClick={fetchInProgressRuns}
                  disabled={loading}
                  className="glass-input hover:bg-white/10 flex items-center gap-2 transition"
                >
                  <Search className={`w-4 h-4 ${loading ? "animate-spin text-blue-400" : ""}`} />
                  Buscar Casos
                </button>
                <button
                  onClick={syncSelectedRuns}
                  disabled={selectedRuns.size === 0 || syncing}
                  className={`btn-primary flex items-center gap-2 ${
                    selectedRuns.size === 0 ? "opacity-50 cursor-not-allowed" : ""
                  }`}
                >
                  <Play className={`w-4 h-4 ${syncing ? "animate-pulse" : ""}`} />
                  {syncing ? "Sincronizando..." : `Sincronizar [${selectedRuns.size}]`}
                </button>
              </div>
            </div>

            {message && (
              <div
                className={`p-4 rounded-xl mb-4 flex items-center gap-3 backdrop-blur-md ${
                  message.type === "error"
                    ? "bg-red-500/10 border border-red-500/20 text-red-400"
                    : message.type === "success"
                    ? "bg-green-500/10 border border-green-500/20 text-green-400"
                    : "bg-blue-500/10 border border-blue-500/20 text-blue-400"
                }`}
              >
                {message.type === "error" ? <XCircle className="w-5 h-5" /> : message.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                <p className="text-sm font-medium">{message.text}</p>
              </div>
            )}

            {/* Table */}
            <div className="flex-1 overflow-auto rounded-xl border border-white/5 bg-black/10">
              <table className="w-full text-left border-collapse">
                <thead className="bg-black/30 sticky top-0 backdrop-blur-xl">
                  <tr>
                    <th className="p-4 w-12 text-center">
                      <input
                        type="checkbox"
                        checked={testRuns.length > 0 && selectedRuns.size === testRuns.length}
                        onChange={toggleAll}
                        className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500/50"
                      />
                    </th>
                    <th className="p-4 text-sm font-medium text-gray-400 uppercase tracking-wider">Run ID</th>
                    <th className="p-4 text-sm font-medium text-gray-400 uppercase tracking-wider">Nombre del Test Case</th>
                    <th className="p-4 text-sm font-medium text-gray-400 uppercase tracking-wider">Creado el</th>
                    <th className="p-4 text-sm font-medium text-gray-400 uppercase tracking-wider">Estado Actual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {testRuns.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-500">
                        {loading ? "Buscando datos en Azure DevOps..." : "Haz clic en Buscar Casos para obtener ejecuciones atascadas."}
                      </td>
                    </tr>
                  ) : (
                    testRuns.map((run) => (
                      <tr key={run.id} className="hover:bg-white/5 transition-colors group">
                        <td className="p-4 text-center">
                          <input
                            type="checkbox"
                            checked={selectedRuns.has(run.id)}
                            onChange={() => toggleSelection(run.id)}
                            className="w-4 h-4 rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500/50"
                          />
                        </td>
                        <td className="p-4 text-sm font-mono">
                          <a 
                            href={`https://dev.azure.com/${org}/${project}/_testManagement/runs?runId=${run.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1 w-fit"
                          >
                            #{run.id}
                            <ExternalLink className="w-3 h-3 opacity-70" />
                          </a>
                        </td>
                        <td className="p-4 font-medium text-gray-200">
                          {run.name} 
                        </td>
                        <td className="p-4 text-sm text-gray-400">
                          {run.createdDate || run.startedDate ? new Date(run.createdDate || run.startedDate || "").toLocaleString() : "Sin fecha"}
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-500 border border-yellow-500/20">
                            {run.state}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
