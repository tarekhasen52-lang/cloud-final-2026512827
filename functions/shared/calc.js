// absHumidity (g/m3) from T (C) and RH (%), rounded to 2 dp
function absHumidity(T, RH) {
  const v = 6.112 * Math.exp((17.67 * T) / (T + 243.5)) * RH * 2.1674 / (273.15 + T);
  return Math.round((v + Number.EPSILON) * 100) / 100;
}
// status uses the ROUNDED value
function statusOf(ah) {
  if (ah < 6) return "TOO DRY";
  if (ah < 10) return "STABLE";
  return "TOO MOIST";
}
module.exports = { absHumidity, statusOf };
