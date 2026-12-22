import React, { useEffect, useState } from "react";
import { I18nProvider, useI18n } from "./i18n/I18nContext";
import { AuthUser } from "./types";
import { apiFetch, getToken, setToken } from "./utils/api";
import { Navbar } from "./components/Navbar";
import { Sidebar } from "./components/Sidebar";
import { LandingPage } from "./pages/LandingPage";
import { AuthPage } from "./pages/AuthPage";
import { FarmerDashboard } from "./pages/FarmerDashboard";
import { MyFarmPage } from "./pages/MyFarmPage";
import { CropSensePage } from "./pages/CropSensePage";
import { CropHistoryPage } from "./pages/CropHistoryPage";
import { AgriBalancePage } from "./pages/AgriBalancePage";
import { ScenarioSimulatorPage } from "./pages/ScenarioSimulatorPage";
import { WeatherPage } from "./pages/WeatherPage";
import { AssistantPage } from "./pages/AssistantPage";
import { CommunityPage } from "./pages/CommunityPage";
import { ReviewsPage } from "./pages/ReviewsPage";
import { RewardsPage } from "./pages/RewardsPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AboutPage } from "./pages/AboutPage";
import { ExpertDashboardPage } from "./pages/ExpertDashboardPage";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";

const CropShieldApp: React.FC = () => {
  const { setLang } = useI18n();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [page, setPage] = useState<string>("home");
  const [linkedScanId, setLinkedScanId] = useState<number | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = () => {
    if (!getToken()) return;
    apiFetch<{ notifications: any[] }>("/api/farm/notifications")
      .then((res) => {
        const unread = (res.notifications || []).filter((n) => !n.is_read).length;
        setUnreadCount(unread);
      })
      .catch(() => {});
  };

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setAuthChecked(true);
      return;
    }
    apiFetch<{ user: AuthUser }>("/api/auth/me")
      .then((res) => {
        setUser(res.user);
        setLang(res.user.preferred_language || "en");
        refreshUnread();
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const refreshUser = () => {
    if (!getToken()) return;
    apiFetch<{ user: AuthUser }>("/api/auth/me")
      .then((res) => setUser(res.user))
      .catch(() => {});
  };

  const navigate = (nextPage: string, params?: any) => {
    if (params?.linkedScanId !== undefined) {
      setLinkedScanId(params.linkedScanId);
    }
    const protectedPages = new Set([
      "dashboard",
      "my_farm",
      "history",
      "simulator",
      "rewards",
      "notifications",
      "settings",
      "expert_dashboard",
      "admin_dashboard",
    ]);
    if (protectedPages.has(nextPage) && !user) {
      setPage("login");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setPage(nextPage);
    refreshUser();
    refreshUnread();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleAuthSuccess = (u: AuthUser) => {
    setUser(u);
    refreshUnread();
    if (u.role === "expert") setPage("expert_dashboard");
    else if (u.role === "admin") setPage("admin_dashboard");
    else setPage("dashboard");
  };

  const handleDemoLogin = async (role: "farmer" | "expert" | "admin") => {
    const data = await apiFetch<{ access_token: string; user: AuthUser }>(
      `/api/auth/demo-session?role=${role}`,
      { method: "POST" }
    );
    setToken(data.access_token);
    setLang(data.user.preferred_language || "en");
    handleAuthSuccess(data.user);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setUnreadCount(0);
    setPage("home");
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#F7FAF7] flex items-center justify-center text-sm font-bold text-[#174F35]">
        Loading CropShield...
      </div>
    );
  }

  const showSidebar = Boolean(user) && page !== "home" && page !== "login";

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAF7]">
      <Navbar
        user={user}
        currentPage={page}
        onNavigate={navigate}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
      />

      <div className="flex-1 flex flex-col md:flex-row">
        {showSidebar && user && (
          <Sidebar
            user={user}
            currentPage={page}
            collapsed={sidebarCollapsed}
            unreadNotifications={unreadCount}
            onNavigate={navigate}
            onLogout={handleLogout}
          />
        )}

        <main className="flex-1 min-w-0">
          {page === "home" && <LandingPage onNavigate={navigate} onDemoLogin={handleDemoLogin} />}
          {page === "login" && <AuthPage onAuthSuccess={handleAuthSuccess} onDemoLogin={handleDemoLogin} />}
          {page === "dashboard" && user && <FarmerDashboard user={user} onNavigate={navigate} />}
          {page === "my_farm" && user && <MyFarmPage />}
          {page === "cropsense" && <CropSensePage user={user} onNavigate={navigate} />}
          {page === "history" && user && <CropHistoryPage onNavigate={navigate} />}
          {page === "agribalance" && (
            <AgriBalancePage user={user} linkedScanId={linkedScanId} onNavigate={navigate} />
          )}
          {page === "simulator" && <ScenarioSimulatorPage user={user} onNavigate={navigate} />}
          {page === "weather" && <WeatherPage user={user} />}
          {page === "assistant" && <AssistantPage user={user} onNavigate={navigate} />}
          {page === "community" && <CommunityPage user={user} onNavigate={navigate} />}
          {page === "reviews" && <ReviewsPage user={user} onNavigate={navigate} />}
          {page === "rewards" && user && <RewardsPage />}
          {page === "notifications" && user && <NotificationsPage onUpdated={refreshUnread} />}
          {page === "settings" && user && <SettingsPage user={user} onUserUpdated={setUser} />}
          {page === "about" && <AboutPage />}
          {page === "expert_dashboard" && user && <ExpertDashboardPage />}
          {page === "admin_dashboard" && user && <AdminDashboardPage />}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <I18nProvider>
      <CropShieldApp />
    </I18nProvider>
  );
}
