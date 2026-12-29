import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Database,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Network,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "workspace", label: "AI Workspace", icon: Bot },
  { id: "network", label: "Agent Network", icon: Network },
  { id: "history", label: "Task History", icon: History },
  { id: "memory", label: "Memory Center", icon: Database },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function DashboardLayout({
  activePage,
  onSelectPage,
  onBackLanding,
  health,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const openaiReady = Boolean(health?.openai_configured);

  const handleSelect = (id) => {
    onSelectPage(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar & Mobile Header */}
      <aside className="w-full lg:w-68 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-800/80 bg-[#08080f]/95 backdrop-blur-xl flex flex-col justify-between z-30">
        <div>
          <div className="px-5 py-4 border-b border-zinc-800/80 flex items-center justify-between">
            <button onClick={onBackLanding} className="flex items-center gap-3 text-left cursor-pointer group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/30 to-blue-600/30 border border-violet-400/45 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.28)]">
                <Sparkles className="w-4 h-4 text-violet-300" />
              </div>
              <div>
                <div className="text-sm font-bold tracking-[0.16em] text-white group-hover:text-violet-300 transition">
                  NEXUS AI
                </div>
                <div className="text-[10px] text-zinc-400">Intelligence, Orchestrated.</div>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={onBackLanding}
                title="Landing Page"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800/80 cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-1.5 rounded-lg text-zinc-300 hover:bg-zinc-800/80 cursor-pointer"
                aria-label="Toggle Navigation"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <nav className={`p-3 space-y-1 ${mobileMenuOpen ? "block" : "hidden lg:block"}`}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-violet-600/25 via-indigo-600/20 to-blue-600/15 text-violet-100 border border-violet-500/45 shadow-[0_0_20px_rgba(139,92,246,0.2)]"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/80 border border-transparent"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? "text-violet-300" : "text-zinc-500"}`} />
                  <span className="truncate">{item.label}</span>
                  {active && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_8px_#a78bfa]" />}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 m-3 rounded-2xl bg-gradient-to-b from-zinc-900/80 to-zinc-950/90 border border-zinc-800/90 space-y-2.5 text-xs">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-violet-400" /> FastAPI Core
            </span>
            <span className={health ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"}>
              {health ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>OpenAI Model</span>
            <span className={openaiReady ? "text-emerald-400 font-semibold" : "text-amber-300 font-semibold"}>
              {openaiReady ? health.openai_model : "KEY NEEDED"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400">
            <span>ChromaDB</span>
            <span className={health?.memory?.chromadb_available ? "text-blue-300 font-semibold" : "text-amber-300"}>
              {health?.memory?.chromadb_available ? `${health.memory.count} docs` : "Fallback"}
            </span>
          </div>
          <div className="flex items-center justify-between text-zinc-400 pt-1.5 border-t border-zinc-800/80">
            <span>Storage</span>
            <span className="text-zinc-200 uppercase font-semibold text-[11px]">
              {health?.database_dialect || "sqlite"}
            </span>
          </div>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 md:p-7 space-y-5 overflow-y-auto">
        {!health && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                <strong>Backend API Offline / Not Connected:</strong> Running static frontend without a connected FastAPI backend. Start the backend locally (<code className="px-1 py-0.5 rounded bg-black/40">localhost:8001</code>) or set a free backend URL in <strong>Settings</strong>.
              </span>
            </div>
            <button
              onClick={() => handleSelect("settings")}
              className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-semibold cursor-pointer"
            >
              Connect Backend
            </button>
          </div>
        )}

        {health && !openaiReady && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>
                <strong>Free LLM Key Not Configured:</strong> Add a ₹0 key (<code className="px-1.5 py-0.5 rounded bg-black/40">GROQ_API_KEY</code>, <code className="px-1.5 py-0.5 rounded bg-black/40">GEMINI_API_KEY</code>, or local Ollama) in <code className="px-1.5 py-0.5 rounded bg-black/40">NEXUS-AI/.env</code> to run live agents.
              </span>
            </div>
            <button
              onClick={() => handleSelect("settings")}
              className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 font-semibold cursor-pointer"
            >
              Setup Guide
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
