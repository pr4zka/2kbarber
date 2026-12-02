import { crearRegistro } from "../lib/api";
import { normalizarCelular, validarRegistro, type RegistroForm } from "../lib/telefono";

const CAMPOS = ["nombre", "apellido", "telefono", "email"] as const;

export function initRegistro(): void {
  const form = document.getElementById("registro-form") as HTMLFormElement | null;
  if (!form) return;
  const submit = document.getElementById("registro-submit") as HTMLButtonElement;
  const msg = document.getElementById("registro-msg") as HTMLElement;
  const pasoForm = document.getElementById("registro-paso-form") as HTMLElement;
  const pasoOk = document.getElementById("registro-paso-ok") as HTMLElement;
  const okTexto = document.getElementById("registro-ok-texto") as HTMLElement;

  const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement;

  const leer = (): RegistroForm => ({
    nombre: campo("nombre").value,
    apellido: campo("apellido").value,
    telefono: campo("telefono").value,
    email: campo("email").value,
    aceptaPromos: campo("aceptaPromos").checked,
  });

  const mostrarErrores = (errores: Partial<Record<string, string>>) => {
    for (const n of CAMPOS) {
      const p = form.querySelector<HTMLElement>(`[data-error-for="${n}"]`);
      const texto = errores[n];
      campo(n).setAttribute("aria-invalid", texto ? "true" : "false");
      if (p) {
        p.textContent = texto ?? "";
        p.classList.toggle("hidden", !texto);
      }
    }
  };

  // Al salir del campo se corrige solo el que se toco; asi no aparecen
  // errores en campos que el cliente todavia no lleno.
  for (const n of CAMPOS) {
    campo(n).addEventListener("blur", () => {
      const e = validarRegistro(leer());
      const p = form.querySelector<HTMLElement>(`[data-error-for="${n}"]`);
      const visible = p && !p.classList.contains("hidden");
      if (visible || (campo(n).value.trim() && e[n])) {
        mostrarErrores({ ...soloVisibles(form), [n]: e[n] });
      }
    });
  }

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    msg.textContent = "";
    const datos = leer();
    const errores = validarRegistro(datos);
    mostrarErrores(errores);
    const primero = CAMPOS.find((n) => errores[n]);
    if (primero) {
      campo(primero).focus();
      return;
    }

    submit.disabled = true;
    submit.textContent = "Enviando...";
    const res = await crearRegistro({
      nombre: datos.nombre.trim(),
      apellido: datos.apellido.trim(),
      telefono: normalizarCelular(datos.telefono) ?? datos.telefono.trim(),
      email: datos.email.trim() || undefined,
      aceptaPromos: datos.aceptaPromos,
      website: campo("website").value,
    });
    submit.disabled = false;
    submit.textContent = "Registrarme";

    if (!res.ok) {
      msg.textContent = res.error ?? "No pudimos registrarte. Probá de nuevo.";
      return;
    }

    okTexto.textContent = datos.aceptaPromos
      ? `Gracias, ${datos.nombre.trim()}. Te vamos a avisar de las promos por WhatsApp${datos.email.trim() ? " y correo" : ""}.`
      : `Gracias, ${datos.nombre.trim()}. Ya quedaste registrado en 2K16 Barber Shop.`;
    pasoForm.classList.add("hidden");
    pasoOk.classList.remove("hidden");
    pasoOk.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function soloVisibles(form: HTMLFormElement): Partial<Record<string, string>> {
  const out: Partial<Record<string, string>> = {};
  form.querySelectorAll<HTMLElement>("[data-error-for]").forEach((p) => {
    if (!p.classList.contains("hidden") && p.textContent) out[p.dataset.errorFor!] = p.textContent;
  });
  return out;
}
