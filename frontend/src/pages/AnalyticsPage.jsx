import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";

export default function AnalyticsPage({ analytics }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-violet-400" /> Orchestration Analytics
        </h1>
        <p className="text-xs text-zinc-400">
          Computed strictly from persistent SQLite task and agent execution logs.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Tasks Executed</div>
          <div className="text-2xl font-bold text-white mt-1">{analytics?.total_tasks ?? 0}</div>
        </div>
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Completion Rate</div>
          <div className="text-2xl font-bold text-emerald-300 mt-1">{analytics?.completion_rate ?? 0}%</div>
        </div>
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Avg Execution Time</div>
          <div className="text-2xl font-bold text-blue-300 mt-1">
            {analytics?.avg_execution_time_ms ? `${(analytics.avg_execution_time_ms / 1000).toFixed(2)}s` : "0.00s"}
          </div>
        </div>
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Active Agents</div>
          <div className="text-2xl font-bold text-violet-300 mt-1">
            {analytics?.active_agents ?? 0} / {analytics?.total_agents ?? 6}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="nexus-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Agent Utilization &amp; Avg Latency (ms)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.agent_performance || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="agent" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <YAxis tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: "#11111a", borderColor: "#3f3f46", fontSize: 12 }} />
                <Bar dataKey="completed_tasks" name="Completed Runs" fill="#8b5cf6" radius={[5, 5, 0, 0]} />
                <Bar dataKey="avg_latency_ms" name="Avg Latency (ms)" fill="#3b82f6" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="nexus-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">Daily Task Activity</h2>
          <div className="h-64">
            {(analytics?.daily_activity || []).length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                Execute tasks to populate daily orchestration trends.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.daily_activity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="date" tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: "#a1a1aa", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#11111a", borderColor: "#3f3f46", fontSize: 12 }} />
                  <Area type="monotone" dataKey="tasks" stroke="#8b5cf6" fill="rgba(139,92,246,0.25)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
