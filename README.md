# SenseCloud - Museum Archive Room (S06)

**Name:** Hasan Muhammad Tarek | **Student ID:** 2026512827 | **Scenario:** S06 | **Customer:** City museum archive room (paper and textiles, stable moisture)

## Architecture

```
Wokwi ESP32-S3 + DHT22 --MQTT/TLS--> IoT Hub (s06-2026512827)
  |- route to-blob   --> Blob Storage (raw archive)
  |- route to-events --> built-in events --> Function processTelemetry --> Cosmos DB (+ absHumidity, status)
  |                                                          '--> Azure SignalR --> Dashboard (live)
  |- Event Grid (Device Telemetry, humidity not in 40-60) --> Logic App --> Email
  '- Azure Monitor alert (no telemetry 15 min) --> Action group --> Email
Dashboard --HTTP--> getReadings / getSummaries (Functions, CORS) --> Cosmos DB
Timer Function hourlySummary (hourly) --> Cosmos DB summary documents
```
TODO: replace with a drawn diagram (draw.io / mermaid) and save as `docs/architecture.png`.

## Resource inventory
All resources are tagged `course = cloud-final`, `scenario = S06`.

| Resource name | Type | Tier / plan | Region | Tags |
|---|---|---|---|---|
| TODO | IoT Hub | F1 | TODO | course, scenario |
| TODO | Storage account | Standard LRS | TODO | course, scenario |
| TODO | Cosmos DB account | Free tier | TODO | course, scenario |
| TODO | Function App (+ plan, App Insights) | Consumption | TODO | course, scenario |
| TODO | Azure SignalR | Free / Serverless | TODO | course, scenario |
| TODO | Logic App | Consumption | TODO | course, scenario |
| TODO | Event Grid system topic | - | TODO | course, scenario |
| TODO | Alert rule + Action group | - | TODO | course, scenario |

## Derived metric and status
`absHumidity = 6.112 * exp(17.67*T/(T+243.5)) * RH * 2.1674 / (273.15+T)`, rounded to 2 decimals, stored as `absHumidity`.
Status is chosen from the **rounded** value: below 6 = TOO DRY, 6 up to (not including) 10 = STABLE, 10 or higher = TOO MOIST.
Code: `functions/shared/calc.js`, tested by `node functions/shared/calc.test.js`.

| T (C) | RH (%) | absHumidity | status | Email alert |
|---|---|---|---|---|
| 20 | 50 | 8.64 | STABLE | No |
| 22 | 75 | 14.56 | TOO MOIST | Yes |

Dashboard widget: trend arrow compared with the previous reading (up if it rose by more than 0.2, down if it fell by more than 0.2, otherwise flat).

## Extension: C4 Hourly summary
TODO (write in your own words): what it does, how it works (timer `0 0 * * * *`, Cosmos SQL aggregate over the last hour, summary document with `type = "summary"`, shown on the dashboard via `getSummaries`), and why you chose it.

## Problems and solutions
1. TODO
2. TODO
3. TODO

## Demo video
TODO: unlisted YouTube / Google Drive link (max 5 min)
