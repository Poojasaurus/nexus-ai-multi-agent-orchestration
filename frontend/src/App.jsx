import { useEffect, useState } from "react";
import DashboardLayout from "./layouts/DashboardLayout";
import AgentNetworkPage from "./pages/AgentNetworkPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import LandingPage from "./pages/LandingPage";
import MemoryCenterPage from "./pages/MemoryCenterPage";
import OverviewPage from "./pages/OverviewPage";
import SettingsPage from "./pages/SettingsPage";
import TaskHistoryPage from "./pages/TaskHistoryPage";
import WorkspacePage from "./pages/WorkspacePage";
import { api } from "./services/api";

export default function App() {
  const initialParams = new URLSearchParams(window.location.search);
  const initialPage = initialParams.get("page");
  const [showLanding, setShowLanding] = useState(!initialPage);
  const [activePage, setActivePage] = useState(initialPage || "overview");
  const [activeTaskId, setActiveTaskId] = useState(null);
  const [userId, setUserId] = useState("default_user");

  const [health, setHealth] = useState(null);
  const [agents, setAgents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [settingsInfo, setSettingsInfo] = useState(null);

  const refreshAll = async () => {
    try {
      const [h, ag, tk, an, st] = await Promise.all([
        api.getHealth(),
        api.getAgentsStatus(),
        api.listTasks({ limit: 50 }),
        api.getAnalytics(),
        api.getSettings(),
      ]);
      setHealth(h);
      setAgents(ag.agents || []);
      setTasks(tk.items || []);
      setAnalytics(an);
      setSettingsInfo(st);
    } catch {
      setHealth(null);
    }
  };

  useEffect(() => {
    void refreshAll();
    const timer = setInterval(() => {
      if (!showLanding) void refreshAll();
    }, 5000);
    return () => clearInterval(timer);
  }, [showLanding]);

  const handleOpenTask = (taskId) => {
    setActiveTaskId(taskId);
    setShowLanding(false);
    setActivePage("workspace");
  };

  if (showLanding) {
    return (
      <LandingPage
        onLaunchWorkspace={() => {
          setShowLanding(false);
          setActivePage("workspace");
        }}
      />
    );
  }

  return (
    <DashboardLayout
      activePage={activePage}
      onSelectPage={setActivePage}
      onBackLanding={() => setShowLanding(true)}
      health={health}
    >
      {activePage === "overview" && (
        <OverviewPage
          analytics={analytics}
          tasks={tasks}
          agents={agents}
          onOpenWorkspace={() => setActivePage("workspace")}
          onOpenTask={handleOpenTask}
        />
      )}

      {activePage === "workspace" && (
        <WorkspacePage
          activeTaskId={activeTaskId}
          onSelectTask={setActiveTaskId}
          onRefreshGlobal={refreshAll}
        />
      )}

      {activePage === "network" && <AgentNetworkPage agents={agents} onRefresh={refreshAll} />}

      {activePage === "history" && <TaskHistoryPage tasks={tasks} onOpenTask={handleOpenTask} />}

      {activePage === "memory" && <MemoryCenterPage userId={userId} onRefreshGlobal={refreshAll} />}

      {activePage === "analytics" && <AnalyticsPage analytics={analytics} />}

      {activePage === "settings" && (
        <SettingsPage
          settingsInfo={settingsInfo}
          userId={userId}
          onChangeUserId={setUserId}
          onRefreshGlobal={refreshAll}
        />
      )}
    </DashboardLayout>
  );
}
