// Mismas reglas que el backend (insane-barber-api: src/common/utils/telefono.ts).
// Se valida en el navegador para avisar al toque; el backend vuelve a validar.

const CELULAR_PY = /^9[5-9]\d{7}$/;

function soloDigitos(tel: string): string {
  return tel.replace(/\D/g, "");
}

/**
 * Celular en formato E.164 ("+595981123456") o null si no es valido.
 * Acepta "0981 123 456", "981123456", "+595 981 123 456", "00595...".
 * Extranjeros solo con "+" o "00". Los fijos (021...) no tienen WhatsApp.
 */
export function normalizarCelular(raw: string | null | undefined): string | null {
  const texto = (raw ?? "").trim();
  if (!texto) return null;
  const internacional = texto.startsWith("+") || texto.startsWith("00");
  let digitos = soloDigitos(texto);
  if (texto.startsWith("00")) digitos = digitos.slice(2);

  if (internacional) {
    if (digitos.startsWith("595")) {
      const local = digitos.slice(3).replace(/^0/, "");
      return CELULAR_PY.test(local) ? `+595${local}` : null;
    }
    return digitos.length >= 8 && digitos.length <= 15 ? `+${digitos}` : null;
  }

  if (digitos.startsWith("595") && CELULAR_PY.test(digitos.slice(3))) {
    return `+${digitos}`;
  }
  const local = digitos.replace(/^0/, "");
  return CELULAR_PY.test(local) ? `+595${local}` : null;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RegistroForm {
  nombre: string;
  apellido: string;
  telefono: string;
  email: string;
  aceptaPromos: boolean;
}

/** Errores por campo, en el mismo idioma que ve el cliente. Vacio = valido. */
export function validarRegistro(f: RegistroForm): Partial<Record<keyof RegistroForm, string>> {
  const e: Partial<Record<keyof RegistroForm, string>> = {};
  if (f.nombre.trim().length < 2) e.nombre = "Ingresá tu nombre.";
  if (f.apellido.trim().length < 2) e.apellido = "Ingresá tu apellido.";
  if (!f.telefono.trim()) e.telefono = "El celular es obligatorio.";
  else if (!normalizarCelular(f.telefono))
    e.telefono = "Ingresá un celular con WhatsApp, por ejemplo 0981 123 456.";
  if (f.email.trim() && !EMAIL_RE.test(f.email.trim()))
    e.email = "Revisá el correo o dejalo vacío.";
  return e;
}
