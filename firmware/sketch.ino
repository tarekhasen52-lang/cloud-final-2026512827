// SenseCloud S06 - Museum Archive Room
// ESP32-S3 + DHT22 -> Azure IoT Hub (MQTT over TLS, one persistent connection)
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <DHT.h>

// NOTE: never commit the real SAS token. Paste it only inside Wokwi.
const char* HUB    = "YOUR_HUB_NAME.azure-devices.net";
const char* DEVICE = "s06-2026512827";
const char* SAS    = "PASTE_SAS_TOKEN_HERE";  // "SharedAccessSignature sr=..."

#define DHTPIN 15
DHT dht(DHTPIN, DHT22);
WiFiClientSecure net;
PubSubClient mqtt(net);

const unsigned long INTERVAL = 60000;  // 60 s (card S06)
unsigned long last = 0;
String user, topic;

void connectMqtt() {
  while (!mqtt.connected()) {
    Serial.print("MQTT connecting... ");
    if (mqtt.connect(DEVICE, user.c_str(), SAS)) Serial.println("ok");
    else { Serial.printf("fail rc=%d\n", mqtt.state()); delay(3000); }
  }
}

void setup() {
  Serial.begin(115200);
  dht.begin();
  WiFi.begin("Wokwi-GUEST", "", 6);
  while (WiFi.status() != WL_CONNECTED) delay(250);
  net.setInsecure();  // Wokwi simulation only
  user  = String(HUB) + "/" + DEVICE + "/?api-version=2021-04-12";
  // $.ct / $.ce = content type application/json, encoding utf-8
  topic = String("devices/") + DEVICE +
          "/messages/events/$.ct=application%2Fjson&$.ce=utf-8";
  mqtt.setServer(HUB, 8883);
  mqtt.setBufferSize(512);
  mqtt.setKeepAlive(120);
  connectMqtt();                         // connect once
}

void loop() {
  if (!mqtt.connected()) connectMqtt();  // reconnect only when dropped
  mqtt.loop();

  if (last == 0 || millis() - last >= INTERVAL) {
    last = millis();
    float t = dht.readTemperature();
    float h = dht.readHumidity();
    if (isnan(t) || isnan(h)) { Serial.println("DHT read failed"); return; }
    char buf[160];
    snprintf(buf, sizeof(buf),
      "{\"deviceId\":\"%s\",\"scenario\":\"S06\",\"temperature\":%.1f,\"humidity\":%.1f}",
      DEVICE, t, h);
    bool ok = mqtt.publish(topic.c_str(), buf);
    Serial.printf("sent=%d %s\n", ok, buf);
  }
}
