import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarCelular, validarRegistro } from "../src/lib/telefono.ts";

test("normaliza los formatos que escribe la gente", () => {
  const casos: [string, string][] = [
    ["0981 123 456", "+595981123456"],
    ["0981-123-456", "+595981123456"],
    ["981123456", "+595981123456"],
    ["+595 981 123 456", "+595981123456"],
    ["+595 0981 123 456", "+595981123456"],
    ["00595981123456", "+595981123456"],
    ["595981123456", "+595981123456"],
    ["(0971) 555 444", "+595971555444"],
    ["+54 9 11 2345 6789", "+5491123456789"],
  ];
  for (const [raw, esperado] of casos) assert.equal(normalizarCelular(raw), esperado, raw);
});

test("rechaza fijos, cortos, largos y basura", () => {
  for (const raw of ["", "abc", "021 123 456", "0981 123 45", "0981 123 4567", "0941 123 456", "+123", null, undefined]) {
    assert.equal(normalizarCelular(raw), null, String(raw));
  }
});

const ok = { nombre: "Juan", apellido: "Pérez", telefono: "0981 123 456", email: "", aceptaPromos: true };

test("formulario valido sin email", () => {
  assert.deepEqual(validarRegistro(ok), {});
});

test("marca cada campo invalido", () => {
  const e = validarRegistro({ nombre: " ", apellido: "", telefono: "021 123 456", email: "no-mail", aceptaPromos: false });
  assert.deepEqual(Object.keys(e).sort(), ["apellido", "email", "nombre", "telefono"]);
});

test("celular vacio tiene su propio mensaje", () => {
  assert.equal(validarRegistro({ ...ok, telefono: "" }).telefono, "El celular es obligatorio.");
});
