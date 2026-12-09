export function parseCloseSeries(raw) {
  const tokens = String(raw ?? "").trim().split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const values = tokens.map(Number);
  if (values.some(value => !Number.isFinite(value) || value <= 0)) {
    throw new TypeError("Chaque cours doit être un nombre positif.");
  }
  return values;
}

export function calculateWilderRsi(closes, period) {
  if (!Array.isArray(closes) || !Number.isInteger(period) || period < 2) return null;
  if (closes.length < period + 1) return null;
  if (closes.some(value => !Number.isFinite(value) || value <= 0)) return null;

  let averageGain = 0;
  let averageLoss = 0;
  for (let index = 1; index <= period; index += 1) {
    const change = closes[index] - closes[index - 1];
    averageGain += Math.max(change, 0);
    averageLoss += Math.max(-change, 0);
  }
  averageGain /= period;
  averageLoss /= period;

  for (let index = period + 1; index < closes.length; index += 1) {
    const change = closes[index] - closes[index - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);
    averageGain = ((averageGain * (period - 1)) + gain) / period;
    averageLoss = ((averageLoss * (period - 1)) + loss) / period;
  }

  if (averageGain === 0 && averageLoss === 0) return 50;
  if (averageLoss === 0) return 100;
  return 100 - (100 / (1 + (averageGain / averageLoss)));
}

export function describeRsi(value) {
  if (!Number.isFinite(value)) return "Données insuffisantes";
  if (value <= 30) return "Sous 30 · zone basse";
  if (value <= 40) return "30–40 · zone faible";
  if (value <= 60) return "40–60 · zone neutre";
  return "Au-dessus de 60 · zone forte";
}
