import { crearCita, type CitaResult } from "../lib/api";
import { initCalendar, type CalendarApi } from "./calendar";

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MESES_CORTOS = [
  "Ene", "Feb", "Mar", "Abr", "May", "Jun",
  "Jul", "Ago", "Sep", "Oct", "Nov", "Dic",
];

// "2026-07-10" -> "Vie 10 Jul"
function formatFecha(fechaISO: string): string {
  const [y, m, d] = fechaISO.split("-").map((n) => parseInt(n, 10));
  if (!y || !m || !d) return fechaISO;
  const date = new Date(y, m - 1, d);
  return `${DIAS_CORTOS[date.getDay()]} ${d} ${MESES_CORTOS[m - 1]}`;
}

// ¿El error del backend indica que el horario ya estaba agendado?
function esConflicto(res: CitaResult): boolean {
  if (res.status === 409) return true;
  const txt = `${res.error ?? ""} ${JSON.stringify(res.data ?? "")}`.toLowerCase();
  return /ocupad|tomad|no dispon|reservad|agendad|conflict|ya (existe|fue|est)|duplicad/.test(
    txt,
  );
}

interface ModalRefs {
  root: HTMLElement;
  title: HTMLElement;
  text: HTMLElement;
  detail: HTMLElement;
  detailDay: HTMLElement;
  detailTime: HTMLElement;
  action: HTMLButtonElement;
}

function getModal(): ModalRefs | null {
  const root = document.getElementById("reserva-modal");
  const title = document.getElementById("rmodal-title");
  const text = document.getElementById("rmodal-text");
  const detail = document.getElementById("rmodal-detail");
  const detailDay = document.getElementById("rmodal-detail-day");
  const detailTime = document.getElementById("rmodal-detail-time");
  const action = document.getElementById("rmodal-action") as HTMLButtonElement | null;
  if (!root || !title || !text || !detail || !detailDay || !detailTime || !action) return null;
  return { root, title, text, detail, detailDay, detailTime, action };
}

export function initBooking() {
  const form = document.getElementById("reserva-form") as HTMLFormElement | null;
  const msg = document.getElementById("reserva-msg");
  const submit = document.getElementById("reserva-submit") as HTMLButtonElement | null;
  if (!form || !msg || !submit) return;

  // Calendario + horarios
  let calendar: CalendarApi | null = null;
  const calEl = document.getElementById("cal");
  const slotsEl = document.getElementById("slots");
  const fechaInput = document.getElementById("fecha") as HTMLInputElement | null;
  const horaInput = document.getElementById("hora") as HTMLInputElement | null;
  if (calEl && slotsEl && fechaInput && horaInput) {
    calendar = initCalendar({ calEl, slotsEl, fechaInput, horaInput });
  }

  const modal = getModal();

  const setMsg = (text: string, kind: "ok" | "error" | "info") => {
    msg.textContent = text;
    msg.style.color =
      kind === "ok" ? "#22e39a" : kind === "error" ? "#ff4d67" : "rgba(255,255,255,0.6)";
  };

  // ---- Control del modal ----
  let lastFocused: HTMLElement | null = null;

  const closeModal = () => {
    if (!modal) return;
    modal.root.classList.remove("is-open");
    modal.root.setAttribute("aria-hidden", "true");
    lastFocused?.focus?.();
  };

  const openModal = (opts: {
    kind: "ok" | "error";
    title: string;
    text: string;
    actionLabel: string;
    detail?: { day: string; time: string } | null;
  }) => {
    if (!modal) return;
    modal.root.dataset.kind = opts.kind;
    modal.title.textContent = opts.title;
    modal.text.textContent = opts.text;
    modal.action.textContent = opts.actionLabel;
    if (opts.detail) {
      modal.detailDay.textContent = opts.detail.day;
      modal.detailTime.textContent = opts.detail.time;
      modal.detail.hidden = false;
    } else {
      modal.detail.hidden = true;
    }
    lastFocused = document.activeElement as HTMLElement | null;
    modal.root.classList.add("is-open");
    modal.root.setAttribute("aria-hidden", "false");
    modal.action.focus();
  };

  if (modal) {
    modal.root.querySelectorAll("[data-modal-close]").forEach((el) =>
      el.addEventListener("click", closeModal),
    );
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.root.classList.contains("is-open")) closeModal();
    });
  }

  const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const nombre = String(data.get("nombre") || "").trim();
    const correo = String(data.get("correo") || "").trim();
    const numero = String(data.get("numero") || "").trim();
    const fecha = String(data.get("fecha") || "").trim();
    const hora = String(data.get("hora") || "").trim();

    if (!nombre || !correo || !numero) {
      setMsg("Completá todos los campos, capo.", "error");
      return;
    }
    if (!emailOk(correo)) {
      setMsg("Ese correo no parece válido.", "error");
      return;
    }
    if (!fecha) {
      setMsg("Elegí un día en el calendario.", "error");
      return;
    }
    if (!hora) {
      setMsg("Elegí un horario disponible.", "error");
      return;
    }

    submit.disabled = true;
    const original = submit.textContent;
    submit.textContent = "Enviando...";
    setMsg("Reservando tu lugar...", "info");

    const res = await crearCita({ nombre, correo, numero, fecha, hora });

    if (res.ok) {
      setMsg("", "info");
      openModal({
        kind: "ok",
        title: "¡Turno solicitado!",
        text: "Ya guardamos tu lugar. Te contactamos para confirmar. Nos vemos pronto ✂",
        actionLabel: "Listo",
        detail: { day: formatFecha(fecha), time: `${hora} hs` },
      });
      form.reset();
      calendar?.refresh();
    } else if (esConflicto(res)) {
      // Alguien se adelantó: refrescamos los horarios para marcar el ocupado.
      setMsg("", "info");
      calendar?.refresh();
      openModal({
        kind: "error",
        title: "Ese horario ya voló",
        text: "Alguien se adelantó y reservó ese turno. Cerrá esto y elegí otro horario disponible 👇",
        actionLabel: "Elegir otro horario",
        detail: { day: formatFecha(fecha), time: `${hora} hs` },
      });
    } else {
      setMsg("", "info");
      openModal({
        kind: "error",
        title: "No se pudo reservar",
        text: res.error ?? "Algo salió mal de nuestro lado. Probá de nuevo en un rato.",
        actionLabel: "Reintentar",
        detail: null,
      });
    }

    submit.disabled = false;
    submit.textContent = original;
  });
}
