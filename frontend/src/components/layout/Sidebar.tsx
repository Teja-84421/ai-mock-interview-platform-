import { useState } from "react";
import { NavLink } from "react-router-dom";
import { BarChart3, FileText, History, LayoutDashboard, Lightbulb, LogOut, Menu, MessageSquareText, PlayCircle, User, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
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

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { signOut } = useAuth();
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} onClick={onNavigate}
          className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-canvas hover:text-ink"}`}>
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </NavLink>
      ))}
      <ThemeToggle showLabel className="mt-auto px-3" />
      <button onClick={() => void signOut()} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-canvas hover:text-ink">
        <LogOut className="h-4 w-4" aria-hidden /> Logout
      </button>
    </nav>
  );
}

export function Brand() {
  return (
    <div className="flex items-center gap-2 px-3 py-1 font-semibold">
      <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-white"><MessageSquareText className="h-4 w-4" aria-hidden /></span>
      Mock Interview Studio
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-line bg-surface p-4 lg:flex">
        <Brand />
        <NavList />
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
        <ThemeToggle />
        <button aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded-md p-2 hover:bg-canvas">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        </div>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-[57px] z-10 flex h-[calc(100vh-57px)] flex-col bg-surface p-4 lg:hidden">
          <NavList onNavigate={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
