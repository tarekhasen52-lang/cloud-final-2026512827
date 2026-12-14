# SenseCloud - Museum Archive Room (S06)

**Name:** Hasan Muhammad Tarek (하산 무하마드 타렉) | **Student ID:** 2026512827 | **Scenario:** S06 | **Customer:** City museum archive room (paper and textiles, moisture must stay stable)

**Live dashboard:** https://sc0698217.z12.web.core.windows.net

## Architecture

```
Wokwi ESP32-S3 + DHT22 --MQTT/TLS (one connection)--> IoT Hub "Optivision" (device s06-2026512827)
  |- route to-blob   --> Blob Storage (sc0698217 / telemetry-archive)       [raw archive]
  |- route to-events --> built-in events endpoint --> Function processTelemetry
  |                         |--> Cosmos DB (visionit / iotdb / telemetry): absHumidity + status
  |                         '--> Azure SignalR (sensecloud-signalr1998) --> Dashboard (live)
  |- Event Grid subscription (DeviceTelemetry, filter data.body.humidity not in 40-60)
  |                         --> Logic App sc06-alert-logic --> SMTP --> Email
  '- Azure Monitor metric alert s06-silent-device (no telemetry for 15 min) --> action group ag-s06 --> Email
Dashboard (static website on Blob Storage) --HTTP--> getReadings / getSummaries / negotiate (Functions, CORS)
Timer Function hourlySummary (every hour) --> Cosmos DB summary documents --> getSummaries --> Dashboard
```

## Resource inventory

All resources used by the project carry the tags `course = cloud-final` and `scenario = S06`.

| Resource name | Type | Tier / plan | Region | Tags |
|---|---|---|---|---|
| Optivision | IoT Hub (reused from labs) | F1 (free) | koreacentral | course=cloud-final, scenario=S06 |
| sc0698217 | Storage account (archive + static website) | Standard LRS | koreacentral | course=cloud-final, scenario=S06 |
| visionit | Cosmos DB account (reused, free tier; db `iotdb`, container `telemetry`) | Free tier | koreacentral | course=cloud-final, scenario=S06 |
| sc06-func-47085 | Function App | Consumption | koreacentral | course=cloud-final, scenario=S06 |
| sensecloud-signalr1998 | Azure SignalR (reused from labs, Serverless mode) | Free / Serverless | koreacentral | course=cloud-final, scenario=S06 |
| sc06-alert-logic | Logic App | Consumption | koreacentral | course=cloud-final, scenario=S06 |
| LogicApp... (auto-created) | Event Grid subscription on the IoT Hub | - | koreacentral | - |
| s06-silent-device | Azure Monitor metric alert rule | - | global | course=cloud-final, scenario=S06 |
| ag-s06 | Action group (email) | - | global | course=cloud-final, scenario=S06 |
| s06-budget | Cost Management budget (monthly, 5,000 KRW, alert at 80 %) | - | - | - |

## Derived metric and status

`absHumidity = 6.112 * exp(17.67*T/(T+243.5)) * RH * 2.1674 / (273.15 + T)` (g/m3), rounded to 2 decimals and stored as `absHumidity`.
The status is chosen from the **rounded** value: below 6 = **TOO DRY**, 6 up to (not including) 10 = **STABLE**, 10 or higher = **TOO MOIST**.
Code: `functions/shared/calc.js`, checked by `node functions/shared/calc.test.js`.

| T (C) | RH (%) | absHumidity | status | Email alert |
|---|---|---|---|---|
| 20 | 50 | 8.64 | STABLE | No |
| 22 | 75 | 14.56 | TOO MOIST | Yes |

Both test vectors were sent from Wokwi and the results match (see `docs/evidence/`).

**Alert rule:** humidity outside 40 to 60 %. Event Grid advanced filter: `NumberNotInRange: data.body.humidity, 40 to 60`. Email subject: `[S06] Museum ALERT: <temperature> C, <humidity> %`.

**Dashboard widget:** trend arrow for `absHumidity` compared with the previous reading: up if it rose by more than 0.2, down if it fell by more than 0.2, otherwise flat. Status colours: TOO DRY orange, STABLE green, TOO MOIST red.

## Extension: C4 Hourly summary

