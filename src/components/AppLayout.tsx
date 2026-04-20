import { ReactNode, useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Box, LayoutDashboard, LogOut, Plus, Menu, PanelLeftClose } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "echomap-sidebar-open";

const AppLayout = ({ children }: { children: ReactNode }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem(SIDEBAR_KEY);
    return saved !== null ? saved === "true" : true;
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, String(open));
  }, [open]);

  // Close on mobile when navigating
  useEffect(() => {
    if (isMobile) setOpen(false);
  }, [isMobile]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navLinkClass = "flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-colors";
  const navLinkActive = "bg-primary/10 text-primary font-medium border border-primary/20";

  const sidebarContent = (
    <>
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg gradient-glow flex items-center justify-center glow-primary shrink-0">
            <Box className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-display font-bold text-foreground">EchoMap</span>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => setOpen(false)}>
          <PanelLeftClose className="w-4 h-4" />
        </Button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        <NavLink to="/dashboard" className={navLinkClass} activeClassName={navLinkActive} onClick={() => isMobile && setOpen(false)}>
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          Tableau de bord
        </NavLink>
        <NavLink to="/projects/new" className={navLinkClass} activeClassName={navLinkActive} onClick={() => isMobile && setOpen(false)}>
          <Plus className="w-4 h-4 shrink-0" />
          Nouveau projet
        </NavLink>
      </nav>

      <div className="p-4 border-t border-border/30">
        <div className="flex items-center gap-3 mb-3 px-1">
          <div className="w-8 h-8 rounded-full gradient-glow flex items-center justify-center text-xs font-bold text-primary-foreground shrink-0">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground hover:bg-secondary/50"
        >
          <LogOut className="w-4 h-4" />
          Déconnexion
        </Button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex cosmic-bg">
      {/* Mobile overlay */}
      {isMobile && open && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col bg-card/40 backdrop-blur-xl border-r border-border/30 transition-all duration-300 ease-in-out z-50",
          isMobile
            ? cn("fixed inset-y-0 left-0 w-64", open ? "translate-x-0" : "-translate-x-full")
            : cn(open ? "w-60" : "w-14"),
          "shrink-0"
        )}
      >
        {open ? (
          sidebarContent
        ) : !isMobile ? (
          /* Collapsed icon bar on desktop */
          <div className="flex flex-col items-center py-4 gap-4 h-full">
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => setOpen(true)}>
              <Menu className="w-4 h-4" />
            </Button>
            <div className="w-8 h-8 rounded-lg gradient-glow flex items-center justify-center glow-primary cursor-pointer" onClick={() => setOpen(true)}>
              <Box className="w-4 h-4 text-primary-foreground" />
            </div>
            <nav className="flex-1 flex flex-col items-center gap-2 mt-2">
              <NavLink to="/dashboard" className="p-2 rounded-lg text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-colors" activeClassName="bg-primary/10 text-primary">
                <LayoutDashboard className="w-4 h-4" />
              </NavLink>
              <NavLink to="/projects/new" className="p-2 rounded-lg text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-colors" activeClassName="bg-primary/10 text-primary">
                <Plus className="w-4 h-4" />
              </NavLink>
            </nav>
            <div className="flex flex-col items-center gap-2 pb-2">
              <div className="w-8 h-8 rounded-full gradient-glow flex items-center justify-center text-xs font-bold text-primary-foreground">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar with hamburger when sidebar is closed */}
        {(!open || isMobile) && !open && (
          <header className="flex items-center p-2 border-b border-border/30 bg-card/40 backdrop-blur-xl md:border-b-0 md:bg-transparent md:backdrop-blur-none md:absolute md:top-2 md:left-16 md:z-10 md:border-0 md:p-0">
          </header>
        )}
        {isMobile && !open && (
          <header className="flex items-center justify-between p-3 border-b border-border/30 bg-card/40 backdrop-blur-xl">
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setOpen(true)}>
              <Menu className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg gradient-glow flex items-center justify-center glow-primary">
                <Box className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-foreground">EchoMap</span>
            </div>
            <div className="w-9" /> {/* spacer */}
          </header>
        )}

        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
