import { useMemo, useState } from "react";
import { Activity, ClipboardList, Info } from "lucide-react";
import { calculateWilderRsi, describeRsi, parseCloseSeries } from "./rsi.js";
import "./rsi.css";

const INSTRUMENTS = [
  ["KO", "Coca-Cola (KO)"],
  ["WTI", "Pétrole WTI"],
  ["BTC-USD", "Bitcoin (BTC)"],
  ["ETH-USD", "Ethereum (ETH)"]
];

const PERIODS = [7, 14, 21];

export default function RsiPanel() {
  const [instrument, setInstrument] = useState("KO");
  const [rawCloses, setRawCloses] = useState("");
  const parsed = useMemo(() => {
    try {
      return { values: parseCloseSeries(rawCloses), error: "" };
    } catch (error) {
      return { values: [], error: error.message || "Série de cours invalide." };
    }
  }, [rawCloses]);

  const results = PERIODS.map(period => ({
    period,
    value: calculateWilderRsi(parsed.values, period)
  }));

  return (
    <section className="rsi-panel">
      <div className="rsi-heading">
        <span><Activity size={19}/></span>
        <div>
          <h2>RSI Wilder · 7 / 14 / 21</h2>
          <p>Calcul local à partir des cours de clôture fournis. Aucun flux de marché n’est connecté.</p>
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
          Cours de clôture
          <textarea
            rows={5}
            value={rawCloses}
            onChange={event => setRawCloses(event.target.value)}
            placeholder="Colle ici les cours historiques, du plus ancien au plus récent. Sépare-les par des virgules, espaces ou retours à la ligne."
          />
        </label>
      </div>

      {parsed.error && <p className="rsi-error" role="alert">{parsed.error}</p>}

      <div className="rsi-meta">
        <span><ClipboardList size={14}/> {parsed.values.length} clôture(s) saisie(s)</span>
        <span>Symbole : {instrument}</span>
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

      <div className="rsi-note">
        <Info size={15}/>
        <p>Interprétation indicative : seuils 30 / 40 / 60. Ce calculateur ne fournit pas de signal garanti ni de conseil d’investissement. Les cotations KO, WTI et crypto devront être reliées à une source autorisée avant l’affichage de données en direct. Le portefeuille OKX reste séparé et en lecture seule ; aucune clé API n’est demandée ici.</p>
      </div>
    </section>
  );
}