**What it does.** A timer-triggered Function `hourlySummary` runs every hour (`0 0 * * * *`). It calculates average, minimum and maximum of temperature, humidity and `absHumidity` for the last hour and stores one document (`type = "summary"`) in the same Cosmos container. The HTTP Function `getSummaries` returns the latest summaries and the dashboard shows them under "Latest hourly summaries".

**How it works.** The Function runs a Cosmos SQL query with `COUNT`, `AVG`, `MIN` and `MAX` over the readings of the last 60 minutes for my device (partition key `/deviceId`). The result is written with an output binding. I reused the existing container so I did not need extra throughput in the free-tier account.

**Why I chose it.** C4 does not need a new Azure service, so it fits the free student subscription. It reuses what we learned in class (timer trigger, Cosmos DB query, HTTP API, dashboard), and I wanted to understand how aggregate queries and scheduled Functions work.

**Status / evidence.** Working. The Function runs every hour and can also be triggered manually. It stores one summary document per run and `getSummaries` returns it to the dashboard (screenshot `docs/evidence/hourly-summary.png`). Example with 3 readings of 21 C / 55 %: count 3, absHumidity avg/min/max 10.07.

## Problems and solutions

1. **Gmail connector refused by Azure.** Saving the Logic App failed with `GmailConnectorPolicyViolation`: the Gmail connector cannot be used together with the Event Grid connector. I replaced it with the SMTP connector (`smtp.gmail.com`, port 587, SSL) and a Google app password.
2. **Function App creation failed with Node 20.** Azure rejected Node 20 because it reached end of life, so no Function App was created and the deployment failed. I recreated it with a supported Node version and redeployed.
3. **MQTT `rc=5` (not authorized) from Wokwi.** The device login worked from my laptop, so the problem was in the sketch. The SAS token had an extra space at the start and the host name case did not match. I generated a new SAS token with the device key and the lower-case host name, and checked its length in the serial monitor.
4. **Free-tier Cosmos DB limit.** The free account has 1000 RU/s in total and already had containers. I did not create a new container; I reused `iotdb/telemetry` (partition key `/deviceId`) and changed the database and container names in the Functions.
5. **Dashboard could not connect to SignalR.** CORS had to allow the dashboard origin and credentials (`supportCredentials`), in the Function App and in the SignalR service.
6. **Azure Monitor alert condition rejected.** The metric name `d2c.telemetry.ingress.success` contains dots, so the CLI read it as a namespace. Quoting the metric name fixed it.
7. **Hourly summary found no readings.** The timer Function stored nothing because its Cosmos query used the `partitionKey` option and returned zero rows. I tested the query locally with and without the option, removed the option and redeployed. The summary is now stored (3 readings, count 3).

## Evidence (docs/evidence)

| Requirement | File |
|---|---|
| 1. Wokwi serial monitor | `docs/evidence/wokwi-serial.png` |
| 2. IoT Hub metrics | `docs/evidence/iothub-metrics.png` |
| 3. Blob Storage with archived files | `docs/evidence/blob-archive.png` |
| 4. Cosmos DB document | `docs/evidence/cosmos-document.png` |
| 5. Function log stream (processTelemetry) | `docs/evidence/function-log-stream.png` |
| 6. Dashboard 20 / 50 (STABLE, arrow down) | `docs/evidence/dashboard-8.64.png` |
| 6. Dashboard 22 / 75 (TOO MOIST, arrow up) | `docs/evidence/dashboard-14.56.png` |
| 7. Alert email from the Logic App | `docs/evidence/alert-email.png` |
| 8. Silent-device alert: fired alert and rule configuration | `docs/evidence/silent-alert-fired.png`, `docs/evidence/silent-alert-config.png` |
| 9. Extension (hourly summary) | `docs/evidence/hourly-summary.png` |
| 10. Cost Management | `docs/evidence/cost-management.png` |

Note for item 8: the alert fired in Azure Monitor and notifies `tarekhasen52@gmail.com` through the action group `ag-s06`. I could not find the notification email in my inbox, so I added the fired alert and the rule configuration instead.

## Demo video

https://drive.google.com/file/d/1jl3Z98NLjRogiHxOJ9PolggsjqUGsZmf/view?usp=sharing
