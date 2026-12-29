import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eraser,
  FileText,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import MarkdownView from "../components/MarkdownView";
import { api } from "../services/api";

const EXAMPLES = [
  "Research the latest trends in Generative AI and prepare a detailed report.",
  "Compare SQLite, PostgreSQL, and ChromaDB for AI agent persistent memory architecture.",
  "Draft an architectural checklist and deploy plan for a containerized FastAPI microservice.",
];

const PIPELINE_STEPS = ["supervisor", "memory", "research", "analysis", "writer", "reviewer"];

export default function WorkspacePage({ activeTaskId, onSelectTask, onRefreshGlobal }) {
  const [promptText, setPromptText] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(true);
  const [requireApproval, setRequireApproval] = useState(true);
  const [taskDetail, setTaskDetail] = useState(null);
  const [recentTasks, setRecentTasks] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [copied, setCopied] = useState(false);
  const unsubRef = useRef(null);

  const loadTask = async (id) => {
    try {
      const detail = await api.getTaskDetail(id);
      setTaskDetail(detail);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const refreshHistory = async () => {
    try {
      const res = await api.listTasks({ limit: 8 });
      setRecentTasks(res.items || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void refreshHistory();
  }, []);

  useEffect(() => {
    if (!activeTaskId) return;
    void loadTask(activeTaskId);

    unsubRef.current?.();
    unsubRef.current = api.subscribeTaskEvents(activeTaskId, () => {
      void loadTask(activeTaskId);
      void refreshHistory();
      void onRefreshGlobal();
    });

    const interval = setInterval(() => {
      void loadTask(activeTaskId);
    }, 2200);

    return () => {
      clearInterval(interval);
      unsubRef.current?.();
    };
  }, [activeTaskId]);

  const handleRunTask = async () => {
    if (!promptText.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await api.createTask({
        description: promptText.trim(),
        use_web_search: useWebSearch,
        require_approval_for_sensitive: requireApproval,
      });
      setTaskDetail(created);
      onSelectTask(created.id);
      await refreshHistory();
      await onRefreshGlobal();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStopTask = async () => {
    if (!taskDetail?.id) return;
    const updated = await api.cancelTask(taskDetail.id);
    setTaskDetail(updated);
    await refreshHistory();
    await onRefreshGlobal();
  };

  const handleDecision = async (decision) => {
    if (!taskDetail?.id) return;
    const updated = await api.decideApproval(taskDetail.id, decision);
    setTaskDetail(updated);
    await onRefreshGlobal();
  };

  const copyReport = async () => {
    if (!taskDetail?.final_result) return;
    await navigator.clipboard.writeText(taskDetail.final_result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadMarkdown = () => {
    if (!taskDetail?.final_result) return;
    const blob = new Blob([taskDetail.final_result], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${taskDetail.id || "nexus_report"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isRunning = taskDetail && (taskDetail.status === "running" || taskDetail.status === "pending");
  const pendingApproval = taskDetail?.approvals?.find((a) => a.status === "pending");
  const completedAgentIds = new Set((taskDetail?.executions || []).filter((e) => e.status === "completed").map((e) => e.agent_id));

  return (
    <div className="space-y-6">
      {/* Task Input Console */}
      <div className="nexus-card rounded-2xl p-6 space-y-4 border-violet-500/35">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase tracking-[0.18em] text-violet-300 font-semibold">
              Multi-Agent Prompt Console
            </span>
            <h1 className="text-xl md:text-2xl font-bold text-white mt-0.5">
              What would you like your AI agents to accomplish?
            </h1>
          </div>
          {isRunning && (
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/45 text-violet-200 text-xs font-semibold">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Orchestrating Agents...
            </span>
          )}
        </div>

        <textarea
          rows={4}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          placeholder="Describe a complex task..."
          className="w-full rounded-2xl bg-[#06060b] border border-zinc-800 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 p-4 text-sm text-white placeholder:text-zinc-500 outline-none resize-y transition"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useWebSearch}
                onChange={(e) => setUseWebSearch(e.target.checked)}
                className="accent-violet-500"
              />
              Enable Web Search (Research Agent)
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={(e) => setRequireApproval(e.target.checked)}
                className="accent-violet-500"
              />
              Human Approval for Sensitive Actions
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPromptText("")}
              className="px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs text-zinc-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" /> Clear
            </button>
            {isRunning && (
              <button
                type="button"
                onClick={() => void handleStopTask()}
                className="px-3.5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-xs text-rose-200 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" /> Stop Task
              </button>
            )}
            <button
              type="button"
              disabled={submitting || !promptText.trim()}
              onClick={() => void handleRunTask()}
              className="nexus-glow-btn px-5 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> {submitting ? "Dispatching..." : "Run Task"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[11px] text-zinc-500">Suggested tasks:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setPromptText(ex)}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-violet-500/35 text-zinc-300 cursor-pointer text-left transition"
            >
              {ex}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Live Agent Collaboration Bar */}
      {taskDetail && (
        <div className="nexus-card rounded-2xl p-4 overflow-x-auto">
          <div className="flex items-center justify-between gap-2 min-w-[640px]">
            {PIPELINE_STEPS.map((ag) => {
              const done = completedAgentIds.has(ag);
              const waiting = pendingApproval && ag === "supervisor";
              return (
                <div
                  key={ag}
                  className={`flex-1 mx-1 rounded-xl border px-3 py-2 text-center text-xs ${
                    waiting
                      ? "bg-amber-500/15 border-amber-400 text-amber-200"
                      : done
                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                      : isRunning
                      ? "bg-violet-500/10 border-violet-500/30 text-violet-200"
                      : "bg-zinc-900/70 border-zinc-800 text-zinc-400"
                  }`}
                >
                  <div className="font-semibold capitalize">{ag}</div>
                  <div className="text-[10px] uppercase mt-0.5">
                    {waiting ? "approval" : done ? "completed" : isRunning ? "queued" : "idle"}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* HITL Gate */}
      {pendingApproval && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/45 p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <ShieldAlert className="w-5 h-5" /> Human Approval Required
          </div>
          <div className="text-xs text-zinc-200 space-y-1">
            <div><strong>Agent Requesting Approval:</strong> {pendingApproval.agent_id} Agent</div>
            <div><strong>Requested Action:</strong> {pendingApproval.action}</div>
            <div><strong>Reason:</strong> {pendingApproval.reason}</div>
          </div>
          <div className="flex gap-2.5 pt-1">
            <button
              onClick={() => void handleDecision("approved")}
              className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Approve &amp; Resume
            </button>
            <button
              onClick={() => void handleDecision("rejected")}
              className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 text-rose-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <XCircle className="w-4 h-4" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* Execution Timeline & Final Output */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          {taskDetail ? (
            <>
              <div className="nexus-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div>
                    <span className="text-[11px] text-violet-400 font-semibold">{taskDetail.id}</span>
                    <h2 className="text-base font-bold text-white">{taskDetail.title}</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 uppercase font-semibold text-violet-300">
                      {taskDetail.status}
                    </span>
                    {taskDetail.execution_time_ms > 0 && (
                      <span className="text-xs text-zinc-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" /> {(taskDetail.execution_time_ms / 1000).toFixed(2)}s
                      </span>
                    )}
                  </div>
                </div>

                {taskDetail.error_message && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3 text-xs text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{taskDetail.error_message}</span>
                  </div>
                )}

                {taskDetail.subtasks?.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-zinc-300">Supervisor Subtasks</div>
                    <div className="grid sm:grid-cols-2 gap-1.5">
                      {taskDetail.subtasks.map((st, idx) => (
                        <div key={idx} className="rounded-lg bg-zinc-900/75 border border-zinc-800 px-3 py-1.5 text-[11px] text-zinc-300">
                          {idx + 1}. {st}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <div className="text-xs font-semibold text-zinc-300">Agent Collaboration Timeline</div>
                  {(taskDetail.executions || []).length === 0 ? (
                    <p className="text-xs text-zinc-500">No execution steps recorded for this task.</p>
                  ) : (
                    taskDetail.executions.map((ex) => (
                      <div key={ex.id} className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs border-b border-zinc-800/80 pb-1.5">
                          <span className="font-semibold text-violet-300 uppercase">{ex.agent_id} Agent</span>
                          <span className="text-[11px] text-zinc-400">
                            {ex.status} · {ex.execution_time} ms
                          </span>
                        </div>
                        <MarkdownView content={ex.output} />
                      </div>
                    ))
                  )}
                </div>
              </div>

              {taskDetail.final_result && (
                <div className="nexus-card rounded-2xl p-5 space-y-3 border-violet-500/45">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-violet-400" /> Final Deliverable
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => void copyReport()}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        onClick={downloadMarkdown}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Save .md
                      </button>
                      <a
                        href={api.getTaskPdfUrl(taskDetail.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/35 border border-violet-500/40 text-xs text-violet-200 flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" /> Export PDF
                      </a>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#06060b] border border-zinc-800 p-4">
                    <MarkdownView content={taskDetail.final_result} />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="nexus-card rounded-2xl p-10 text-center space-y-2">
              <Sparkles className="w-8 h-8 text-violet-400/50 mx-auto" />
              <div className="text-sm font-semibold text-zinc-200">Workspace Ready</div>
              <p className="text-xs text-zinc-400">
                Submit a complex objective above or pick a recent task from the sidebar to view live agent outputs.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 nexus-card rounded-2xl p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Task Execution History</div>
          {recentTasks.length === 0 ? (
            <p className="text-xs text-zinc-500">No tasks executed yet.</p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {recentTasks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectTask(t.id)}
                  className={`w-full text-left rounded-xl p-3 border text-xs transition cursor-pointer ${
                    taskDetail?.id === t.id
                      ? "bg-violet-500/15 border-violet-500/50 text-white"
                      : "bg-zinc-900/70 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="font-semibold truncate">{t.title}</div>
                  <div className="flex justify-between text-[10px] text-zinc-400 mt-1">
                    <span className="uppercase text-violet-300">{t.status}</span>
                    <span>{new Date(t.created_at).toLocaleTimeString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
