import { useMemo, useState } from "react";
import { Activity, ClipboardList, Info } from "lucide-react";
import { calculateWilderRsi, describeRsi, describeRsiAlignment, parseHistoricalSeries } from "./rsi.js";
import "./rsi.css";

const INSTRUMENTS = [
  ["KO", "Coca-Cola (KO)"],
  ["WTI", "Pétrole WTI"],
  ["BTC-USD", "Bitcoin (BTC)"],
  ["ETH-USD", "Ethereum (ETH)"]
];

const PERIODS = [7, 14, 21];
const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export default function RsiPanel() {
  const [instrument, setInstrument] = useState("KO");
  const [rawHistory, setRawHistory] = useState("");
  const parsed = useMemo(() => {
    try {
      return { values: parseHistoricalSeries(rawHistory), error: "" };
    } catch (error) {
      return { values: [], error: error.message || "Historique invalide." };
    }
  }, [rawHistory]);

  const closes = parsed.values.map(point => point.close);
  const results = PERIODS.map(period => ({
    period,
    value: calculateWilderRsi(closes, period)
  }));
  const alignment = describeRsiAlignment(results.map(result => result.value));
  const latest = parsed.values.at(-1);

  return (
    <section className="rsi-panel">
      <div className="rsi-heading">
        <span><Activity size={19}/></span>
        <div>
          <h2>RSI Wilder · 7 / 14 / 21</h2>
          <p>Analyse multi-horizon avec historique daté et contrôle de cohérence.</p>
        </div>
      </div>

      <div className="rsi-controls">
        <label>
          Instrument
          <select value={instrument} onChange={event => setInstrument(event.target.value)}>
            {INSTRUMENTS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select>
        </label>
        <label>
          Historique CSV · date;clôture
          <textarea
            rows={7}
            value={rawHistory}
            onChange={event => setRawHistory(event.target.value)}
            placeholder={"date;close\n2026-11-01;62.15\n2026-11-02;62.40\n2026-11-03;61.95\n..."}
          />
        </label>
      </div>

      {parsed.error && <p className="rsi-error" role="alert">{parsed.error}</p>}

      <div className="rsi-meta">
        <span><ClipboardList size={14}/> {parsed.values.length} clôture(s) validée(s)</span>
        <span>Symbole : {instrument}</span>
        <span>Source : saisie CSV manuelle</span>
        {latest && <span>Dernière donnée : {dateFormatter.format(new Date(latest.date))} · {latest.close}</span>}
      </div>

      <div className="rsi-results">
        {results.map(({ period, value }) => (
          <article className="rsi-result" key={period}>
            <span>RSI {period}</span>
            <strong>{value === null ? "—" : value.toFixed(2)}</strong>
            <small>{value === null ? `Il faut au moins ${period + 1} clôtures` : describeRsi(value)}</small>
          </article>
        ))}
      </div>

      <div className="rsi-alignment">
        <div><span>Lecture multi-horizon</span><strong>{alignment.label}</strong></div>
        <b>{alignment.spread === null ? "—" : `${alignment.spread.toFixed(2)} pts d'écart`}</b>
        <p>{alignment.detail}</p>
      </div>

      <div className="rsi-note">
        <Info size={15}/>
        <p>Les dates doivent être strictement croissantes et les clôtures positives. Les RSI sont calculés localement selon Wilder. La convergence ou divergence décrit uniquement les valeurs calculées ; ce n’est ni une prévision ni un conseil d’investissement. Les cotations KO, WTI et crypto ne sont pas encore reliées à une source de marché autorisée. OKX reste non connecté et en lecture seule ; aucune clé API n’est demandée ici.</p>
      </div>
    </section>
  );
}
