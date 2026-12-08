// Gold Radar — WebSocket bridge between ESP32 and browser
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const PORT = process.env.PORT || 3000;

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

// Track connected clients
const clients = new Set();
let lastReading = { delta: 0, metal: false, dist: 0, ts: 0 };

wss.on('connection', (ws) => {
    clients.add(ws);
    console.log(`[+] Client connected (${clients.size} total)`);

    // send last known state immediately
    ws.send(JSON.stringify({ type: 'state', data: lastReading }));

    ws.on('message', (raw) => {
        try {
            const msg = JSON.parse(raw.toString());

            // ESP32 sends: { delta, dist, metal }
            if (msg.delta !== undefined) {
                lastReading = {
                    delta: msg.delta,
                    metal: !!msg.metal,
                    dist: msg.dist || 0,
                    ts: Date.now()
                };

                // broadcast to all browser clients
                for (const c of clients) {
                    if (c.readyState === WebSocket.OPEN) {
                        c.send(JSON.stringify({ type: 'reading', data: lastReading }));
                    }
                }
            }
        } catch (e) {
            // ignore malformed
        }
    });

    ws.on('close', () => {
        clients.delete(ws);
        console.log(`[-] Client disconnected (${clients.size} left)`);
    });
});

server.listen(PORT, () => {
    console.log(`========================================`);
    console.log(`  GOLD RADAR running on :${PORT}`);
    console.log(`  Open http://localhost:${PORT}`);
    console.log(`  ESP32 should POST/WS to same server`);
    console.log(`========================================`);
});
