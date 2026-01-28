import { useEffect, useMemo, useState } from "react";
import { Routes, Route, useParams } from "react-router-dom";
import "./App.css";

type MarchamoRow = {
  id: number;
  vehiculo_id: number;
  anio_validez: number;
  monto: number | null;
  estado: string | null;
  created_at: string;
};

type RevisionRow = {
  id: number;
  vehiculo_id: number;
  anio_validez: number;
  resultado: string | null;
  observaciones: string | null;
  created_at: string;
};

type ConsultaResponse = {
  placa: string;
  marca: string;
  modelo: string;
  anio: number;
  color: string | null;
  tipo: string | null;
  numero_chasis: string;
  caracteristicas: any;
  ultimo_marchamo: MarchamoRow | null;
  ultima_revision: RevisionRow | null;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3002";

// =========================
// Theme (light / dark)
// =========================
function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("theme") as "light" | "dark") || "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  return {
    theme,
    toggle: () => setTheme((t) => (t === "light" ? "dark" : "light"))
  };
}

// =========================
// UI helpers
// =========================
function normalize(s?: string | null) {
  return (s || "").trim().toLowerCase();
}

function statusToneFromValue(value: string | null | undefined) {
  const v = normalize(value);
  if (["pagado", "aprobado", "vigente"].includes(v)) return "good";
  if (["pendiente", "rechazado", "vencido"].includes(v)) return "bad";
  if (!v) return "neutral";
  return "neutral";
}

function StatusBadge({ label }: { label: string }) {
  const tone = statusToneFromValue(label);
  const icon = tone === "good" ? "✅" : tone === "bad" ? "❌" : "⏳";
  return (
    <span className={`badge ${tone}`}>
      <span aria-hidden>{icon}</span>
      <span>{label || "Sin registro"}</span>
    </span>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="row">
      <div className="k">{k}</div>
      <div className="v">{v}</div>
    </div>
  );
}

function formatMoneyCRC(value: number) {
  return new Intl.NumberFormat("es-CR", {
    style: "currency",
    currency: "CRC",
    maximumFractionDigits: 2
  }).format(value);
}

