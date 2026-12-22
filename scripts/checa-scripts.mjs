// Confere a sintaxe dos scripts embutidos nas páginas geradas (dist/).
// Um erro de sintaxe derruba o script inteiro no navegador (ex.: aba Agora em 22/12).
import fs from 'node:fs';
import path from 'node:path';
let ruins = 0, paginas = 0;
const anda = (d) => {
  for (const f of fs.readdirSync(d)) {
    const q = path.join(d, f);
    if (fs.statSync(q).isDirectory()) anda(q);
    else if (q.endsWith('.html')) {
      paginas++;
      const h = fs.readFileSync(q, 'utf8');
      const re = /<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g;
      let m;
      while ((m = re.exec(h))) {
        if (/json|module/.test(m[1])) continue;
        try { new Function(m[2]); } catch (e) { ruins++; if (ruins <= 10) console.error(`${q}: ${e.message}`); }
      }
    }
  }
};
anda('dist');
console.log(`${paginas} páginas, ${ruins} scripts com erro`);
if (ruins) process.exit(1);
