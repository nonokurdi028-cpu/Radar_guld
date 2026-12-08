/*
 * ESP32 Pulse Induction Radar — Gold/Metal Detector
 * 
 * HARDWARE:
 *   GPIO 4  -> NE555 pulse trigger (or direct MOSFET gate via 100Ω)
 *   GPIO 34 -> ADC input from TL072 op-amp output
 *   GPIO 2  -> onboard LED (metal indicator)
 *   GPIO 25 -> buzzer
 *
 * COIL: 20 turns, 0.5mm enamel wire, 25cm diameter
 * MOSFET: IRF740 (gate driven by GPIO 4 via 100Ω)
 * OP-AMP: TL072, non-inverting, gain ~1000x
 *
 * POWER: 9V battery -> 7805 -> 5V rail
 *
 * RANGE: 0-1m small gold, 0-3m large metal
 * NOT 10m — physics limit for DIY
 */

#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>

// ===== CONFIG =====
const char* WIFI_SSID = "YOUR_WIFI";
const char* WIFI_PASS = "YOUR_PASSWORD";
const char* WS_HOST = "192.168.1.100";  // your server IP
const int   WS_PORT = 3000;
const char* WS_PATH = "/";

// ===== PINS =====
const int PULSE_PIN  = 4;
const int SENSE_PIN  = 34;
const int LED_PIN    = 2;
const int BUZZER_PIN = 25;

// ===== TUNING =====
const int   PULSE_US     = 100;     // pulse width
const int   PULSE_HZ     = 1000;    // pulse rate
const int   SAMPLE_DELAY = 200;     // µs after pulse to read
const int   THRESHOLD    = 80;      // delta threshold for "metal"
const float METERS_PER_DELTA = 0.01; // rough calibration

WebSocketsClient ws;
long baseline = 0;
unsigned long lastSample = 0;
unsigned long lastSend = 0;

void setup() {
    Serial.begin(115200);
    pinMode(PULSE_PIN, OUTPUT);
    pinMode(LED_PIN, OUTPUT);
    pinMode(BUZZER_PIN, OUTPUT);
    analogReadResolution(12);

    Serial.println("Booting Gold Radar...");

    // WiFi
    WiFi.begin(WIFI_SSID, WIFI_PASS);
    Serial.print("WiFi");
    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }
    Serial.println();
    Serial.print("Connected: ");
    Serial.println(WiFi.localIP());

    // WebSocket
    ws.begin(WS_HOST, WS_PORT, WS_PATH);
    ws.onEvent(wsEvent);
    ws.setReconnectInterval(5000);

    // Calibrate baseline
    calibrate();
}

void calibrate() {
    Serial.println("Calibrating (keep coil in air, away from metal)...");
    baseline = 0;
    for (int i = 0; i < 100; i++) {
        digitalWrite(PULSE_PIN, HIGH);
        delayMicroseconds(PULSE_US);
        digitalWrite(PULSE_PIN, LOW);
        delayMicroseconds(SAMPLE_DELAY);
        baseline += analogRead(SENSE_PIN);
        delay(5);
    }
    baseline /= 100;
    Serial.print("Baseline: ");
    Serial.println(baseline);
}

void loop() {
    ws.loop();

    unsigned long now = micros();
    if (now - lastSample >= 1000000 / PULSE_HZ) {
        lastSample = now;

        // fire pulse
        digitalWrite(PULSE_PIN, HIGH);
        delayMicroseconds(PULSE_US);
        digitalWrite(PULSE_PIN, LOW);
        delayMicroseconds(SAMPLE_DELAY);

        int reading = analogRead(SENSE_PIN);
        long delta = reading - baseline;

        bool metal = abs(delta) > THRESHOLD;
        float dist = metal ? (abs(delta) * METERS_PER_DELTA) : 0.0;

        // local feedback
        digitalWrite(LED_PIN, metal ? HIGH : LOW);
        digitalWrite(BUZZER_PIN, metal ? HIGH : LOW);

        // send to server every 100ms
        if (millis() - lastSend > 100) {
            lastSend = millis();
            StaticJsonDocument<128> doc;
            doc["delta"] = delta;
            doc["metal"] = metal;
            doc["dist"]  = dist;
            String out;
            serializeJson(doc, out);
            ws.sendTXT(out);
        }
    }
}

void wsEvent(WStype_t type, uint8_t* payload, size_t len) {
    switch (type) {
        case WStype_CONNECTED:
            Serial.println("WS connected");
            break;
        case WStype_DISCONNECTED:
            Serial.println("WS disconnected");
            break;
        case WStype_TEXT:
            Serial.printf("WS rx: %s\n", payload);
            break;
        default: break;
    }
}
