const { CosmosClient } = require("@azure/cosmos");
const DEVICE = "s06-2026512827";

module.exports = async function (context, timer) {
  const client = new CosmosClient(process.env.COSMOS_CONN);
  const container = client.database("sensecloud").container("readings");
  const to = new Date();
  const from = new Date(to.getTime() - 3600 * 1000);

  const { resources } = await container.items.query({
    query: `SELECT COUNT(1) AS n,
              AVG(c.temperature) AS tAvg, MIN(c.temperature) AS tMin, MAX(c.temperature) AS tMax,
              AVG(c.humidity) AS hAvg, MIN(c.humidity) AS hMin, MAX(c.humidity) AS hMax,
              AVG(c.absHumidity) AS aAvg, MIN(c.absHumidity) AS aMin, MAX(c.absHumidity) AS aMax
            FROM c
            WHERE c.type = 'reading' AND c.deviceId = @d AND c.ts >= @f AND c.ts < @t`,
    parameters: [
      { name: "@d", value: DEVICE },
      { name: "@f", value: from.toISOString() },
      { name: "@t", value: to.toISOString() }
    ]
  }, { partitionKey: DEVICE }).fetchAll();

  const r = resources[0];
  if (!r || !r.n) { context.log("no readings in the last hour"); return; }
  const r2 = x => Math.round(x * 100) / 100;

  context.bindings.outSummary = {
    id: `summary-${DEVICE}-${from.toISOString()}`,
    type: "summary",
    deviceId: DEVICE,
    from: from.toISOString(), to: to.toISOString(), count: r.n,
    temperature: { avg: r2(r.tAvg), min: r.tMin, max: r.tMax },
    humidity:    { avg: r2(r.hAvg), min: r.hMin, max: r.hMax },
    absHumidity: { avg: r2(r.aAvg), min: r.aMin, max: r.aMax }
  };
  context.log(`summary stored: ${r.n} readings`);
};
