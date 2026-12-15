import { useEffect, useRef, useState } from "react";
import { Link2, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { api, ApiError, date, describeError, resolved } from "./client";
import { AggregateView, Limitations, ModeTag } from "./presentation";
import { Digest } from "./report";

function extractToken(value: string) {
  const input = value.trim();
  let raw = input;
  if (input.startsWith("https://") || input.startsWith("http://")) {
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      return "";
    }
    if (url.origin !== location.origin || url.pathname !== "/verify") return "";
    raw = url.hash.slice(1);
  }
  if (raw.startsWith("token=")) raw = raw.slice(6);
  return /^[A-Za-z0-9_-]{32,128}$/.test(raw) ? raw : "";
}

export function VerifyPage() {
  const [input, setInput] = useState("");
  const [report, setReport] = useState<z.infer<typeof resolved>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lastToken = useRef("");
  const controller = useRef<AbortController | null>(null);
  const resolve = async (value: string) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setError("");
    setReport(undefined);
    setInput("");
    const token = extractToken(value);
    lastToken.current = "";
    if (!token) {
      setBusy(false);
      setError(
        "El enlace no está disponible. Solicita un enlace vigente al titular.",
      );
      return;
    }
    setBusy(true);
    try {
      const result = await api("/share/resolve", resolved, {
        method: "POST",
        body: { token },
        signal: abort.signal,
      });
      if (!abort.signal.aborted) {
        setReport(result);
        lastToken.current = token;
      }
    } catch (e) {
      if (!abort.signal.aborted)
        setError(
          e instanceof ApiError && [400, 401, 404].includes(e.status)
            ? "El enlace no está disponible. Solicita un enlace vigente al titular."
            : describeError(e),
        );
    } finally {
      if (!abort.signal.aborted) setBusy(false);
    }
  };
  useEffect(() => {
    const readFragment = () => {
      const fragment = location.hash.slice(1);
      if (!fragment || fragment === "contenido") return;
      history.replaceState(null, "", location.pathname);
      void resolve(fragment);
    };
    readFragment();
    window.addEventListener("hashchange", readFragment);
    return () => {
      window.removeEventListener("hashchange", readFragment);
      controller.current?.abort();
      lastToken.current = "";
    };
  }, []);
  useEffect(() => {
    if (!report) return;
    const timer = window.setTimeout(
      () => {
        setReport(undefined);
        lastToken.current = "";
        setError(
          "El acceso ha vencido. Solicita un enlace vigente al titular.",
        );
      },
      Math.max(0, Date.parse(report.expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [report]);
  return (
    <div className="workspace verify">
      <div className="page-title">
        <div>
          <span className="small-title">
            <Link2 size={14} /> VISTA DEL RECEPTOR
          </span>
          <h1>{report ? "Reporte compartido" : "Verificar un reporte"}</h1>
          <p>
            {report
              ? "Vista agregada de solo lectura."
              : "Abre el enlace temporal que te envió el titular o pega aquí su token de acceso."}
          </p>
        </div>
      </div>
      {busy && (
        <p role="status" className="notice">
          Comprobando el acceso y la integridad…
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {report ? (
        <>
          <div className="verify-meta">
            <ModeTag mode={report.aggregate.mode} />
            <span className="integrity">
              <ShieldCheck size={17} />
              Integridad comprobada
            </span>
          </div>
          <p className="quiet">
            Acceso válido hasta {date(report.expiresAt, true)} UTC.
          </p>
          <AggregateView aggregate={report.aggregate} />
          <Digest digest={report.digest} />
          <p className="quiet">
            El servidor recalculó la huella del contenido y comprobó que
            coincide con la guardada. Esta comprobación no certifica el origen
            de los fondos.
          </p>
          <button
            disabled={busy}
            onClick={() => void resolve(lastToken.current)}
          >
            Volver a verificar
          </button>
          <Limitations />
        </>
      ) : (
        <form
          className="panel verify-form"
          onSubmit={(e) => {
            e.preventDefault();
            void resolve(input);
          }}
        >
          <label htmlFor="token">Enlace o token de acceso</label>
          <input
            id="token"
            autoComplete="off"
            type="password"
            maxLength={1024}
            required
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button disabled={busy || !input.trim()} className="primary">
            <ShieldCheck size={17} />
            Verificar reporte
          </button>
        </form>
      )}
    </div>
  );
}
