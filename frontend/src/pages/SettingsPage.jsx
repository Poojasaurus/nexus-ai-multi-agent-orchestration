import { useState } from "react";
import { CheckCircle2, KeyRound, Settings, Trash2 } from "lucide-react";
import { api } from "../services/api";

export default function SettingsPage({ settingsInfo, userId, onChangeUserId, onRefreshGlobal }) {
  const [selectedModel, setSelectedModel] = useState(settingsInfo?.openai_model || "gpt-4o-mini");
  const [statusMsg, setStatusMsg] = useState(null);

  const saveModel = async () => {
    const res = await api.updateSettings({ openai_model: selectedModel });
    setStatusMsg(`Updated active OpenAI model to ${res.openai_model}.`);
    await onRefreshGlobal();
  };

  const clearHistory = async () => {
    const res = await api.clearTasks();
    setStatusMsg(`Cleared ${res.deleted_tasks} stored task record(s) from SQLite.`);
    await onRefreshGlobal();
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-violet-400" /> Workspace Settings
        </h1>
        <p className="text-xs text-zinc-400">Backend-managed API status, model preferences, and memory isolation.</p>
      </div>

      {/* API Configuration Guide */}
      <div className="nexus-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-violet-400" /> OpenAI API Configuration Status
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
              settingsInfo?.openai_configured ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"
            }`}
          >
            {settingsInfo?.openai_configured ? "Configured in Backend" : "API Key Missing"}
          </span>
        </div>

        <p className="text-xs text-zinc-400">
          API keys are never stored in browser JavaScript or exposed in the frontend. Configure credentials in{" "}
          <code className="px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-200">NEXUS-AI/.env</code>:
        </p>
        <pre className="rounded-xl bg-[#07070c] border border-zinc-800 p-3 text-[11px] text-zinc-300 overflow-x-auto">
{`OPENAI_API_KEY=sk-your-key-here
OPENAI_MODEL=gpt-4o-mini
TAVILY_API_KEY=optional-search-key`}
        </pre>

        <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1">Active OpenAI Model</label>
            <div className="flex gap-2">
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="flex-1 bg-[#07070c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
              >
                {(settingsInfo?.available_models || ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "gpt-4.1"]).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <button
                onClick={() => void saveModel()}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1">Isolated Memory Scope (User ID)</label>
            <input
              value={userId}
              onChange={(e) => onChangeUserId(e.target.value || "default_user")}
              className="w-full bg-[#07070c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Infrastructure & Cleanup */}
      <div className="nexus-card rounded-2xl p-5 space-y-3 text-xs">
        <div className="flex justify-between py-1.5 border-b border-zinc-800">
          <span className="text-zinc-400">SQLite Database</span>
          <span className="text-zinc-200 uppercase font-semibold">{settingsInfo?.database_dialect || "sqlite"}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-zinc-800">
          <span className="text-zinc-400">ChromaDB Vector Memory</span>
          <span className="text-blue-300 font-semibold">
            {settingsInfo?.memory?.chromadb_available ? "Active Persistent Store" : "SQLite Fallback"}
          </span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-zinc-800">
          <span className="text-zinc-400">Search Provider</span>
          <span className="text-zinc-200 uppercase">{settingsInfo?.search_provider || "duckduckgo"}</span>
        </div>
        <div className="pt-2 flex justify-end">
          <button
            onClick={() => void clearHistory()}
            className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Task History
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-4 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {statusMsg}
        </div>
      )}
    </div>
  );
}
