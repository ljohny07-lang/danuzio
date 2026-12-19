// Gera versões leves (640 px) das fotos de public/imagens para as listas e os cards.
// Roda sozinho antes de cada build. Foto nova não precisa de nada além de ser salva em public/imagens.
import { readdirSync, existsSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
const dir = 'public/imagens';
let sharp;
try { sharp = (await import('sharp')).default; } catch { console.log('miniaturas: sharp ausente, pulando'); process.exit(0); }
let n = 0;
for (const f of readdirSync(dir)) {
  const { name, ext } = parse(f);
  if (!/\.(webp|jpe?g|png|avif)$/i.test(ext) || name.endsWith('-mini')) continue;
  const src = join(dir, f), out = join(dir, `${name}-mini.webp`);
  if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) continue;
  try { await sharp(src).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 70 }).toFile(out); n++; }
  catch (e) { console.log('miniaturas: falhou', f, e.message); }
}
console.log(`miniaturas: ${n} geradas`);
