import { useState } from "react";
import { NavLink } from "react-router-dom";
import { BarChart3, FileText, History, LayoutDashboard, Lightbulb, LogOut, Menu, MessageSquareText, PlayCircle, User, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { initials } from "../../utils";
import { ThemeToggle } from "../common/ThemeToggle";

const links = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/resumes", label: "Resume", icon: FileText },
  { to: "/interviews/new", label: "Start interview", icon: PlayCircle },
  { to: "/history", label: "Interview history", icon: History },
  { to: "/reports", label: "Performance reports", icon: BarChart3 },
  { to: "/recommendations", label: "Recommendations", icon: Lightbulb },
  { to: "/profile", label: "Profile", icon: User },
];

function UserCard() {
  const { user } = useAuth();
  const name = user?.user_metadata?.full_name as string | undefined;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
      <span className="bg-brand-gradient grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" aria-hidden>{initials(name, user?.email)}</span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{name || "Student"}</p>
        <p className="truncate text-xs text-muted">{user?.email}</p>
      </div>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { signOut } = useAuth();
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-canvas hover:text-ink"}`}>
          {({ isActive }) => (
            <>
              {isActive && <span className="bg-brand-gradient absolute inset-y-2 left-0 w-1 rounded-full" aria-hidden />}
              <Icon className={`h-[1.1rem] w-[1.1rem] transition-transform group-hover:scale-110 ${isActive ? "text-brand-600" : ""}`} aria-hidden /> {label}
            </>
          )}
        </NavLink>
      ))}
      <div className="mt-auto space-y-2 pt-4">
        <UserCard />
        <div className="flex items-center justify-between">
          <button onClick={() => void signOut()} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-canvas hover:text-ink">
            <LogOut className="h-4 w-4" aria-hidden /> Logout
          </button>
          <ThemeToggle />
        </div>
      </div>
    </nav>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 px-1 py-1 text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>
      <span className={`grid h-9 w-9 place-items-center rounded-xl ${light ? "bg-white/20 text-white" : "bg-brand-gradient text-white shadow-md"}`}><MessageSquareText className="h-[1.1rem] w-[1.1rem]" aria-hidden /></span>
      <span className={light ? "text-white" : ""}>Mock Interview Studio</span>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col gap-6 border-r border-line bg-surface p-5 lg:flex">
        <Brand />
        <NavList />
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/90 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded-md p-2 hover:bg-canvas">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-[61px] z-10 flex h-[calc(100vh-61px)] flex-col overflow-y-auto bg-surface p-4 lg:hidden">
          <NavList onNavigate={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
