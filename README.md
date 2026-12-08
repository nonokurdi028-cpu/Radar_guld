# Gold Radar — ESP32 + Web Dashboard

DIY Pulse Induction radar for gold/metal detection with live web visualization.

## Reality Check
- **Range:** 0–3 meters (large metal), 0–1m (small gold)
- **NOT 10m** — that requires industrial GPR ($10,000+)
- Gold is non-magnetic, low conductivity — hardest metal to detect

## Hardware
- ESP32 dev board
- IRF740 MOSFET
- NE555 timer (or ESP32 PWM)
- 25cm coil (20 turns, 0.5mm enamel wire)
- TL072 op-amp
- 10kΩ + 1kΩ resistors, 100nF caps
- 9V battery

## Wiring
See `firmware/esp32_pi_radar.ino` header comments.

## Flash ESP32
1. Install Arduino IDE + ESP32 board support
2. Open `firmware/esp32_pi_radar.ino`
3. Set WiFi SSID/password at top
4. Upload

## Run Server
```bash
npm install
node server.js
