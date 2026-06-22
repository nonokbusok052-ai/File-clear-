import { useGetEmailDetail, useSimulateEmailOpen, getGetEmailDetailQueryKey } from "@workspace/api-client-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  MousePointerClick,
  Clock,
  Server,
  User,
  Link2,
  Monitor,
  Wifi,
  FlaskConical,
} from "lucide-react";

interface EmailDetailDrawerProps {
  emailId: number | null;
  onClose: () => void;
}

function parseDeviceName(userAgent: string | null): string {
  if (!userAgent) return "Perangkat tidak diketahui";
  const ua = userAgent.toLowerCase();
  if (ua.includes("iphone")) return "iPhone";
  if (ua.includes("ipad")) return "iPad";
  if (ua.includes("android") && ua.includes("mobile")) return "Android (HP)";
  if (ua.includes("android")) return "Android (Tablet)";
  if (ua.includes("windows phone")) return "Windows Phone";
  if (ua.includes("macintosh") || ua.includes("mac os x")) return "Mac";
  if (ua.includes("windows")) return "Windows PC";
  if (ua.includes("linux")) return "Linux";
  if (ua.includes("cros")) return "Chromebook";
  return userAgent.slice(0, 50) + (userAgent.length > 50 ? "…" : "");
}

export function EmailDetailDrawer({ emailId, onClose }: EmailDetailDrawerProps) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useGetEmailDetail(emailId ?? 0, {
    query: { enabled: emailId !== null, refetchInterval: 5000, queryKey: ["email-detail", emailId] },
  });

  const simulate = useSimulateEmailOpen({
    mutation: {
      onSuccess: (result) => {
        toast({
          title: "✅ Simulasi open berhasil!",
          description: `IP: ${result.ip} · Perangkat: ${result.device}`,
        });
        queryClient.invalidateQueries({ queryKey: getGetEmailDetailQueryKey(emailId ?? 0) });
      },
      onError: () => {
        toast({ title: "Gagal simulasi", variant: "destructive" });
      },
    },
  });

  return (
    <Sheet open={emailId !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto bg-card border-border">
        <SheetHeader className="pb-4 border-b border-border">
          <div className="flex items-start justify-between gap-2">
            <div>
              <SheetTitle className="font-mono text-base">Detail Tracking Email</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground mt-0.5">
                Riwayat open dan klik dari penerima
              </SheetDescription>
            </div>
            {data?.trackingId && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 gap-1.5 border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10 hover:text-yellow-300 text-xs"
                disabled={simulate.isPending}
                onClick={() => simulate.mutate({ id: emailId ?? 0 })}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                {simulate.isPending ? "Memproses…" : "Simulasi Open"}
              </Button>
            )}
          </div>
        </SheetHeader>

        {isLoading ? (
          <div className="space-y-4 pt-6">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : !data ? (
          <div className="pt-10 text-center text-muted-foreground text-sm">
            Data tidak tersedia.
          </div>
        ) : (
          <div className="pt-5 space-y-6">
            {/* Info Dasar */}
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                {data.status === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight truncate">{data.subject}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{data.to}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{format(new Date(data.sentAt), "d MMM yyyy HH:mm:ss")}</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Server className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{data.smtpHost}</span>
                </div>
                {data.senderName && (
                  <div className="flex items-center gap-1.5 text-muted-foreground col-span-2">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    <span>{data.senderName}</span>
                  </div>
                )}
                {data.error && (
                  <div className="col-span-2 text-destructive text-xs bg-destructive/10 rounded px-2 py-1.5">
                    Error: {data.error}
                  </div>
                )}
              </div>
            </div>

            {/* Statistik Tracking */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Statistik Tracking
              </p>
              {!data.trackingId ? (
                <p className="text-xs text-muted-foreground italic">
                  Email ini tidak memiliki tracking pixel (mungkin dikirim tanpa HTML body).
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-secondary/60 rounded-lg px-4 py-3 flex items-center gap-3">
                    <Eye className="w-5 h-5 text-blue-400 shrink-0" />
                    <div>
                      <p className="text-xl font-bold font-mono">{data.openCount}</p>
                      <p className="text-xs text-muted-foreground">Dibuka</p>
                      {data.openedAt && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          Pertama: {format(new Date(data.openedAt), "d MMM HH:mm")}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="bg-secondary/60 rounded-lg px-4 py-3 flex items-center gap-3">
                    <MousePointerClick className="w-5 h-5 text-green-400 shrink-0" />
                    <div>
                      <p className="text-xl font-bold font-mono">{data.clickCount}</p>
                      <p className="text-xs text-muted-foreground">Diklik</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Riwayat Open dengan IP & Perangkat */}
            {data.opens && data.opens.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Riwayat Dibuka ({data.opens.length}x)
                </p>
                <div className="space-y-2">
                  {data.opens.map((open, idx) => (
                    <div
                      key={open.id}
                      className="bg-blue-500/10 border border-blue-500/20 rounded-lg px-3 py-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-blue-400">
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>Open #{idx + 1}</span>
                        </div>
                        <Badge variant="outline" className="text-[10px] h-5 border-blue-500/30 text-blue-300">
                          {format(new Date(open.openedAt), "d MMM yyyy HH:mm:ss")}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground pl-5">
                        {open.ip && (
                          <span className="flex items-center gap-1 font-mono">
                            <Wifi className="w-3 h-3 text-blue-400" />
                            {open.ip}
                          </span>
                        )}
                        {open.userAgent && (
                          <span className="flex items-center gap-1" title={open.userAgent}>
                            <Monitor className="w-3 h-3 text-blue-400 shrink-0" />
                            {parseDeviceName(open.userAgent)}
                          </span>
                        )}
                        {!open.ip && !open.userAgent && (
                          <span className="italic">Info perangkat tidak tersedia</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Riwayat Klik */}
            {data.clicks.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                  Riwayat Klik ({data.clicks.length})
                </p>
                <div className="space-y-2">
                  {data.clicks.map((click) => (
                    <div
                      key={click.id}
                      className="bg-secondary/40 rounded-lg px-3 py-2.5 space-y-1.5 border border-border"
                    >
                      <div className="flex items-start gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-green-400 mt-0.5 shrink-0" />
                        <a
                          href={click.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-400 underline break-all leading-snug hover:text-blue-300"
                        >
                          {click.originalUrl}
                        </a>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground pl-5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {format(new Date(click.clickedAt), "d MMM yyyy HH:mm:ss")}
                        </span>
                        {click.ip && (
                          <span className="flex items-center gap-1 font-mono">
                            <Wifi className="w-3 h-3" />
                            {click.ip}
                          </span>
                        )}
                        {click.userAgent && (
                          <span className="flex items-center gap-1" title={click.userAgent}>
                            <Monitor className="w-3 h-3 shrink-0" />
                            {parseDeviceName(click.userAgent)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tracking belum ada data */}
            {data.trackingId && data.openCount === 0 && data.clickCount === 0 && (
              <div className="text-center py-6 text-muted-foreground text-sm border border-dashed border-border rounded-lg">
                <Eye className="w-6 h-6 mx-auto mb-2 opacity-30" />
                <p>Email belum dibuka oleh penerima.</p>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