function ResultView({ data }: { data: ConsultaResponse }) {
  return (
    <div className="grid">
      <div className="card">
        <div className="cardHeader">
          <h2 className="cardTitle">Vehículo</h2>
        </div>

        <Row k="Placa" v={data.placa} />
        <Row k="Marca / Modelo" v={`${data.marca} ${data.modelo}`} />
        <Row k="Año" v={data.anio} />
        <Row k="Tipo" v={data.tipo ?? "-"} />
        <Row k="Color" v={data.color ?? "-"} />
        <Row k="Chasis" v={<span className="mono">{data.numero_chasis}</span>} />

        <div style={{ marginTop: 10 }}>
          <details>
            <summary style={{ cursor: "pointer", fontWeight: 800, color: "var(--text)" }}>
              Ver características
            </summary>
            <pre
              style={{
                marginTop: 10,
                background: "var(--bg)",
                padding: 12,
                borderRadius: 12,
                border: "1px solid var(--border)",
                overflow: "auto"
              }}
            >
              {JSON.stringify(data.caracteristicas, null, 2)}
            </pre>
          </details>
        </div>
      </div>

      <div style={{ display: "grid", gap: 14 }}>
        <div className="card">
          <div className="cardHeader">
            <h2 className="cardTitle">Marchamo</h2>
            <StatusBadge label={data.ultimo_marchamo?.estado ?? "Sin registro"} />
          </div>

          {data.ultimo_marchamo ? (
            <>
              <Row k="Año validez" v={data.ultimo_marchamo.anio_validez} />
              <Row
                k="Monto"
                v={data.ultimo_marchamo.monto != null ? formatMoneyCRC(data.ultimo_marchamo.monto) : "-"}
              />
            </>
          ) : (
            <p style={{ margin: 0, color: "var(--muted)" }}>No hay registros de marchamo.</p>
          )}
        </div>

        <div className="card">
          <div className="cardHeader">
            <h2 className="cardTitle">Revisión vehicular</h2>
            <StatusBadge label={data.ultima_revision?.resultado ?? "Sin registro"} />
          </div>

          {data.ultima_revision ? (
            <>
              <Row k="Año validez" v={data.ultima_revision.anio_validez} />
              <Row k="Resultado" v={data.ultima_revision.resultado ?? "-"} />
              <div style={{ marginTop: 10, color: "var(--muted)", fontSize: 13 }}>
                <b style={{ color: "var(--text)" }}>Observaciones:</b> {data.ultima_revision.observaciones ?? "-"}
              </div>
            </>
          ) : (
            <p style={{ margin: 0, color: "var(--muted)" }}>No hay registros de revisión.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// =========================
// Header con toggle tema
// =========================
function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  const { theme, toggle } = useTheme();

  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <div className="header">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      <button
        onClick={toggle}
        title="Cambiar tema"
        style={{
          height: 42,
          width: 42,
          borderRadius: 12,
          border: "1px solid var(--border)",
          background: "var(--panel)",
          color: "var(--text)",
          cursor: "pointer",
          fontSize: 18
        }}
      >
        {theme === "light" ? "🌙" : "☀️"}
      </button>
    </div>
  );
}

// =========================
// Página Home: consulta libre
// =========================
function HomePage() {
  const [placa, setPlaca] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ConsultaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const placaNorm = useMemo(() => placa.trim().toUpperCase(), [placa]);

  async function consultar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setData(null);

    if (!placaNorm) return setError("Ingresá una placa para consultar.");

    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/consulta/${encodeURIComponent(placaNorm)}`);
      const body = await r.json().catch(() => null);
      if (!r.ok) return setError(body?.message || "No se pudo consultar.");
      setData(body);
    } catch (err: any) {
      setError(String(err?.message ?? err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="container">
        <PageHeader
          title="Consulta Marchamo y RTV"
          subtitle="Ingresá la placa para ver información del vehículo, marchamo y revisión."
        />

        <div className="panel">
          <form onSubmit={consultar} className="formRow">
            <input
              className="input"
              value={placa}
              onChange={(e) => setPlaca(e.target.value)}
              placeholder="Placa (ej: ABC123)"
            />
            <button className="btn" disabled={loading}>
              {loading ? "Consultando..." : "Consultar"}
            </button>
          </form>

          {error && <div className="error">{error}</div>}
        </div>

        {data && (
          <div style={{ marginTop: 16 }}>
            <ResultView data={data} />
          </div>
        )}

        <div className="footer">
          API: <span className="mono">{API_URL}</span>
        </div>
      </div>
    </div>
  );
}

// =========================
// Página QR: input bloqueado,
// NO auto-consulta. Solo al
// presionar "Consultar".
// =========================
function QrPage() {
  const { token } = useParams();

  const [placa, setPlaca] = useState<string>("");
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [loadingLookup, setLoadingLookup] = useState(false);

  const [data, setData] = useState<ConsultaResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cargar solo placa del token (sin traer resultados)
  useEffect(() => {
    let alive = true;

    async function loadInfo() {
      setLoadingInfo(true);
      setError(null);
      setData(null);
      setPlaca("");

      try {
        const r = await fetch(`${API_URL}/qr/info/${encodeURIComponent(token || "")}`);
        const body = await r.json().catch(() => null);

        if (!r.ok) {
          if (alive) setError(body?.message || "QR inválido o expirado");
          return;
        }

        if (alive) setPlaca(body?.placa || "");
      } catch (err: any) {
        if (alive) setError(String(err?.message ?? err));
      } finally {
        if (alive) setLoadingInfo(false);
      }
    }

    loadInfo();
    return () => {
      alive = false;
    };
  }, [token]);

  async function consultar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setData(null);

    if (!token) return setError("Token inválido");
    if (!placa) return setError("No se pudo cargar la placa del QR");

    setLoadingLookup(true);
    try {
      const r = await fetch(`${API_URL}/qr/lookup/${encodeURIComponent(token)}`);
      const body = await r.json().catch(() => null);

      if (!r.ok) {
        setError(body?.message || "No se pudo consultar con el QR");
        return;
      }

      setData(body);
    } catch (err: any) {
      setError(String(err?.message ?? err));
    } finally {
      setLoadingLookup(false);
    }
  }

  return (
    <div className="page">
      <div className="container">
        <PageHeader
          title="Consulta por QR"
          subtitle="El buscador está bloqueado a la placa del QR (no editable)."
        />

        <div className="panel">
          <form onSubmit={consultar} className="formRow">
            <input
              className="input"
              value={loadingInfo ? "Cargando placa..." : placa}
              disabled
              readOnly
            />
            <button className="btn" disabled={loadingInfo || loadingLookup || !!error}>
              {loadingLookup ? "Consultando..." : "Consultar"}
            </button>
          </form>

          {error && <div className="error">{error}</div>}

          {!error && !loadingInfo && placa && (
            <div style={{ marginTop: 10, color: "var(--muted)", fontSize: 13 }}>
              <b style={{ color: "var(--text)" }}>Placa:</b> {placa} (bloqueada por QR)
            </div>
          )}
        </div>

        {data && (
          <div style={{ marginTop: 16 }}>
            <ResultView data={data} />
          </div>
        )}

        <div className="footer">
          API: <span className="mono">{API_URL}</span>
        </div>
      </div>
    </div>
  );
}

// =========================
// Router
// =========================
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/qr/:token" element={<QrPage />} />
    </Routes>
  );
}
