// Lista ao vivo das musas da cidade nas páginas estáticas de SEO (sem framework, ~3 KB).
// Usa a vitrine em cache (/api/vitrine): o banco é lido 1 vez por minuto, não 1 vez por visitante.
// Mostra também quem está em TURNÊ na cidade hoje e quem está "Disponível agora".
(function () {
  var box = document.getElementById('perfis-cidade');
  if (!box) return;
  var slug = box.getAttribute('data-city');
  var order = { elite_seo: 1, vip: 2, turbo: 3, free: 4 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function touringHere(p, d) {
    return (p.tour || []).some(function (s) { return s && s.citySlug === slug && s.from <= d && d <= s.to; });
  }
  function render(list) {
    var now = Date.now();
    var d = today();
    list = list.filter(function (p) {
      return p && p.name && p.status === 'active' && (!p.expiresAt || p.expiresAt > now) && p.online !== false && (p.citySlug === slug || touringHere(p, d));
    }).sort(function (a, b) {
      var av = a.availableUntil && a.availableUntil > now ? 0 : 1;
      var bv = b.availableUntil && b.availableUntil > now ? 0 : 1;
      return (order[a.planId] || 5) - (order[b.planId] || 5) || av - bv;
    });
    if (!list.length) { box.innerHTML = '<p class="empty">Novas musas chegando nesta cidade. <a href="/?anunciar=1">Seja a primeira a anunciar aqui — 45 dias grátis e mudança de cidade grátis</a>.</p>'; return; }
    box.innerHTML = list.map(function (p) {
      var badge = p.planId === 'elite_seo' ? '<span class="b gold">Elite</span>' : p.planId === 'vip' ? '<span class="b pink">VIP</span>' : p.planId === 'turbo' ? '<span class="b orange">Turbo</span>' : '';
      if (p.availableUntil && p.availableUntil > now) badge += ' <span class="b" style="background:#10b981;color:#000">Disponível agora</span>';
      if (p.citySlug !== slug) badge += ' <span class="b" style="background:#7c3aed">Em turnê</span>';
      return '<a class="card" href="/perfil/' + esc(p.slug ? p.slug + '-' : '') + esc(p.id) + '"><img loading="lazy" src="' + esc(p.image || (p.images || [])[0] || '/og-image.jpg') + '" alt="' + esc(p.name) + ', acompanhante"><span class="i">' + badge + '<strong>' + esc(p.name) + (p.age ? ', ' + esc(p.age) : '') + '</strong><small>' + esc(p.neighborhood || '') + '</small></span></a>';
    }).join('');
  }
  fetch('/api/vitrine')
    .then(function (r) { if (!r.ok) throw new Error('vitrine'); return r.json(); })
    .then(function (data) { render(data.profiles || []); })
    .catch(function () { box.innerHTML = '<p class="empty"><a href="/?cidade=' + esc(slug) + '#vitrine">Ver todas as musas disponíveis</a></p>'; });
})();
