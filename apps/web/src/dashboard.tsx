import { useCallback, useEffect, useState } from "react";
import { ArrowRight, FilePlus2, FileText, RefreshCw } from "lucide-react";
import {
  api,
  date,
  describeError,
  reportList,
  reportSchema,
  snapshotSchema,
  type ReportInfo,
  type Session,
  type Snapshot,
} from "./client";
import {
  Metrics,
  ModeTag,
  Monthly,
  Source,
  Transfers,
  Methodology,
} from "./presentation";

export type Navigate = (path: string) => void;
type PageProps = { session: Session; navigate: Navigate };

export function Reports({ navigate }: { navigate: Navigate }) {
  const [reports, setReports] = useState<ReportInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState<string>();
  const load = useCallback(async (next?: string, signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const result = await api(
        "/reports" + (next ? "?cursor=" + encodeURIComponent(next) : ""),
        reportList,
        { signal },
      );
      if (signal?.aborted) return;
      setReports((previous) =>
        next ? [...previous, ...result.reports] : result.reports,
      );
      setCursor(result.cursor);
    } catch (e) {
      if (!signal?.aborted) setError(describeError(e));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, controller.signal);
    return () => controller.abort();
  }, [load]);
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Mis reportes</h2>
        <FileText size={18} />
      </div>
      {error && (
        <div role="alert" className="error">
          {error} <button onClick={() => void load(cursor)}>Reintentar</button>
        </div>
      )}
      {loading && <p role="status">Cargando reportes…</p>}
      {!loading && !error && reports.length === 0 && (
        <p className="empty">
          Tus reportes aparecerán aquí cuando generes el primero.
        </p>
      )}
      <ul className="reports">
        {reports.map((r) => (
          <li key={r.reportId}>
            <FileText size={18} />
            <div>
              <strong>Reporte de actividad</strong>
              <small>{date(r.createdAt, true)} UTC</small>
            </div>
            <button
              onClick={() => navigate("/reports/" + r.reportId)}
              aria-label={"Abrir reporte del " + date(r.createdAt, true)}
            >
              Abrir <ArrowRight size={14} />
            </button>
          </li>
        ))}
      </ul>
      {cursor && (
        <button disabled={loading} onClick={() => void load(cursor)}>
          Ver más reportes
        </button>
      )}
    </section>
  );
}

const lastSnapshots = new WeakMap<Session, string>();

export function Dashboard({ session, navigate }: PageProps) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const sync = useCallback(
    async (cached?: string, signal?: AbortSignal) => {
      setBusy("Consultando actividad…");
      setError("");
      try {
        const result = cached
          ? await api(
              "/activity/" + encodeURIComponent(cached),
              snapshotSchema,
              { signal },
            )
          : await api("/activity/sync", snapshotSchema, {
              method: "POST",
              signal,
            });
        if (signal?.aborted) return;
        if (result.mode !== session.mode)
          throw new Error(
            "La sesión ha cambiado. Actualiza la página para continuar.",
          );
        setSnapshot(result);
        lastSnapshots.set(session, result.snapshotId);
        history.replaceState(
          { snapshotId: result.snapshotId },
          "",
          location.href,
        );
      } catch (e) {
        if (!signal?.aborted) setError(describeError(e));
      } finally {
        if (!signal?.aborted) setBusy("");
      }
    },
    [session],
  );
  useEffect(() => {
    const controller = new AbortController();
    const cached: unknown =
      history.state?.snapshotId ?? lastSnapshots.get(session);
    if (typeof cached === "string" || session.mode === "demo")
      void sync(
        typeof cached === "string" ? cached : undefined,
        controller.signal,
      );
    return () => controller.abort();
  }, [session, sync]);
  const create = async () => {
    if (!snapshot) return;
    setBusy("Generando reporte…");
    setError("");
    try {
      const report = await api("/reports", reportSchema, {
        method: "POST",
        body: { snapshotId: snapshot.snapshotId },
      });
      navigate("/reports/" + report.reportId);
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="workspace">
      <ModeTag mode={session.mode} />
      <div className="page-title">
        <div>
          <h1>Panel de actividad</h1>
          <p>USDC en Ethereum · Ventana de 90 días UTC</p>
        </div>
        <div className="actions">
          <button disabled={!!busy} onClick={() => void sync()}>
            <RefreshCw size={16} />
            {snapshot ? "Actualizar" : "Sincronizar"}
          </button>
          <button
            className="primary"
            disabled={!snapshot || !!busy}
            onClick={() => void create()}
          >
            <FilePlus2 size={17} />
            Generar reporte
          </button>
        </div>
      </div>
      {session.address && (
        <p className="account">
          Wallet conectada{" "}
          <code>
            {session.address.slice(0, 6)}…{session.address.slice(-4)}
          </code>
        </p>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {busy && (
        <p role="status" className="notice">
          {busy}
        </p>
      )}
      {snapshot ? (
        <>
          <Source data={snapshot} />
          <Metrics metrics={snapshot.metrics} />
          <div className="dashboard-grid">
            <Monthly monthly={snapshot.monthly} />
            <Transfers
              key={snapshot.snapshotId}
              transfers={snapshot.transfers}
            />
          </div>
          <Methodology data={snapshot} />
        </>
      ) : (
        !busy &&
        !error && (
          <div className="panel empty">
            Sincroniza para consultar los movimientos USDC de tu wallet con
            Etherscan.
          </div>
        )
      )}
      <Reports navigate={navigate} />
    </div>
  );
}
