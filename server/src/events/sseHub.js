import crypto from "node:crypto";

const HEARTBEAT_INTERVAL_MS = 25000;

class SseHub {
  constructor() {
    this.clients = new Map();
  }

  addClient(req, res) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const connectionId = crypto.randomUUID();
    this.clients.set(connectionId, res);

    res.write(`event: connected\ndata: ${JSON.stringify({ connectionId })}\n\n`);

    const heartbeat = setInterval(() => {
      res.write(": keepalive\n\n");
    }, HEARTBEAT_INTERVAL_MS);

    req.on("close", () => {
      clearInterval(heartbeat);
      this.clients.delete(connectionId);
    });
  }

  broadcast(event, payload, originClientId = null) {
    const message = {
      eventId: crypto.randomUUID(),
      originClientId,
      timestamp: new Date().toISOString(),
      payload,
    };
    const frame = `event: ${event}\ndata: ${JSON.stringify(message)}\n\n`;

    for (const [connectionId, res] of this.clients.entries()) {
      try {
        res.write(frame);
      } catch {
        this.clients.delete(connectionId);
      }
    }
  }
}

export const sseHub = new SseHub();
