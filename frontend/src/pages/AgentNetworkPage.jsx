import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Brain, CheckCircle2, Database, FileText, Network, Search, ShieldCheck, Sparkles } from "lucide-react";

const ICON_MAP = {
  supervisor: Brain,
  memory: Database,
  research: Search,
  analysis: Sparkles,
  writer: FileText,
  reviewer: ShieldCheck,
};

const PIPELINE_ORDER = ["supervisor", "memory", "research", "analysis", "writer", "reviewer"];

function statusStyle(status) {
  switch (status) {
    case "running":
      return {
        badge: "bg-violet-500/25 border-violet-400 text-violet-200 animate-pulse",
        card: "border-violet-400 shadow-[0_0_28px_rgba(139,92,246,0.38)]",
      };
    case "completed":
      return {
        badge: "bg-emerald-500/20 border-emerald-400/50 text-emerald-200",
        card: "border-emerald-500/40",
      };
    case "failed":
      return {
        badge: "bg-rose-500/20 border-rose-400/50 text-rose-200",
        card: "border-rose-500/45",
      };
    case "waiting_approval":
      return {
        badge: "bg-amber-500/20 border-amber-400/50 text-amber-200",
        card: "border-amber-400/60 shadow-[0_0_24px_rgba(245,158,11,0.28)]",
      };
    default:
      return {
        badge: "bg-zinc-800 border-zinc-700 text-zinc-300",
        card: "border-zinc-800",
      };
  }
}

export default function AgentNetworkPage({ agents, onRefresh }) {
  const [selectedId, setSelectedId] = useState("supervisor");

  const orderedAgents = PIPELINE_ORDER.map(
    (id) => agents.find((a) => a.id === id) || { id, name: id, role: "", responsibility: "", status: "idle", completed_tasks: 0 }
  );
  const selectedAgent = orderedAgents.find((a) => a.id === selectedId) || orderedAgents[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Network className="w-5 h-5 text-violet-400" /> Interactive Agent Network
          </h1>
          <p className="text-xs text-zinc-400">
            Click any node in the LangGraph topology to inspect its role, status, and execution telemetry.
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 cursor-pointer"
        >
          Refresh Node States
        </button>
      </div>

      {/* Animated Topology Canvas */}
      <div className="nexus-card rounded-2xl p-6 overflow-x-auto space-y-5">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>Hub-and-Spoke Delegation Topology</span>
          <span className="text-violet-300">Supervisor &harr; Workers &harr; Reviewer</span>
        </div>

        <div className="flex items-center gap-2 min-w-[820px]">
          {orderedAgents.map((ag, idx) => {
            const Icon = ICON_MAP[ag.id] || Brain;
            const isSelected = selectedId === ag.id;
            const active = ag.status === "running" || ag.status === "waiting_approval";
            return (
              <div key={ag.id} className="flex items-center gap-2 flex-1">
                <button
                  onClick={() => setSelectedId(ag.id)}
                  className={`flex-1 rounded-2xl border p-3.5 text-center transition-all cursor-pointer ${
                    isSelected
                      ? "bg-violet-500/20 border-violet-400 shadow-[0_0_24px_rgba(139,92,246,0.38)]"
                      : active
                      ? "bg-blue-500/15 border-blue-400/60"
                      : "bg-zinc-900/75 border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <Icon className={`w-5 h-5 mx-auto mb-1.5 ${isSelected || active ? "text-violet-300" : "text-zinc-400"}`} />
                  <div className="text-xs font-bold text-white">{ag.name.replace(" Agent", "")}</div>
                  <div className="text-[10px] uppercase text-violet-300 mt-0.5">{ag.status}</div>
                </button>
                {idx < orderedAgents.length - 1 && (
                  <motion.div
                    animate={{ opacity: [0.35, 1, 0.35], x: [0, 3, 0] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    <ArrowRight className="w-4 h-4 text-violet-400 shrink-0" />
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>

        {/* Selected Node Inspector */}
        {selectedAgent && (
          <div className="rounded-xl bg-[#07070c] border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1 max-w-2xl">
              <div className="text-sm font-bold text-white">
                {selectedAgent.name} — <span className="text-violet-300">{selectedAgent.role}</span>
              </div>
              <p className="text-zinc-400">{selectedAgent.responsibility}</p>
            </div>
            <div className="text-right space-y-1">
              <div className="text-zinc-300">
                Completed Executions: <strong className="text-white">{selectedAgent.completed_tasks}</strong>
              </div>
              <div className="text-zinc-500">
                Last Run: {selectedAgent.last_execution_at ? new Date(selectedAgent.last_execution_at).toLocaleString() : "Never"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 6 Node Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {orderedAgents.map((ag) => {
          const Icon = ICON_MAP[ag.id] || Brain;
          const st = statusStyle(ag.status);
          return (
            <button
              key={ag.id}
              onClick={() => setSelectedId(ag.id)}
              className={`text-left nexus-card nexus-card-interactive rounded-2xl p-5 space-y-3 border cursor-pointer ${st.card}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-violet-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{ag.name}</h3>
                    <div className="text-[11px] text-zinc-400">{ag.role}</div>
                  </div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase font-semibold border ${st.badge}`}>
                  {ag.status.replaceAll("_", " ")}
                </span>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{ag.responsibility}</p>

              <div className="pt-2 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Completed runs: <strong className="text-zinc-200">{ag.completed_tasks}</strong>
                </span>
                <span>{ag.last_execution_at ? new Date(ag.last_execution_at).toLocaleTimeString() : "Idle"}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
