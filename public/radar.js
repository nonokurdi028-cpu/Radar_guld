// Radar visualization + WebSocket client
const canvas = document.getElementById('radar');
const ctx = canvas.getContext('2d');
const cx = canvas.width / 2;
const cy = canvas.height / 2;
const maxRadius = Math.min(cx, cy) - 20;

const statusEl = document.getElementById('status');
const deltaVal = document.getElementById('deltaVal');
const signalVal = document.getElementById('signalVal');
const metalVal = document.getElementById('metalVal');
const tsVal = document.getElementById('tsVal');
const distDisplay = document.getElementById('distDisplay');

let sweepAngle = 0;
let blips = [];  // {angle, radius, alpha, metal}
let lastState = { delta: 0, metal: false, dist: 0, ts: 0 };

// === WebSocket ===
function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}`);

    ws.onopen = () => {
        statusEl.textContent = 'CONNECTED';
        statusEl.classList.remove('off');
    };
    ws.onclose = () => {
        statusEl.textContent = 'RECONNECTING...';
        statusEl.classList.add('off');
        setTimeout(connect, 2000);
    };
    ws.onerror = () => ws.close();
    ws.onmessage = (e) => {
        try {
            const msg = JSON.parse(e.data);
            if (msg.type === 'reading' || msg.type === 'state') {
                const d = msg.data;
                if (d.delta !== undefined) {
                    lastState = d;
                    updateUI(d);
                    if (d.metal) {
                        // add blip at sweep angle, radius based on dist
                        const r = Math.max(40, Math.min(maxRadius - 10, d.dist * 40));
                        blips.push({
                            angle: sweepAngle,
                            radius: r,
                            alpha: 1.0,
                            metal: true
                        });
                    }
                }
            }
        } catch (_) {}
    };
}

function updateUI(d) {
    deltaVal.textContent = d.delta;
    const pct = Math.min(100, Math.abs(d.delta) / 5);
    signalVal.textContent = pct.toFixed(0) + '%';
    metalVal.textContent = d.metal ? 'METAL' : 'CLEAR';
    metalVal.classList.toggle('metal', d.metal);
    tsVal.textContent = d.ts ? new Date(d.ts).toLocaleTimeString() : '--';
    distDisplay.textContent = d.metal ? d.dist.toFixed(2) : '--';
}

// === Render loop ===
function render() {
    // clear
    ctx.fillStyle = '#050a0e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // range rings
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
        const r = (maxRadius / 5) * i;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        // label
        ctx.fillStyle = 'rgba(34, 197, 94, 0.4)';
        ctx.font = '10px monospace';
        ctx.fillText(`${i}m`, cx + r + 4, cy - 4);
    }

    // crosshair
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.15)';
    ctx.beginPath();
    ctx.moveTo(cx - maxRadius, cy); ctx.lineTo(cx + maxRadius, cy);
    ctx.moveTo(cx, cy - maxRadius); ctx.lineTo(cx, cy + maxRadius);
    ctx.stroke();

    // sweep
    const sweepGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxRadius);
    sweepGrad.addColorStop(0, 'rgba(34, 197, 94, 0.0)');
    sweepGrad.addColorStop(0.7, 'rgba(34, 197, 94, 0.05)');
    sweepGrad.addColorStop(1, 'rgba(34, 197, 94, 0.3)');

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(sweepAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxRadius, -0.4, 0);
    ctx.closePath();
    ctx.fillStyle = sweepGrad;
    ctx.fill();
    ctx.restore();

    // blips
    for (let i = blips.length - 1; i >= 0; i--) {
        const b = blips[i];
        b.alpha -= 0.008;
        if (b.alpha <= 0) { blips.splice(i, 1); continue; }

        const x = cx + Math.cos(b.angle - Math.PI / 2) * b.radius;
        const y = cy + Math.sin(b.angle - Math.PI / 2) * b.radius;

        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(239, 68, 68, ${b.alpha})`;
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 15;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    // center dot
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // advance sweep
    sweepAngle += 0.02;
    if (sweepAngle > Math.PI * 2) sweepAngle -= Math.PI * 2;

    requestAnimationFrame(render);
}

connect();
render();
