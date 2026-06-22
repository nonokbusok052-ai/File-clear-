import { useState } from "react";
import { useGetEmailHistory } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { AlertCircle, CheckCircle2, Eye, MousePointerClick } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailDetailDrawer } from "@/components/email-detail-drawer";

export function History() {
  const { data: history, isLoading } = useGetEmailHistory();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-mono font-semibold tracking-tight">Send History</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Logs of recent email dispatch attempts. Klik baris untuk melihat detail tracking.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Sends</CardTitle>
          <CardDescription>View status and tracking details of previously sent emails</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !history || history.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p>No emails sent yet.</p>
            </div>
          ) : (
            <div className="rounded-md border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-secondary/50">
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Recipient</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Sent At</TableHead>
                    <TableHead>SMTP Host</TableHead>
                    <TableHead className="text-right">Tracking</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((log) => (
                    <TableRow
                      key={log.id}
                      className="cursor-pointer hover:bg-primary/5 transition-colors"
                      onClick={() => setSelectedId(log.id)}
                    >
                      <TableCell>
                        {log.status === "success" ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20 font-mono text-xs">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Success
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 font-mono text-xs">
                            <AlertCircle className="w-3 h-3 mr-1" /> Failed
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{log.to}</TableCell>
                      <TableCell className="text-sm max-w-[180px] truncate" title={log.subject}>
                        {log.subject}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs font-mono">
                        {format(new Date(log.sentAt), "MMM d, yyyy HH:mm:ss")}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs font-mono">
                        {log.smtpHost}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {log.openCount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-blue-400 font-mono">
                              <Eye className="w-3 h-3" />
                              {log.openCount}
                            </span>
                          )}
                          {log.clickCount > 0 && (
                            <span className="flex items-center gap-1 text-[11px] text-green-400 font-mono">
                              <MousePointerClick className="w-3 h-3" />
                              {log.clickCount}
                            </span>
                          )}
                          {log.openCount === 0 && log.clickCount === 0 && (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <EmailDetailDrawer emailId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}
