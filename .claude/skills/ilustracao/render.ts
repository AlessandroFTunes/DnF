import os from "node:os";
import path from "node:path";
import { $ } from "bun";
import { begin, defs, end } from "./iso.ts";

const nome = Bun.argv[2];
if (!nome)
  throw new Error("uso: bun render.ts <cena> [--ref <webp antiga>] [--out <dir>] [--para <pasta>]");
const flag = (name: string) => {
  const i = Bun.argv.indexOf(`--${name}`);
  return i > 0 ? Bun.argv[i + 1] : undefined;
};

const lado = 240;
const util = 0.86;
const sizes = [28, 48, 96, 240];
const root = path.resolve(import.meta.dir, "../../..");
const out = flag("out") ?? path.join(os.tmpdir(), "ilustracao");
const ref = flag("ref");
const cena: () => void = (await import(`./cenas/${nome}.ts`)).default;

begin();
cena();
const xs = end().pts.map((p) => p[0]);
const ys = end().pts.map((p) => p[1]);
const w = Math.max(...xs) - Math.min(...xs);
const h = Math.max(...ys) - Math.min(...ys);
const s = (lado * util) / Math.max(w, h);
begin(s, lado / 2 - (Math.min(...xs) + w / 2) * s, lado / 2 - (Math.min(...ys) + h / 2) * s);
cena();
const body = end().body;

// Duas camadas, para o cartão escuro da landing: o papel (a silhueta, em --papel) e a tinta por cima
// (em --tinta). O SVG entra inline, então os ids levam o nome da cena.
const silhueta = body.replace(/#[0-9a-f]{6}/g, "#ffffff");
const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}" aria-hidden="true">`,
  `<defs>${defs()}</defs>`,
  `<mask id="silhueta"><g stroke-linejoin="round" stroke-linecap="round">`,
  silhueta,
  `</g></mask>`,
  `<mask id="tinta"><g stroke-linejoin="round" stroke-linecap="round">`,
  body,
  `</g></mask>`,
  `<rect width="${lado}" height="${lado}" fill="var(--papel, #fff)" mask="url(#silhueta)"/>`,
  `<rect width="${lado}" height="${lado}" fill="var(--tinta, #000)" mask="url(#tinta)"/>`,
  `</svg>`,
]
  .join("\n")
  .replace(/(id="|url\(#)(ponto-|silhueta|tinta)/g, `$1${nome}-$2`);

const proibido = ["<style", "<image", "<script", "<filter", "Gradient", "foreignObject", "class="];
const erros = proibido.filter((p) => svg.includes(p));
const cores = [...new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((m) => m[1]))];
const fora = cores.filter(
  (c) => c.slice(1, 3) !== c.slice(3, 5) || c.slice(3, 5) !== c.slice(5, 7),
);
if (erros.length || fora.length) throw new Error(`lint: ${[...erros, ...fora].join(", ")}`);

const file = path.join(
  root,
  flag("para") ?? "apps/web/DM-Control/src/lib/assets/criaturas",
  `${nome}.svg`,
);
await Bun.write(file, svg + "\n");
await $`mkdir -p ${out}`;
console.log(
  `${path.relative(root, file)}  ${svg.length} bytes  tons: ${cores.length}  escala: ${s.toFixed(2)}`,
);

await Promise.all(
  sizes.map(async (size) => {
    const raw = path.join(out, `${nome}-${size}.png`);
    await $`magick -background none -density ${Math.ceil((size / 240) * 96 * 2)} ${file} -resize ${size}x${size} ${raw}`;
    await $`magick ${raw} -background white -flatten ${path.join(out, `${nome}-claro-${size}.png`)}`;
    const cartao = path.join(out, `${nome}-cartao.svg`);
    await Bun.write(cartao, svg.replace("var(--papel, #fff)", "#efe3c8").replace("var(--tinta, #000)", "#2a1a0c"));
    await $`magick -background ${"#3a2412"} -density ${Math.ceil((size / 240) * 96 * 2)} ${cartao} -resize ${size}x${size} -flatten ${path.join(out, `${nome}-escuro-${size}.png`)}`;
    if (!ref) return;
    const src = path.join(root, "apps/dashboard/src/lib/assets/img", `${ref}.webp`);
    await $`magick ${src} -resize ${size}x${size} -background none -gravity center -extent ${size}x${size} -alpha extract -negate ${path.join(out, `${nome}-ref-${size}.png`)}`;
  }),
);

const grid = [...(ref ? ["ref"] : []), "claro", "escuro"].flatMap((row) =>
  sizes.map((size) => path.join(out, `${nome}-${row}-${size}.png`)),
);
const sheet = path.join(out, `${nome}.png`);
await $`magick montage ${grid} -tile ${sizes.length}x -geometry +10+10 -background ${"#9a9a9a"} ${sheet}`;
console.log(`prévia: ${sheet}`);
