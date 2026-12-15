import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUpRight, LogOut, ScanLine, ShieldCheck } from "lucide-react";
import {
  api,
  ApiError,
  acknowledged,
  authenticateWallet,
  describeError,
  sessionSchema,
  type Session,
} from "./client";
import { Dashboard, Reports } from "./dashboard";
import { Brand, Landing, ModeTag } from "./presentation";
import { ReportPage } from "./report";
import { VerifyPage } from "./verify";
import "./style.css";

function App() {
  const [path, setPath] = useState(location.pathname);
  const [session, setSession] = useState<Session | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState("");
  const [error, setError] = useState("");
  const main = useRef<HTMLElement>(null);
  const sessionChannel = useRef<BroadcastChannel | null>(null);
  const navigate = useCallback((to: string) => {
    history.pushState(null, "", to);
    setPath(location.pathname);
    setError("");
    setStep("");
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("credora-session");
    sessionChannel.current = channel;
    channel.onmessage = () => {
      if (location.pathname === "/verify") return;
      // Another tab replaced the shared cookie. Discard the previous owner's view.
      window.location.replace("/");
    };
    return () => {
      channel.close();
      sessionChannel.current = null;
    };
  }, []);
  useEffect(() => {
    const onPop = () => {
      setPath(location.pathname);
      setError("");
      setStep("");
      main.current?.focus({ preventScroll: true });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    if (location.pathname === "/verify") {
      setRestoring(false);
      return;
    }
    void api("/session", sessionSchema, { signal: controller.signal })
      .then((s) => {
        if (!controller.signal.aborted) setSession(s);
      })
      .catch((e) => {
        if (
          !controller.signal.aborted &&
          !(e instanceof ApiError && e.status === 401)
        )
          setError(describeError(e));
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    document.title =
      (path === "/"
        ? "Pasaporte de actividad"
        : path === "/verify"
          ? "Verificar reporte"
          : path === "/dashboard"
            ? "Panel de actividad"
            : path === "/reports"
              ? "Mis reportes"
              : "Reporte de actividad") + " | Credora Passport";
  }, [path]);
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(
      () => {
        setSession(null);
        setError("La sesión ha caducado. Vuelve a iniciar desde el principio.");
      },
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [session]);
  const enter = async (demo: boolean) => {
    setError("");
    setBusy(true);
    setStep(demo ? "Preparando la sesión de demostración…" : "");
    try {
      const next = demo
        ? await api("/demo/session", sessionSchema, { method: "POST" })
        : await authenticateWallet(setStep);
      sessionChannel.current?.postMessage("changed");
      setSession(next);
      navigate("/dashboard");
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
      setStep("");
    }
  };
  const logout = async () => {
    setBusy(true);
    setError("");
    try {
      await api("/logout", acknowledged, { method: "POST" });
      sessionChannel.current?.postMessage("changed");
      setSession(null);
      navigate("/");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setSession(null);
        navigate("/");
      } else setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };
  const home = path === "/";
  const verify = path === "/verify";
  const reportId = /^\/reports\/([a-zA-Z0-9_-]+)$/.exec(path)?.[1];
  const privatePath =
    path === "/dashboard" || path === "/reports" || !!reportId;
  return (
    <>
      <a href="#contenido" className="skip">
        Ir al contenido
      </a>
      <header>
        <div className="topbar">
          <a
            className="brand-link"
            href="/"
            aria-label="Credora Passport, inicio"
            onClick={(e) => {
              e.preventDefault();
              navigate("/");
            }}
          >
            <Brand />
          </a>
          <nav aria-label="Principal">
            {home ? (
              <a href="#como-funciona" className="guide-link">
                Cómo funciona
              </a>
            ) : (
              !verify &&
              path !== "/dashboard" &&
              session && (
                <a
                  href="/dashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/dashboard");
                  }}
                >
                  Mi panel
                </a>
              )
            )}
            {!verify && (
              <a
                href="/verify"
                className="nav-verify"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("/verify");
                }}
              >
                <ScanLine size={16} />
                <span>Verificar reporte</span>
              </a>
            )}
            {session && !verify && (
              <button
                disabled={busy}
                onClick={() => void logout()}
                aria-label="Salir"
              >
                <LogOut size={16} />
                <span>Salir</span>
              </button>
            )}
          </nav>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} ref={main}>
        {error && (
          <div className="error global-error" role="alert">
            {error}
          </div>
        )}
        {home ? (
          <Landing
            busy={busy || restoring}
            step={step}
            onDemo={() => void enter(true)}
            onWallet={() => void enter(false)}
          />
        ) : verify ? (
          <VerifyPage />
        ) : !privatePath ? (
          <div className="workspace">
            <h1>Página no encontrada</h1>
            <button onClick={() => navigate("/")}>Volver al inicio</button>
          </div>
        ) : restoring ? (
          <p role="status" className="notice">
            Recuperando sesión…
          </p>
        ) : !session ? (
          <div className="workspace">
            <h1>Inicia una sesión</h1>
            <p>
              Conecta una wallet o entra a la demo para ver tu panel privado.
            </p>
            <button onClick={() => navigate("/")}>Volver al inicio</button>
          </div>
        ) : path === "/dashboard" ? (
          <Dashboard navigate={navigate} session={session} />
        ) : reportId ? (
          <ReportPage key={reportId} navigate={navigate} id={reportId} />
        ) : (
          <div className="workspace">
            <ModeTag mode={session.mode} />
            <h1>Archivo de reportes</h1>
            <Reports navigate={navigate} />
          </div>
        )}
      </main>
      <footer>
        <div>
          <Brand />
          <span>
            <ShieldCheck size={14} /> Prototipo de impacto social
          </span>
        </div>
        <a
          href="/verify"
          onClick={(e) => {
            e.preventDefault();
            navigate("/verify");
          }}
        >
          Verificar reporte <ArrowUpRight size={14} />
        </a>
      </footer>
    </>
  );
}
const container = document.getElementById("root");
if (container) createRoot(container).render(<App />);
