// Falla si una pagina construida tiene emojis o caracteres que iOS/Android
// dibujan como emoji (regla del cliente: iconos siempre en SVG).
// Uso: node scripts/check-no-emoji.mjs [paginas...]  (por defecto, las nuevas)
import { readFileSync, existsSync } from "node:fs";

const paginas = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ["dist/registro/index.html", "dist/baja/index.html"];
const re = /[\p{Extended_Pictographic}←-⇿✀-➿☀-⛿©®™]/u;
let fallas = 0;
for (const p of paginas) {
  if (!existsSync(p)) {
    console.error(`falta ${p} (corré npm run build antes)`);
    fallas++;
    continue;
  }
  const lineas = readFileSync(p, "utf8").split("\n");
  lineas.forEach((l, i) => {
    const m = l.match(re);
    if (m) {
      console.error(`${p}:${i + 1} tiene "${m[0]}" (U+${m[0].codePointAt(0).toString(16).toUpperCase()})`);
      fallas++;
    }
  });
}
if (fallas) process.exit(1);
console.log(`sin emojis: ${paginas.join(", ")}`);
