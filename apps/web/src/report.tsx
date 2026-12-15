import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileKey2,
  Link2,
  LockKeyhole,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  acknowledged,
  api,
  date,
  describeError,
  reportSchema,
  shareCreated,
  shareList,
  type Report,
  type Share,
} from "./client";
import type { Navigate } from "./dashboard";
import { AggregateView, Limitations, ModeTag } from "./presentation";

export function Digest({ digest }: { digest: string }) {
  const [message, setMessage] = useState("");
  return (
    <section className="digest">
      <FileKey2 size={20} />
      <div>
        <strong>Huella del reporte · SHA-256</strong>
        <code>{digest}</code>
        <small>Identifica el contenido agregado de esta versión.</small>
      </div>
      <button
        aria-label="Copiar huella"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(digest);
            setMessage("Huella copiada.");
          } catch {
            setMessage("Selecciona la huella y cópiala manualmente.");
          }
        }}
      >
        <Copy size={16} />
      </button>
      <span role="status">{message}</span>
    </section>
  );
}

function AccessManager({
  report,
  onDelete,
}: {
  report: Report;
  onDelete: () => void;
}) {
  const base = "/reports/" + encodeURIComponent(report.reportId);
  const [shares, setShares] = useState<Share[]>([]);
  const [consent, setConsent] = useState(false);
  const [ttl, setTtl] = useState(1);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<{ shareId: string; url: string } | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const r = await api(base + "/shares", shareList, { signal });
      if (!signal?.aborted) setShares(r.shares);
    },
    [base],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal).catch((e) => {
      if (!controller.signal.aborted) setError(describeError(e));
    });
    return () => controller.abort();
  }, [load]);
  const act = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      await action();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };
  const create = async () => {
    const result = await api(base + "/shares", shareCreated, {
      method: "POST",
      body: { consent, ttlHours: ttl },
    });
    const url = new URL("/verify", location.origin);
    url.hash = result.token;
    setIssued({ shareId: result.shareId, url: url.href });
    setConsent(false);
    setStatus("Enlace creado. Guarda una copia antes de salir de esta página.");
    await load();
  };
  const revoke = async (id: string) => {
    await api(base + "/shares/" + encodeURIComponent(id), acknowledged, {
      method: "DELETE",
    });
    if (issued?.shareId === id) setIssued(null);
    setStatus(
      "Enlace revocado. El receptor ya no puede volver a consultar el reporte.",
    );
    await load();
  };
  return (
    <section className="panel access">
      <div className="panel-heading">
        <h2>Compartir reporte</h2>
        <Link2 size={19} />
      </div>
      <p>
        El receptor verá los indicadores, el periodo y la metodología que
        aparecen arriba. La dirección de la wallet y el detalle de eventos son
        privados.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (consent && !busy) void act(create);
        }}
      >
        <div className="share-fields">
          <label>
            Duración del acceso
            <select
              value={ttl}
              onChange={(e) => setTtl(Number(e.target.value))}
            >
              {[1, 6, 12, 24].map((h) => (
                <option key={h} value={h}>
                  {h} {h === 1 ? "hora" : "horas"}
                </option>
              ))}
            </select>
          </label>
          <div className="share-view">
            <LockKeyhole size={17} />
            <span>Vista agregada de solo lectura</span>
          </div>
        </div>
        <label className="consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          Autorizo compartir la vista agregada por el tiempo seleccionado.
        </label>
        <button className="primary" disabled={!consent || busy}>
          <Link2 size={16} />
          Crear enlace
        </button>
      </form>
      {issued && (
        <div className="issued">
          <label htmlFor="issued-link">Enlace temporal de acceso</label>
          <input
            id="issued-link"
            value={issued.url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <div className="actions">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(issued.url);
                  setStatus("Enlace copiado.");
                } catch {
                  setStatus("Selecciona el enlace y cópialo manualmente.");
                }
              }}
            >
              <Copy size={15} />
              Copiar enlace
            </button>
            <a
              className="button"
              href={issued.url}
              target="_blank"
              rel="noreferrer"
            >
              Abrir verificación <ExternalLink size={15} />
            </a>
          </div>
        </div>
      )}
      <h3>Accesos emitidos</h3>
      {shares.length === 0 ? (
        <p className="quiet">Este reporte todavía no tiene enlaces.</p>
      ) : (
        <ul className="reports">
          {shares.map((s, i) => {
            const active = !s.revokedAt && Date.parse(s.expiresAt) > Date.now();
            return (
              <li key={s.shareId}>
                {active ? <Check size={17} /> : <X size={17} />}
                <div>
                  <strong>
                    Enlace {i + 1} ·{" "}
                    {s.revokedAt ? "Revocado" : active ? "Activo" : "Caducado"}
                  </strong>
                  <small>Vence el {date(s.expiresAt, true)} UTC</small>
                </div>
                {active && (
                  <button
                    disabled={busy}
                    onClick={() => void act(() => revoke(s.shareId))}
                  >
                    Revocar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="quiet">
        Revocar bloquea consultas futuras. El receptor puede conservar copias
        que ya haya guardado.
      </p>
      {status && (
        <p role="status" className="success">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="delete-block">
        {confirmDelete ? (
          <>
            <p>Al borrar el reporte se desactivarán todos sus enlaces.</p>
            <div className="actions">
              <button
                disabled={busy}
                className="danger"
                onClick={() =>
                  void act(async () => {
                    await api(base, acknowledged, { method: "DELETE" });
                    onDelete();
                  })
                }
              >
                Confirmar borrado
              </button>
              <button disabled={busy} onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
            </div>
          </>
        ) : (
          <button className="danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={15} />
            Borrar reporte
          </button>
        )}
      </div>
    </section>
  );
}

export function ReportPage({
  id,
  navigate,
}: {
  id: string;
  navigate: Navigate;
}) {
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void api("/reports/" + encodeURIComponent(id), reportSchema, {
      signal: controller.signal,
    })
      .then((r) => {
        if (!controller.signal.aborted) setReport(r);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(describeError(e));
      });
    return () => controller.abort();
  }, [id, attempt]);
  return (
    <div className="workspace">
      <button className="back" onClick={() => navigate("/dashboard")}>
        <ArrowLeft size={16} />
        Volver al panel
      </button>
      {error ? (
        <div className="error" role="alert">
          {error}{" "}
          <button onClick={() => setAttempt(attempt + 1)}>Reintentar</button>
        </div>
      ) : !report ? (
        <p role="status">Cargando reporte…</p>
      ) : (
        <>
          <ModeTag mode={report.aggregate.mode} />
          <div className="page-title">
            <div>
              <h1>Reporte de actividad</h1>
              <p>
                Creado el {date(report.createdAt, true)} UTC · Vence el{" "}
                {date(report.expiresAt, true)} UTC
              </p>
            </div>
            <span className="private-label">
              <ShieldCheck size={17} /> Vista del titular
            </span>
          </div>
          <AggregateView aggregate={report.aggregate} />
          <Digest digest={report.digest} />
          <AccessManager
            report={report}
            onDelete={() => navigate("/reports")}
          />
          <Limitations />
        </>
      )}
    </div>
  );
}
