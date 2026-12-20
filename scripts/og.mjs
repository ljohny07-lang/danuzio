// Gera a foto da prévia do link (WhatsApp, Telegram, Facebook, X): JPG 1200x630 leve para cada foto de public/imagens.
// O WhatsApp não mostra foto em .webp nem em .svg e ignora arquivo pesado, por isso a prévia usa esta cópia em JPG.
// Roda sozinho antes de cada build (equipe, 20/12: "quando eu mando o link da matéria, não aparece a foto").
import { readdirSync, existsSync, statSync, mkdirSync, readFileSync } from 'node:fs';
import { join, parse } from 'node:path';
const dir = 'public/imagens', out = 'public/og';
let sharp;
try { sharp = (await import('sharp')).default; } catch { console.log('og: sharp ausente, pulando'); process.exit(0); }
mkdirSync(out, { recursive: true });
let n = 0;
for (const f of readdirSync(dir)) {
  const { name, ext } = parse(f);
  if (!/\.(webp|jpe?g|png|avif|svg)$/i.test(ext) || name.endsWith('-mini')) continue;
  const src = join(dir, f), dst = join(out, `${name}.jpg`);
  if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) continue;
  try {
    // .svg com uma foto dentro (data:image/...;base64): usa a foto em si, porque o leitor de SVG não abre webp embutido
    let entrada = src;
    if (ext.toLowerCase() === '.svg') {
      const m = readFileSync(src, 'utf8').match(/href="data:image\/[a-z]+;base64,([^"]+)"/);
      if (m) entrada = Buffer.from(m[1], 'base64');
    }
    let q = 80;
    for (;;) {  // abaixa a qualidade até ficar abaixo de 250 KB (o WhatsApp corta acima de ~300 KB)
      const info = await sharp(entrada, { density: 150 }).resize(1200, 630, { fit: 'cover', position: 'attention' })
        .flatten({ background: '#0e1b2b' }).jpeg({ quality: q, mozjpeg: true }).toFile(dst);
      if (info.size <= 250_000 || q <= 50) break;
      q -= 10;
    }
    n++;
  } catch (e) { console.log('og: falhou', f, e.message); }
}
console.log(`og: ${n} geradas`);
