// Alertas urgentes no celular (notificação mesmo com o app fechado).
// Pede permissão só quando a pessoa toca em "Ativar"; quem disser "Agora não" não é perguntado de novo.
(() => {
  const chave = document.documentElement.dataset.vapid;
  const suportado = Boolean(chave && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const u8 = (b64) => { const p = '='.repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  const salvar = (sub, teste) => fetch('/api/alertas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub: sub.toJSON(), teste: Boolean(teste) }) })
    .then((r) => { if (!r.ok) throw new Error('servidor'); ls.set('alertas-sync', String(Date.now())); });

  async function estado() {
    if (!suportado) return 'sem-suporte';
    if (Notification.permission === 'denied') return 'bloqueado';
    const reg = await navigator.serviceWorker.ready;
    return (await reg.pushManager.getSubscription()) ? 'ligado' : 'desligado';
  }
  async function ativar(teste) {
    if (!suportado) return 'sem-suporte';
    const p = await Notification.requestPermission();
    if (p !== 'granted') { ls.set('alertas-resp', 'nao'); return p === 'denied' ? 'bloqueado' : 'desligado'; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(chave) }));
    await salvar(sub, teste);
    ls.set('alertas-resp', 'sim');
    return 'ligado';
  }
  async function desligar() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { await fetch('/api/alertas', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {}); await sub.unsubscribe(); }
    ls.set('alertas-resp', 'nao');
    return 'desligado';
  }
  window.dnAlertas = { suportado, estado, ativar, desligar };
  if (!suportado) return;

  // reconfere a inscrição uma vez por semana (o navegador às vezes troca o endereço de entrega)
  if (Notification.permission === 'granted' && Date.now() - Number(ls.get('alertas-sync') || 0) > 7 * 864e5) {
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => s && salvar(s)).catch(() => {});
  }

  // 1ª abertura do app instalado: pergunta uma vez, com botão (o iPhone exige um toque)
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (!app || Notification.permission !== 'default' || ls.get('alertas-resp') || location.pathname.startsWith('/app')) return;
  const box = document.createElement('div');
  box.className = 'alerta-pedido'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Receber alertas urgentes');
  box.innerHTML = '<p><b>Receber alertas urgentes?</b><br>Só as notícias mais urgentes, mesmo com o app fechado.</p><div><button type="button" class="sim">Ativar</button><button type="button" class="nao">Agora não</button></div>';
  box.querySelector('.nao').addEventListener('click', () => { ls.set('alertas-resp', 'nao'); box.remove(); });
  box.querySelector('.sim').addEventListener('click', () => { box.remove(); ativar().catch(() => {}); });
  setTimeout(() => document.body.appendChild(box), 2500);
})();
