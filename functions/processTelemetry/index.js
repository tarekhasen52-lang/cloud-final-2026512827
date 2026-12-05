const { absHumidity, statusOf } = require("../shared/calc");
const DEVICE = "s06-2026512827";

module.exports = async function (context, messages) {
  const docs = [];
  const now = Date.now();
  messages.forEach((m, i) => {
    const msg = typeof m === "string" ? JSON.parse(m) : m;
    if (msg.deviceId !== DEVICE) return;
    const absH = absHumidity(Number(msg.temperature), Number(msg.humidity));
    docs.push({
      id: `${msg.deviceId}-${now}-${i}`,
      type: "reading",
      deviceId: msg.deviceId,
      scenario: msg.scenario,
      temperature: msg.temperature,
      humidity: msg.humidity,
      absHumidity: absH,
      status: statusOf(absH),
      ts: new Date(now + i).toISOString()
    });
  });
  if (!docs.length) return;
  context.bindings.outDocs = docs;
  context.bindings.signalRMessages = docs.map(d => ({ target: "newReading", arguments: [d] }));
  context.log(`processed ${docs.length} reading(s)`);
};
