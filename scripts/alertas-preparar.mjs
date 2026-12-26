// Roda no GitHub antes do build: acha (ou cria) os KV do site e liga ao site pelo wrangler.toml.
// 1) Alertas no celular: KV "danuzio-alertas" + chaves VAPID (geradas uma vez só).
// 2) Comentários dos leitores: KV "danuzio-comentarios" + lista de administradores (config/admins-comentarios.json).
// Se algo falhar (ex.: token sem permissão de KV), o site sai normal, só sem a parte que falhou.
import fs from 'node:fs';
import * as webpush from 'web-push';
import { temCredenciais, acharOuCriarKV, ler, gravar } from './alertas-cf.mjs';

const ligacoes = [];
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
  ligacoes.push('[[kv_namespaces]]', 'binding = "ALERTAS"', `id = "${ns}"`, '');
  if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, `PUBLIC_VAPID_KEY=${publicKey}\nALERTAS_KV=${ns}\n`);
  console.log('Alertas prontos. KV:', ns);
} catch (e) {
  console.log('::warning::Alertas no celular desligados neste deploy:', e.message);
}

try {
  if (!temCredenciais()) throw new Error('sem token do Cloudflare');
  const ns = await acharOuCriarKV('danuzio-comentarios');
  // códigos públicos de leitor que viram "Equipe Danuzio" (podem aprovar, ocultar e apagar comentários)
  const admins = JSON.parse(fs.readFileSync('config/admins-comentarios.json', 'utf8')).codigos || [];
  await gravar(ns, 'config:admins', JSON.stringify(admins));
  ligacoes.push('[[kv_namespaces]]', 'binding = "COMENTARIOS"', `id = "${ns}"`, '');
  console.log('Comentários prontos. KV:', ns, 'admins:', admins.length);
} catch (e) {
  console.log('::warning::Comentários desligados neste deploy:', e.message);
}

try {
  if (!temCredenciais()) throw new Error('sem token do Cloudflare');
  // 3) Leituras divididas entre os data centers (aviões militares): só a última lista boa, gravada no máximo ~1 vez a cada 4 min
  const ns = await acharOuCriarKV('danuzio-leituras');
  ligacoes.push('[[kv_namespaces]]', 'binding = "LEITURAS"', `id = "${ns}"`, '');
  console.log('Leituras prontas. KV:', ns);
} catch (e) {
  console.log('::warning::Leitura dividida dos aviões desligada neste deploy:', e.message);
}

// 4) Contas dos leitores (cadastro, login, área do cliente): SÓ no deploy da prévia, até a equipe aprovar (26/12)
if (process.env.GITHUB_REF_NAME === 'previa') {
  try {
    if (!temCredenciais()) throw new Error('sem token do Cloudflare');
    const ns = await acharOuCriarKV('danuzio-contas-previa');
    ligacoes.push('[[kv_namespaces]]', 'binding = "CONTAS"', `id = "${ns}"`, '');
    console.log('Contas (prévia) prontas. KV:', ns);
  } catch (e) {
    console.log('::warning::Contas desligadas neste deploy:', e.message);
  }
}

if (ligacoes.length) {
  fs.writeFileSync('wrangler.toml', [
    '# Gerado no deploy (scripts/alertas-preparar.mjs): liga os KV do site.',
    'name = "danuzio"',
    'pages_build_output_dir = "dist"',
    'compatibility_date = "2025-01-01"',
    '',
    ...ligacoes,
  ].join('\n'));
}
