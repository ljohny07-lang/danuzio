// Roda no GitHub antes do build: acha (ou cria) o KV dos alertas, gera as chaves VAPID uma vez só
// e liga o KV ao site pelo wrangler.toml. Se algo falhar (ex.: token sem permissão de KV), o site sai normal, sem alertas.
import fs from 'node:fs';
import * as webpush from 'web-push';
import { temCredenciais, acharOuCriarKV, ler, gravar } from './alertas-cf.mjs';

try {
  if (!temCredenciais()) throw new Error('sem token do Cloudflare');
  const ns = await acharOuCriarKV();
  let vapid = await ler(ns, 'config:vapid');
  if (!vapid) {
    vapid = JSON.stringify(webpush.generateVAPIDKeys());
    await gravar(ns, 'config:vapid', vapid);
    console.log('Chaves VAPID criadas.');
  }
  const { publicKey } = JSON.parse(vapid);
  fs.writeFileSync('wrangler.toml', [
    '# Gerado no deploy (scripts/alertas-preparar.mjs): liga o KV dos alertas ao site.',
    'name = "danuzio"',
    'pages_build_output_dir = "dist"',
    'compatibility_date = "2025-01-01"',
    '',
    '[[kv_namespaces]]',
    'binding = "ALERTAS"',
    `id = "${ns}"`,
    '',
  ].join('\n'));
  if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, `PUBLIC_VAPID_KEY=${publicKey}\nALERTAS_KV=${ns}\n`);
  console.log('Alertas prontos. KV:', ns);
} catch (e) {
  console.log('::warning::Alertas no celular desligados neste deploy:', e.message);
}
