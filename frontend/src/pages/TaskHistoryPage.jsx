import { useMemo, useState } from "react";
import { ArrowUpRight, FileText, History, Search } from "lucide-react";
import { api } from "../services/api";

export default function TaskHistoryPage({ tasks, onOpenTask }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (tasks || []).filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortOrder === "slowest") return (b.execution_time_ms || 0) - (a.execution_time_ms || 0);
      if (sortOrder === "fastest") return (a.execution_time_ms || 0) - (b.execution_time_ms || 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [tasks, search, statusFilter, sortOrder]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <History className="w-5 h-5 text-violet-400" /> Task Execution History
        </h1>
        <p className="text-xs text-zinc-400">Search, filter, and reopen past multi-agent tasks stored in SQLite.</p>
      </div>

      <div className="nexus-card rounded-2xl p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by task ID, title, or prompt..."
            className="w-full bg-[#07070c] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-violet-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#07070c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200"
        >
          <option value="">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="running">Running</option>
          <option value="waiting_approval">Waiting Approval</option>
          <option value="failed">Failed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="bg-[#07070c] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200"
        >
          <option value="newest">Newest First</option>
          <option value="slowest">Longest Duration</option>
          <option value="fastest">Fastest Duration</option>
        </select>
      </div>

      <div className="nexus-card rounded-2xl p-5 overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-xs text-zinc-400">No matching tasks found.</div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="text-zinc-400 border-b border-zinc-800">
              <tr>
                <th className="py-2 pr-3">Task &amp; ID</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Agents Involved</th>
                <th className="py-2 pr-3">Duration</th>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-zinc-900/50">
                  <td className="py-3 pr-3 max-w-xs">
                    <div className="font-semibold text-white truncate">{t.title}</div>
                    <div className="text-[11px] text-zinc-500">{t.id}</div>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-violet-300 text-[10px] uppercase font-semibold">
                      {t.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-zinc-300">
                    {(t.agents_involved || []).length > 0 ? t.agents_involved.join(", ") : "—"}
                  </td>
                  <td className="py-3 pr-3 text-zinc-300">
                    {t.execution_time_ms ? `${(t.execution_time_ms / 1000).toFixed(2)}s` : "—"}
                  </td>
                  <td className="py-3 pr-3 text-zinc-400">{new Date(t.created_at).toLocaleString()}</td>
                  <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                    <a
                      href={api.getTaskPdfUrl(t.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 inline-flex items-center gap-1"
                      title="Export Task PDF"
                    >
                      <FileText className="w-3 h-3" /> PDF
                    </a>
                    <button
                      onClick={() => onOpenTask(t.id)}
                      className="px-2.5 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      Open <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
