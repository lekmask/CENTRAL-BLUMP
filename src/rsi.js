export function parseCloseSeries(raw) {
  const tokens = String(raw ?? "").trim().split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const values = tokens.map(Number);
  if (values.some(value => !Number.isFinite(value) || value <= 0)) {
    throw new TypeError("Chaque cours doit être un nombre positif.");
  }
  return values;
}

export function parseHistoricalSeries(raw) {
  const lines = String(raw ?? "").replace(/^\uFEFF/, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const firstCells = lines[0].split(/[;,]/).map(cell => cell.trim().toLowerCase());
  const hasHeader = firstCells.length === 2
    && ["date", "datetime", "timestamp"].includes(firstCells[0])
    && ["close", "closing_price", "price"].includes(firstCells[1]);
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const points = dataLines.map((line, index) => {
    const cells = line.split(/[;,]/).map(cell => cell.trim());
    if (cells.length !== 2 || !cells[0] || !cells[1]) {
      throw new TypeError(`Ligne ${index + (hasHeader ? 2 : 1)} invalide : format attendu date;clôture.`);
    }
    const timestamp = Date.parse(cells[0]);
    const close = Number(cells[1]);
    if (!Number.isFinite(timestamp) || !Number.isFinite(close) || close <= 0) {
      throw new TypeError(`Ligne ${index + (hasHeader ? 2 : 1)} invalide : date ou cours incorrect.`);
    }
    return { date: new Date(timestamp).toISOString(), close };
  });
  for (let index = 1; index < points.length; index += 1) {
    if (Date.parse(points[index].date) <= Date.parse(points[index - 1].date)) {
      throw new TypeError("Les dates doivent être strictement croissantes, sans doublon.");
    }
  }
  return points;
}

export function describeRsiAlignment(values) {
  if (!Array.isArray(values) || values.length !== 3 || values.some(value => !Number.isFinite(value))) {
    return { spread: null, label: "Historique insuffisant", detail: "Renseigne assez de clôtures pour calculer les trois horizons." };
  }
  const spread = Math.max(...values) - Math.min(...values);
  if (spread <= 8) return { spread, label: "Convergence forte", detail: "Les trois horizons RSI sont proches ; cela décrit une cohérence du momentum, pas un signal d'achat ou de vente." };
  if (spread <= 18) return { spread, label: "Dispersion modérée", detail: "Les horizons diffèrent ; examine la période et la qualité des données avant toute interprétation." };
  return { spread, label: "Divergence marquée", detail: "Le momentum court et long terme s'écartent nettement ; ce constat n'anticipe pas le sens futur du marché." };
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
