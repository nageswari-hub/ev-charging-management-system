'use strict';

const EventEmitter = require('node:events');

class CsmsEventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(50);
    this.sseClients = new Set();
    this.recentEvents = [];
    this.maxHistory = 80;
  }

  publish(eventName, payload) {
    const envelope = {
      id: `EVT-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      event: eventName,
      payload,
      timestamp: new Date().toISOString()
    };
    this.recentEvents.unshift(envelope);
    if (this.recentEvents.length > this.maxHistory) {
      this.recentEvents.length = this.maxHistory;
    }
    this.emit(eventName, payload, envelope);
    this.emit('*', envelope);
    this.broadcastSse(envelope);
    return envelope;
  }

  subscribe(eventName, handler) {
    this.on(eventName, handler);
    return () => this.off(eventName, handler);
  }

  attachSse(req, res) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, recent: this.recentEvents.slice(0, 15) })}\n\n`);
    this.sseClients.add(res);

    const ping = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch (_err) {
        clearInterval(ping);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(ping);
      this.sseClients.delete(res);
    });
  }

  broadcastSse(envelope) {
    const msg = `event: csms\ndata: ${JSON.stringify(envelope)}\n\n`;
    for (const client of this.sseClients) {
      try {
        client.write(msg);
      } catch (_err) {
        this.sseClients.delete(client);
      }
    }
  }
}

module.exports = { CsmsEventBus };
