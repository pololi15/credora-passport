import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Fingerprint,
  Globe2,
  Layers3,
  Link2,
  ListFilter,
  LockKeyhole,
  Minus,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import type { Activity, Aggregate } from "@credora/shared";
import { date, usdc } from "./client";

export function Brand() {
  return (
    <span className="brand">
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>
        Credora <b>Passport</b>
      </span>
    </span>
  );
}

export function ModeTag({ mode }: { mode: "demo" | "real" }) {
  return (
    <span className={"mode " + mode}>
      <span className="status-dot" />
      {mode === "demo" ? "Demo · Datos sintéticos" : "Modo real · Ethereum"}
    </span>
  );
}

export function PassportArt() {
  return (
    <div
      className="passport-stage"
      aria-label="Portada ilustrada del pasaporte Credora, Ethereum y USDC"
      role="img"
    >
      <div className="art-grid" />
      <div className="registration one" />
      <div className="registration two" />
      <div className="passport-book">
        <div className="book-edge" />
        <div className="book-inner">
          <div className="book-top">
            <span>CREDORA</span>
            <span>CP</span>
          </div>
          <div className="book-globe">
            <div className="globe-lines">
              <i />
              <i />
              <i />
              <b />
              <b />
              <b />
            </div>
            <span className="orbit" />
          </div>
          <div className="book-title">Passport</div>
          <div className="book-caption">PASAPORTE DE ACTIVIDAD</div>
          <div className="book-footer">
            <span className="passport-chip">
              <i />
            </span>
            <span>ETH / USDC</span>
          </div>
        </div>
      </div>
      <div className="stage-caption">
        <span className="status-dot" /> ETHEREUM MAINNET <span>•</span> USDC
      </div>
    </div>
  );
}

