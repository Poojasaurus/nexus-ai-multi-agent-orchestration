import { motion } from "framer-motion";
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Cpu,
  Database,
  FileText,
  GitBranch,
  Layers,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const AGENTS_PREVIEW = [
  { name: "Supervisor", role: "Task Decomposition & Final Sign-off", color: "text-violet-300 border-violet-500/40 bg-violet-500/10" },
  { name: "Memory", role: "ChromaDB Vector Context Retrieval", color: "text-blue-300 border-blue-500/40 bg-blue-500/10" },
  { name: "Research", role: "Live Search & Source Extraction", color: "text-indigo-300 border-indigo-500/40 bg-indigo-500/10" },
  { name: "Analysis", role: "Pattern Synthesis & Gap Detection", color: "text-purple-300 border-purple-500/40 bg-purple-500/10" },
  { name: "Writer", role: "Structured Markdown Deliverables", color: "text-sky-300 border-sky-500/40 bg-sky-500/10" },
  { name: "Reviewer", role: "Completeness & Citation Auditing", color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
];

const FEATURES = [
  { icon: Network, title: "LangGraph State Orchestration", desc: "Real state-machine routing with conditional branches, revision loops, and step telemetry." },
  { icon: Search, title: "Grounded Research Agent", desc: "Connects Tavily or DuckDuckGo search snippets with strict source URL preservation." },
  { icon: ShieldCheck, title: "Human-in-the-Loop Approvals", desc: "Automatically pauses sensitive or consequential tasks until an operator clicks Approve or Reject." },
  { icon: Database, title: "Persistent ChromaDB Memory", desc: "Isolated per-user vector storage recalls helpful project history across tasks." },
  { icon: FileText, title: "Executive Deliverables", desc: "Writer and Reviewer agents collaborate to turn raw research into clean structured reports." },
  { icon: Cpu, title: "Honest Error Handling", desc: "Zero fabricated AI results — transparently surfaces API key requirements or execution errors." },
];

const WORKFLOW_STEPS = [
  "User submits a complex objective",
  "Supervisor Agent plans subtasks & checks safety",
  "Memory Agent retrieves relevant ChromaDB context",
  "Research Agent gathers verified findings & URLs",
  "Analysis & Writer Agents synthesize & draft",
  "Reviewer & Supervisor audit before final delivery",
];

const TECH_STACK = ["React 19", "Vite", "Tailwind CSS", "Framer Motion", "Recharts", "FastAPI", "LangGraph", "LangChain", "OpenAI API", "ChromaDB", "SQLite"];

export default function LandingPage({ onLaunchWorkspace }) {
  const scrollToFeatures = () => {
    document.getElementById("features-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <header className="border-b border-zinc-800/80 bg-[#07070c]/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/25 to-blue-600/25 border border-violet-400/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-violet-300" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-[0.14em] text-white truncate">NEXUS AI</div>
              <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate">Intelligence, Orchestrated.</div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={scrollToFeatures}
              className="hidden sm:inline-block text-xs text-zinc-300 hover:text-white px-3 py-2 cursor-pointer"
            >
              Explore Features
            </button>
            <button
              onClick={onLaunchWorkspace}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-[0_0_24px_rgba(124,58,237,0.35)] cursor-pointer whitespace-nowrap"
            >
              Launch Workspace <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-12 sm:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-5 min-w-0"
          >
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/30 text-violet-300 text-xs font-medium">
              <GitBranch className="w-3.5 h-3.5" /> Multi-Agent LangGraph Platform
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.14]">
              One Task. Multiple Agents.{" "}
              <span className="bg-gradient-to-r from-violet-400 via-blue-400 to-indigo-300 bg-clip-text text-transparent">
                Infinite Possibilities.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 max-w-2xl leading-relaxed">
              An intelligent multi-agent orchestration platform that transforms complex tasks into coordinated AI workflows—powered by a Supervisor Agent, specialized workers, vector memory, and human-in-the-loop governance.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={onLaunchWorkspace}
                className="px-5 sm:px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-[0_0_28px_rgba(124,58,237,0.4)] cursor-pointer"
              >
                Launch Workspace <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={scrollToFeatures}
                className="px-5 sm:px-6 py-3 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                Explore Features
              </button>
            </div>
          </motion.div>

          {/* Animated Agent Network Illustration */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-5 nexus-card rounded-2xl p-5 space-y-4 min-w-0"
          >
            <div className="flex items-center justify-between text-xs text-zinc-400 border-b border-zinc-800 pb-3">
              <span className="flex items-center gap-1.5 font-semibold text-zinc-200">
                <Brain className="w-4 h-4 text-violet-400" /> Orchestration Topology
              </span>
              <span className="text-violet-300">6 Specialized Agents</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {AGENTS_PREVIEW.map((ag, idx) => (
                <motion.div
                  key={ag.name}
                  animate={{ borderColor: ["rgba(139,92,246,0.22)", "rgba(59,130,246,0.5)", "rgba(139,92,246,0.22)"] }}
                  transition={{ duration: 3.2, delay: idx * 0.45, repeat: Infinity }}
                  className={`rounded-xl border p-3 ${ag.color}`}
                >
                  <div className="text-xs font-bold">{ag.name} Agent</div>
                  <div className="text-[11px] text-zinc-300/85 mt-0.5">{ag.role}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        {/* Features */}
        <section id="features-section" className="max-w-7xl mx-auto px-6 py-14 space-y-8 border-t border-zinc-900">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">Platform Capabilities</h2>
            <p className="text-sm text-zinc-400">Modular multi-agent collaboration engineered with clear responsibilities.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="nexus-card nexus-card-interactive rounded-2xl p-5 space-y-2.5">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-violet-300" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How it Works + Tech Stack */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 border-t border-zinc-900">
          <div className="lg:col-span-7 nexus-card rounded-2xl p-6 space-y-4 min-w-0">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-400" /> How It Works
            </h2>
            <div className="space-y-2.5">
              {WORKFLOW_STEPS.map((step, i) => (
                <div key={step} className="flex items-center gap-3 text-xs text-zinc-300">
                  <span className="w-6 h-6 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 font-bold flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400/70 ml-auto shrink-0" />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 nexus-card rounded-2xl p-6 space-y-4 min-w-0">
            <h2 className="text-lg font-bold text-white">Technology Stack</h2>
            <p className="text-xs text-zinc-400">Built on modern open-source AI orchestration and full-stack tooling.</p>
            <div className="flex flex-wrap gap-2">
              {TECH_STACK.map((tech) => (
                <span key={tech} className="px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 font-medium">
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-900 py-6 text-center text-xs text-zinc-500">
        NEXUS AI — Intelligence, Orchestrated. Built with FastAPI, LangGraph, OpenAI &amp; ChromaDB.
      </footer>
    </div>
  );
}
