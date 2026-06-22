import { EventEmitter } from "events";

// Bus sederhana untuk broadcast notifikasi real-time ke semua SSE client
const bus = new EventEmitter();
bus.setMaxListeners(200);

export function emitNewOpen(payload: {
  id: number;
  to: string;
  subject: string;
  openedAt: string;
  openCount: number;
  clickCount: number;
  sentAt: string;
}) {
  bus.emit("new_open", payload);
}

export function onNewOpen(
  listener: (payload: {
    id: number;
    to: string;
    subject: string;
    openedAt: string;
    openCount: number;
    clickCount: number;
    sentAt: string;
  }) => void
) {
  bus.on("new_open", listener);
  return () => bus.off("new_open", listener);
}
