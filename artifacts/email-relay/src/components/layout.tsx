import { Link, useLocation } from "wouter";
import { Mail, History, Terminal, Bell, Eye, MousePointerClick } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useGetNotificationOpens, useMarkNotificationsSeen } from "@workspace/api-client-react";
import { format } from "date-fns";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data: notifData, refetch } = useGetNotificationOpens({
    query: { refetchInterval: 15000 },
  });
  const markSeen = useMarkNotificationsSeen();

  const unseen = notifData?.unseen ?? 0;
  const items = notifData?.items ?? [];

  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function handleBellClick() {
    setOpen((v) => !v);
    if (!open && unseen > 0) {
      markSeen.mutate(undefined, { onSuccess: () => refetch() });
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border bg-card flex flex-col">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <Terminal className="w-5 h-5 text-primary mr-3" />
          <span className="font-mono font-semibold tracking-tight">G-SWIFT RELAY</span>

          {/* Notification Bell */}
          <div className="ml-auto relative" ref={dropdownRef}>
            <button
              onClick={handleBellClick}
              className="relative p-1.5 rounded-md hover:bg-secondary transition-colors"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4 text-muted-foreground" />
              {unseen > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                  {unseen > 99 ? "99+" : unseen}
                </span>
              )}
            </button>

            {/* Dropdown */}
            {open && (
              <div className="absolute right-0 top-10 w-80 bg-popover border border-border rounded-lg shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-sm font-semibold">Notifikasi Tracking</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Email yang dibuka atau diklik penerima</p>
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {items.length === 0 ? (
                    <div className="px-4 py-6 text-center text-muted-foreground text-sm">
                      Belum ada notifikasi
                    </div>
                  ) : (
                    items.map((item) => (
                      <div key={item.id} className="px-4 py-3 border-b border-border last:border-0 hover:bg-secondary/50 transition-colors">
                        <p className="text-xs font-medium truncate">{item.subject}</p>
                        <p className="text-xs text-muted-foreground truncate mt-0.5">{item.to}</p>
                        <div className="flex items-center gap-3 mt-1.5">
                          {item.openCount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-blue-400">
                              <Eye className="w-3 h-3" /> {item.openCount}x dibuka
                            </span>
                          )}
                          {item.clickCount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-green-400">
                              <MousePointerClick className="w-3 h-3" /> {item.clickCount}x diklik
                            </span>
                          )}
                          {item.openedAt && (
                            <span className="text-[11px] text-muted-foreground ml-auto">
                              {format(new Date(item.openedAt), "d MMM HH:mm")}
                            </span>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link href="/" className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${location === "/" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
            <Mail className="w-4 h-4 mr-3" />
            Compose
          </Link>
          <Link href="/history" className={`flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${location === "/history" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
            <History className="w-4 h-4 mr-3" />
            History
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="p-6 md:p-8 max-w-6xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
