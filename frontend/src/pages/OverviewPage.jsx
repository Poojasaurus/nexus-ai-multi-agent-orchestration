import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ArrowRight, Bot, CheckCircle2, Clock, ListChecks, PlayCircle, Sparkles } from "lucide-react";

const PIPELINE = ["Supervisor", "Memory", "Research", "Analysis", "Writer", "Reviewer"];

export default function OverviewPage({ analytics, tasks, agents, onOpenWorkspace, onOpenTask }) {
  const stats = [
    {
      label: "Total Tasks",
      value: analytics?.total_tasks ?? 0,
      icon: ListChecks,
      gradient: "from-violet-500/20 to-indigo-500/5 border-violet-500/30",
      valColor: "text-white",
    },
    {
      label: "Completed Tasks",
      value: analytics?.completed_tasks ?? 0,
      icon: CheckCircle2,
      gradient: "from-emerald-500/20 to-teal-500/5 border-emerald-500/30",
      valColor: "text-emerald-300",
    },
    {
      label: "Active Agents",
      value: analytics?.active_agents ?? 0,
      icon: Bot,
      gradient: "from-blue-500/20 to-cyan-500/5 border-blue-500/30",
      valColor: "text-blue-300",
    },
    {
      label: "Avg Execution Time",
      value: analytics?.avg_execution_time_ms ? `${(analytics.avg_execution_time_ms / 1000).toFixed(2)}s` : "0.00s",
      icon: Clock,
      gradient: "from-purple-500/20 to-fuchsia-500/5 border-purple-500/30",
      valColor: "text-violet-300",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="nexus-card rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-violet-500/30">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-violet-300 font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Multi-Agent Command Center
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white">Orchestration Overview</h1>
          <p className="text-xs md:text-sm text-zinc-400 max-w-2xl">
            Monitor specialized LangGraph agents, real SQLite execution metrics, ChromaDB recall, and Human-in-the-Loop approvals.
          </p>
        </div>
        <button
          onClick={onOpenWorkspace}
          className="nexus-glow-btn px-5 py-3 rounded-xl text-white text-xs font-semibold flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <PlayCircle className="w-4 h-4" /> Launch AI Task
        </button>
      </section>

      {/* Gradient KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className={`rounded-2xl bg-gradient-to-br ${s.gradient} border p-4 space-y-2 nexus-card-interactive`}
            >
              <div className="text-xs text-zinc-300 flex items-center justify-between">
                <span>{s.label}</span>
                <Icon className="w-4 h-4 text-violet-300" />
              </div>
              <div className={`text-2xl font-extrabold ${s.valColor}`}>{s.value}</div>
            </div>
          );
        })}
      </div>

      {/* Interactive Workflow Visualization Strip */}
      <div className="nexus-card rounded-2xl p-4 space-y-3 overflow-x-auto">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">LangGraph Supervisor Workflow</span>
          <span className="text-zinc-400">Conditional routing + HITL gate</span>
        </div>
        <div className="flex items-center gap-2 min-w-[700px]">
          {PIPELINE.map((name, i) => {
            const matched = (agents || []).find((a) => a.name.toLowerCase().includes(name.toLowerCase()));
            const isActive = matched && (matched.status === "running" || matched.status === "waiting_approval");
            return (
              <div key={name} className="flex items-center gap-2 flex-1">
                <div
                  className={`flex-1 rounded-xl border px-3 py-2 text-center transition ${
                    isActive
                      ? "bg-violet-500/20 border-violet-400 shadow-[0_0_16px_rgba(139,92,246,0.3)]"
                      : "bg-zinc-900/75 border-zinc-800"
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{name}</div>
                  <div className="text-[10px] uppercase text-violet-300 mt-0.5">
                    {matched?.status || "idle"}
                  </div>
                </div>
                {i < PIPELINE.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Charts + Agent Activity */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 nexus-card rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Task Execution &amp; Agent Runs</h2>
            <span className="text-[11px] text-zinc-400">Stored SQLite data</span>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.agent_performance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="agent" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#11111a", borderColor: "#3f3f46", fontSize: 12 }} />
                <Bar dataKey="completed_tasks" name="Completed Runs" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 nexus-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" /> Agent Status &amp; Recent Activity
          </h2>
          <div className="space-y-2">
            {(agents || []).map((a) => (
              <div key={a.id} className="rounded-xl bg-zinc-900/75 border border-zinc-800 px-3 py-2 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      a.status === "running"
                        ? "bg-violet-400 animate-ping"
                        : a.status === "completed"
                        ? "bg-emerald-400"
                        : a.status === "failed"
                        ? "bg-rose-400"
                        : "bg-zinc-600"
                    }`}
                  />
                  <div>
                    <div className="font-semibold text-white">{a.name}</div>
                    <div className="text-[11px] text-zinc-400">{a.role}</div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-full text-[10px] uppercase bg-zinc-800 text-violet-300 font-semibold">
                    {a.status}
                  </span>
                  <div className="text-[10px] text-zinc-500 mt-0.5">{a.completed_tasks} runs</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Tasks Empty State or Cards */}
      <div className="nexus-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Recent Tasks</h2>
          {(analytics?.daily_activity || []).length > 0 && (
            <span className="text-[11px] text-zinc-400">Latest {tasks.slice(0, 6).length} tasks</span>
          )}
        </div>
        {tasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#07070c]/60 p-8 text-center space-y-3">
            <Sparkles className="w-8 h-8 text-violet-400/60 mx-auto" />
            <div className="text-sm font-semibold text-white">No Tasks Executed Yet</div>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Real execution metrics appear here after you run a task in the AI Workspace.
            </p>
            <button
              onClick={onOpenWorkspace}
              className="nexus-glow-btn px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer"
            >
              Open AI Workspace
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {tasks.slice(0, 6).map((t) => (
              <button
                key={t.id}
                onClick={() => onOpenTask(t.id)}
                className="text-left rounded-xl bg-zinc-900/75 hover:bg-zinc-800/80 border border-zinc-800 hover:border-violet-500/45 p-3.5 space-y-1.5 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">{t.title}</span>
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-zinc-800 text-violet-300">
                    {t.status}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-2">{t.description}</p>
                <div className="text-[10px] text-zinc-500">
                  {t.id} · {t.execution_time_ms ? `${(t.execution_time_ms / 1000).toFixed(2)}s` : "pending"}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
