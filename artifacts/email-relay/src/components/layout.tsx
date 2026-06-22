import { Link, useLocation } from "wouter";
import { Mail, History, Terminal, Bell, Eye, MousePointerClick } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { useGetNotificationOpens, useMarkNotificationsSeen } from "@workspace/api-client-react";
import { format } from "date-fns";

interface NotifItem {
  id: number;
  to: string;
  subject: string;
  openedAt: string | null;
  openCount: number;
  clickCount: number;
  sentAt: string;
  seenByAdmin: boolean;
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const [realtimeItems, setRealtimeItems] = useState<NotifItem[]>([]);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch notifikasi awal + polling 3 detik sebagai cadangan jika SSE tidak jalan
  const { data: notifData, refetch } = useGetNotificationOpens({
    query: { refetchInterval: 3000, queryKey: ["notification-opens"] },
  });
  const markSeen = useMarkNotificationsSeen();

  // Gabungkan data server + real-time (hindari duplikat berdasarkan id)
  const allItems: NotifItem[] = (() => {
    const serverItems = (notifData?.items ?? []) as NotifItem[];
    const merged = [...realtimeItems];
    for (const s of serverItems) {
      if (!merged.find((m) => m.id === s.id)) merged.push(s);
    }
    return merged.sort((a, b) => new Date(b.openedAt ?? b.sentAt).getTime() - new Date(a.openedAt ?? a.sentAt).getTime());
  })();

  const unseen = allItems.filter((i) => !i.seenByAdmin).length;

  // SSE — koneksi real-time ke server
  const sseRef = useRef<EventSource | null>(null);

  const connectSSE = useCallback(() => {
    if (sseRef.current) sseRef.current.close();

    const base = import.meta.env.BASE_URL.replace(/\/$/, "");
    const es = new EventSource(`${base}/api/notifications/stream`);

    es.addEventListener("new_open", (e) => {
      try {
        const item = JSON.parse((e as MessageEvent).data) as NotifItem;
        setRealtimeItems((prev) => {
          if (prev.find((p) => p.id === item.id)) return prev;
          return [{ ...item, seenByAdmin: false }, ...prev];
        });
      } catch {
        // abaikan
      }
    });

    es.onerror = () => {
      // Reconnect otomatis setelah 3 detik jika koneksi terputus
      es.close();
      setTimeout(connectSSE, 3000);
    };

    sseRef.current = es;
  }, []);

  useEffect(() => {
    connectSSE();
    return () => sseRef.current?.close();
  }, [connectSSE]);

  // Force dark mode
  useEffect(() => {
    document.documentElement.classList.add("dark");
  }, []);

  // Tutup dropdown saat klik di luar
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
    const wasOpen = open;
    setOpen((v) => !v);
    if (!wasOpen && unseen > 0) {
      // Tandai semua seen di server dan update local state
      markSeen.mutate(undefined, {
        onSuccess: () => {
          setRealtimeItems((prev) => prev.map((i) => ({ ...i, seenByAdmin: true })));
          refetch();
        },
      });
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
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center leading-none animate-pulse">
                  {unseen > 99 ? "99+" : unseen}
                </span>
              )}
            </button>

            {/* Dropdown */}
            {open && (
              <div className="absolute right-0 top-10 w-80 bg-popover border border-border rounded-lg shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-sm font-semibold">Notifikasi Tracking</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Email yang dibuka penerima (real-time)</p>
                </div>
                <div className="max-h-72 overflow-y-auto">
                  {allItems.length === 0 ? (
                    <div className="px-4 py-6 text-center text-muted-foreground text-sm">
                      Belum ada notifikasi
                    </div>
                  ) : (
                    allItems.map((item) => (
                      <div
                        key={item.id}
                        className={`px-4 py-3 border-b border-border last:border-0 transition-colors ${!item.seenByAdmin ? "bg-primary/5" : "hover:bg-secondary/50"}`}
                      >
                        {!item.seenByAdmin && (
                          <div className="flex items-center gap-1 mb-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                            <span className="text-[10px] text-primary font-semibold uppercase tracking-wide">Baru</span>
                          </div>
                        )}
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