export function Guide() {
  const steps = [
    {
      icon: Fingerprint,
      title: "Demuestra el control",
      text: "Firma un mensaje con tu wallet o entra con un perfil sintético para explorar la demo.",
    },
    {
      icon: Layers3,
      title: "Revisa tu actividad",
      text: "Consulta tus entradas y salidas de USDC, el periodo observado y la cobertura de los datos.",
    },
    {
      icon: Link2,
      title: "Comparte con permiso",
      text: "Genera un enlace temporal a tus cifras agregadas. Puedes revocarlo cuando quieras.",
    },
  ];
  return (
    <section className="guide" id="como-funciona" tabIndex={-1}>
      <div className="section-title">
        <h2>Cómo funciona</h2>
      </div>
      <div className="step-grid">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <article className="step" key={title}>
            <div className="step-symbol">
              <Icon size={23} />
              <span>PASO 0{i + 1}</span>
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Limitations() {
  return (
    <aside className="privacy-note" id="privacidad" tabIndex={-1}>
      <ShieldCheck size={21} />
      <div>
        <strong>Privacidad y alcance</strong>
        <p>
          Una firma acredita el control de una wallet en ese momento. Las
          transferencias observadas no demuestran ingresos laborales, identidad
          legal ni solvencia. Credora no evalúa ni aprueba créditos.
        </p>
      </div>
    </aside>
  );
}

export function Metrics({ metrics }: { metrics: Activity["metrics"] }) {
  const values = [
    {
      label: "Entradas",
      icon: ArrowDownLeft,
      amount: usdc(metrics.inAtomic),
      unit: "USDC",
    },
    {
      label: "Salidas",
      icon: ArrowUpRight,
      amount: usdc(metrics.outAtomic),
      unit: "USDC",
    },
    {
      label: "Neto observado",
      icon: Minus,
      amount: usdc(metrics.netAtomic),
      unit: "USDC",
    },
    {
      label: "Eventos",
      icon: Layers3,
      amount: metrics.eventCount.toLocaleString("es"),
      unit: "eventos",
    },
  ];
  return (
    <div className="metrics">
      {values.map(({ label, icon: Icon, amount, unit }) => (
        <div className="metric" key={label}>
          <div>
            <Icon size={17} />
            {label}
          </div>
          <strong>{amount}</strong>
          <small>{unit}</small>
        </div>
      ))}
    </div>
  );
}

export function Source({ data }: { data: Pick<Activity, "coverage"> }) {
  const c = data.coverage;
  return (
    <div className={"source " + (c.status === "partial" ? "partial" : "")}>
      <div className="source-title">
        {c.status === "complete" ? (
          <Check size={17} />
        ) : (
          <CircleHelp size={17} />
        )}
        <strong>
          {c.status === "complete" ? "Cobertura completa" : "Cobertura parcial"}
        </strong>
      </div>
      <span>
        <CalendarDays size={15} />
        {date(c.from)} – {date(c.to)} UTC
      </span>
      <span>
        <Globe2 size={15} />
        {c.provider === "synthetic" ? "Fuente sintética" : "Etherscan V2"}
      </span>
      {c.reason.length > 0 && <p>{c.reason.join(" · ")}</p>}
    </div>
  );
}

export function Methodology({
  data,
}: {
  data: Pick<Activity, "coverage" | "metrics">;
}) {
  return (
    <details className="method">
      <summary>
        <BookOpen size={17} /> Metodología y alcance <ChevronDown size={16} />
      </summary>
      <div>
        <p>
          El cálculo suma eventos de transferencia del contrato USDC en Ethereum
          mainnet durante los últimos 90 días UTC. Los importes conservan los
          seis decimales de USDC.
        </p>
        <p>
          El neto resta las salidas de las entradas. Los{" "}
          {data.metrics.selfCount} autoenvíos se excluyen de esas sumas. Otros
          movimientos entre wallets del mismo titular podrían contarse como
          entradas o salidas.
        </p>
        <p>
          La consulta incluye {data.coverage.observedCount} eventos observados.
          Fecha de consulta: {date(data.coverage.fetchedAt, true)} UTC. La
          cobertura parcial limita el alcance de los totales mostrados.
        </p>
      </div>
    </details>
  );
}

export function Monthly({ monthly }: { monthly: Activity["monthly"] }) {
  const max = monthly.reduce(
    (largest, row) =>
      [largest, BigInt(row.inAtomic), BigInt(row.outAtomic)].reduce((a, b) =>
        a > b ? a : b,
      ),
    0n,
  );
  const percent = (value: string) =>
    max === 0n ? 0 : Number((BigInt(value) * 1000n) / max) / 10;
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Actividad mensual</h2>
        <span className="unit">USDC</span>
      </div>
      <div className="legend">
        <span>
          <i />
          Entradas
        </span>
        <span>
          <i />
          Salidas
        </span>
      </div>
      {monthly.length === 0 ? (
        <p className="quiet">Aún no hay periodos observados.</p>
      ) : (
        <ul className="month-list">
          {monthly.map((row) => (
            <li key={row.month}>
              <strong>
                {row.month}
                {row.partial && <small>Periodo parcial</small>}
              </strong>
              <div className="month-values">
                <div>
                  <progress
                    aria-label={"Entradas " + row.month}
                    max="100"
                    value={percent(row.inAtomic)}
                  />
                  <span>{usdc(row.inAtomic)}</span>
                </div>
                <div>
                  <progress
                    aria-label={"Salidas " + row.month}
                    max="100"
                    value={percent(row.outAtomic)}
                  />
                  <span>{usdc(row.outAtomic)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Transfers({ transfers }: { transfers: Activity["transfers"] }) {
  const [page, setPage] = useState(0);
  const size = 6;
  const labels = { in: "Entrada", out: "Salida", self: "Autoenvío" };
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Eventos observados</h2>
        <ListFilter size={18} />
      </div>
      {transfers.length === 0 ? (
        <p className="empty">
          No se observaron transferencias en el detalle disponible.
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha UTC</th>
                  <th>Movimiento</th>
                  <th>Importe USDC</th>
                </tr>
              </thead>
              <tbody>
                {transfers
                  .slice(page * size, (page + 1) * size)
                  .map((t, index) => (
                    <tr key={index}>
                      <td>{date(t.at)}</td>
                      <td>
                        {labels[t.direction]}
                        {t.kind === "mint"
                          ? " · emisión"
                          : t.kind === "burn"
                            ? " · quema"
                            : ""}
                      </td>
                      <td>{usdc(t.amountAtomic)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {transfers.length > size && (
            <div className="pagination">
              <button disabled={page === 0} onClick={() => setPage(page - 1)}>
                Anterior
              </button>
              <span>
                {page + 1} de {Math.ceil(transfers.length / size)}
              </span>
              <button
                disabled={(page + 1) * size >= transfers.length}
                onClick={() => setPage(page + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function AggregateView({ aggregate }: { aggregate: Aggregate }) {
  return (
    <>
      <Source data={aggregate} />
      <Metrics metrics={aggregate.metrics} />
      <Monthly monthly={aggregate.monthly} />
      <Methodology data={aggregate} />
    </>
  );
}

export function Landing({
  busy,
  step,
  onDemo,
  onWallet,
}: {
  busy: boolean;
  step: string;
  onDemo: () => void;
  onWallet: () => void;
}) {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="small-title">
            <span className="status-dot" /> PASAPORTE DE ACTIVIDAD ON-CHAIN
          </span>
          <h1>
            Tu actividad,
            <br />
            <em>bajo tu control.</em>
          </h1>
          <p>
            Convierte tus transferencias de USDC en un reporte claro y
            verificable. Tú decides con quién compartirlo y por cuánto tiempo.
          </p>
          <div className="actions">
            <button className="primary" onClick={onDemo} disabled={busy}>
              Probar demo <ArrowRight size={18} />
            </button>
            <button onClick={onWallet} disabled={busy}>
              <Fingerprint size={17} /> Conectar wallet
            </button>
          </div>
          <span className="hero-hint" role="status">
            <LockKeyhole size={14} />
            {step || "Demo sin wallet · Firma sin gas en modo real"}
          </span>
        </div>
        <PassportArt />
      </section>
      <Guide />
      <Limitations />
    </>
  );
}
