import { useEffect, useState } from "react";
import { Database, Plus, Search, Trash2 } from "lucide-react";
import { api } from "../services/api";

export default function MemoryCenterPage({ userId = "default_user", onRefreshGlobal }) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [items, setItems] = useState([]);
  const [backendInfo, setBackendInfo] = useState(null);
  const [newContent, setNewContent] = useState("");
  const [newCategory, setNewCategory] = useState("project_context");
  const [loading, setLoading] = useState(false);

  const loadMemories = async (qVal = query, catVal = categoryFilter) => {
    setLoading(true);
    try {
      const res = await api.listMemories({ q: qVal, category: catVal, userId });
      setItems(res.items || []);
      setBackendInfo(res.backend || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMemories("", "");
  }, [userId]);

  const handleAdd = async () => {
    if (!newContent.trim()) return;
    await api.addMemory({ content: newContent.trim(), category: newCategory, user_id: userId });
    setNewContent("");
    await loadMemories();
    await onRefreshGlobal();
  };

  const handleDelete = async (id) => {
    await api.deleteMemory(id, userId);
    await loadMemories();
    await onRefreshGlobal();
  };

  const handleClearAll = async () => {
    await api.clearMemories(userId);
    await loadMemories("", "");
    await onRefreshGlobal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-400" /> Memory Center
          </h1>
          <p className="text-xs text-zinc-400">
            User-isolated ChromaDB vector memory (<code className="text-zinc-200">{userId}</code>) with SQLite sync.
          </p>
        </div>
        <button
          onClick={() => void handleClearAll()}
          disabled={items.length === 0}
          className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-semibold disabled:opacity-40 cursor-pointer"
        >
          Clear All Project Memory
        </button>
      </div>

      {/* Storage Telemetry Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Vector Store Engine</div>
          <div className="text-sm font-bold text-violet-300 mt-1">
            {backendInfo?.chromadb_available ? "ChromaDB PersistentClient" : "SQLite Text Fallback"}
          </div>
        </div>
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Active User Scope</div>
          <div className="text-sm font-bold text-white mt-1">{userId}</div>
        </div>
        <div className="nexus-card rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Stored Vectors / Records</div>
          <div className="text-sm font-bold text-emerald-300 mt-1">{items.length} matched ({backendInfo?.count ?? 0} total)</div>
        </div>
      </div>

      {/* Add & Search Controls */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="nexus-card rounded-2xl p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Store Project Context</div>
          <div className="flex flex-wrap gap-2">
            <input
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Add project context, preferences, or constraints..."
              className="flex-1 min-w-[200px] bg-[#06060b] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="bg-[#06060b] border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value="project_context">project_context</option>
              <option value="task_outcome">task_outcome</option>
              <option value="manual_note">manual_note</option>
            </select>
            <button
              onClick={() => void handleAdd()}
              disabled={!newContent.trim()}
              className="nexus-glow-btn px-3.5 py-2 rounded-xl text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Save
            </button>
          </div>
        </div>

        <div className="nexus-card rounded-2xl p-4 space-y-3">
          <div className="text-xs font-semibold text-white">Semantic Search (ChromaDB)</div>
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void loadMemories()}
                placeholder="Query vector similarity..."
                className="w-full bg-[#06060b] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                void loadMemories(query, e.target.value);
              }}
              className="bg-[#06060b] border border-zinc-800 rounded-xl px-2.5 py-2 text-xs text-zinc-200"
            >
              <option value="">All Categories</option>
              <option value="project_context">project_context</option>
              <option value="task_outcome">task_outcome</option>
              <option value="manual_note">manual_note</option>
            </select>
            <button
              onClick={() => void loadMemories()}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs text-white font-semibold cursor-pointer"
            >
              Search
            </button>
          </div>
        </div>
      </div>

      {/* Memory Cards Grid */}
      {items.length === 0 ? (
        <div className="nexus-card rounded-2xl p-10 text-center text-xs text-zinc-400">
          {loading ? "Loading vector memories..." : `No memories saved for '${userId}' yet.`}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((m) => (
            <div key={m.id} className="nexus-card nexus-card-interactive rounded-2xl p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 font-semibold uppercase">
                    {m.category}
                  </span>
                  <button
                    onClick={() => void handleDelete(m.id)}
                    className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                    title="Delete memory"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">{m.content}</p>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-zinc-800/80">
                <span>{m.id}</span>
                {m.relevance_distance !== null && m.relevance_distance !== undefined ? (
                  <span className="text-blue-300">Dist: {m.relevance_distance}</span>
                ) : (
                  <span>Stored</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
