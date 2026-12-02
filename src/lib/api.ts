// Integración con el backend propio (https://api.pr4zka.online/api).
// El endpoint de citas aún no existe en el backend; cuando lo crees,
// ajustá PUBLIC_CITAS_PATH en .env o el payload/headers acá abajo.

const BASE = import.meta.env.PUBLIC_API_BASE ?? "https://api.pr4zka.online/api";
const CITAS_PATH = import.meta.env.PUBLIC_CITAS_PATH ?? "/public/turnos";
const HORARIOS_PATH = import.meta.env.PUBLIC_HORARIOS_PATH ?? "/public/horarios";
const REGISTRO_PATH = import.meta.env.PUBLIC_REGISTRO_PATH ?? "/public/registro";
const BAJA_PATH = import.meta.env.PUBLIC_BAJA_PATH ?? "/public/baja";

export interface CitaPayload {
  nombre: string;
  correo: string;
  numero: string;
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm
}

export interface Slot {
  hora: string;
  disponible: boolean;
}

// Franja de atención: desde las 18:00 hasta las 00:00, cada corte dura 45 min.
// El último turno arranca 23:15 y termina justo a las 00:00.
const OPEN_MIN = 18 * 60; // 18:00
const CLOSE_MIN = 24 * 60; // 00:00 (medianoche)
const CUT_MIN = 45; // duración de cada corte

// Grilla canónica de la agenda: la genera SIEMPRE el front (fuente de verdad
// de los horarios). No dependemos de la lista de slots del backend, así la
// landing muestra 18:00–00:00 cada 45 min aunque el backend no esté al día.
function buildGrid(): string[] {
  const out: string[] = [];
  for (let start = OPEN_MIN; start + CUT_MIN <= CLOSE_MIN; start += CUT_MIN) {
    const h = Math.floor(start / 60);
    const m = start % 60;
    out.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return out;
}

// Horarios de una fecha. La grilla la arma el front; del backend solo tomamos
// qué horas están OCUPADAS (para marcarlas como no disponibles). Si el backend
// no responde, se muestra la grilla completa como disponible.
export async function getHorarios(fechaISO: string): Promise<Slot[]> {
  const grid = buildGrid();
  const url = `${BASE.replace(/\/$/, "")}${HORARIOS_PATH}?fecha=${encodeURIComponent(fechaISO)}`;

  const ocupados = new Set<string>();
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const x of data) {
          const hora = typeof x === "string" ? x : (x?.hora ?? x?.time ?? "");
          const disponible =
            typeof x === "string" ? true : (x?.disponible ?? x?.available ?? true);
          if (hora && !disponible) ocupados.add(hora);
        }
      }
    }
  } catch {
    // sin conexión / endpoint inexistente -> grilla completa disponible
  }

  return grid.map((hora) => ({ hora, disponible: !ocupados.has(hora) }));
}

export interface CitaResult {
  ok: boolean;
  status: number;
  data?: unknown;
  error?: string;
}

export async function crearCita(payload: CitaPayload): Promise<CitaResult> {
  const url = `${BASE.replace(/\/$/, "")}${CITAS_PATH}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Si el endpoint requiere token:
        // Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    let data: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data,
        error:
          (data as any)?.message ??
          `El servidor respondió ${res.status}. (Falta crear el endpoint ${CITAS_PATH}?)`,
      };
    }

    return { ok: true, status: res.status, data };
  } catch (err) {
    // Probable CORS o backend caído / endpoint inexistente.
    return {
      ok: false,
      status: 0,
      error:
        "No se pudo conectar con el servidor. Verificá el endpoint de citas y CORS en el backend.",
    };
  }
}

// POST JSON al backend con el mismo contrato que crearCita: nunca tira,
// devuelve {ok, status, data, error} con un mensaje listo para mostrar.
async function postJson(path: string, body: unknown): Promise<CitaResult> {
  const url = `${BASE.replace(/\/$/, "")}${path}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
    let data: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!res.ok) {
      const error =
        res.status === 429
          ? "Demasiados intentos seguidos. Esperá un minuto y probá de nuevo."
          : ((data as any)?.message ?? `El servidor respondió ${res.status}.`);
      return { ok: false, status: res.status, data, error };
    }
    return { ok: true, status: res.status, data };
  } catch {
    return {
      ok: false,
      status: 0,
      error: "No pudimos conectar con el servidor. Revisá tu conexión y probá de nuevo.",
    };
  }
}

export interface RegistroPayload {
  nombre: string;
  apellido: string;
  telefono: string;
  email?: string;
  aceptaPromos: boolean;
  website?: string; // honeypot: siempre vacio para personas
}

export function crearRegistro(payload: RegistroPayload): Promise<CitaResult> {
  return postJson(REGISTRO_PATH, payload);
}

export function darDeBaja(token: string): Promise<CitaResult> {
  return postJson(BAJA_PATH, { token });
}
