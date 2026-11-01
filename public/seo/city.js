// Lista ao vivo das musas da cidade nas páginas estáticas de SEO (sem framework, ~2 KB).
(function () {
  var box = document.getElementById('perfis-cidade');
  if (!box) return;
  var slug = box.getAttribute('data-city');
  var project = box.getAttribute('data-project');
  var key = box.getAttribute('data-key');
  var url = 'https://firestore.googleapis.com/v1/projects/' + project + '/databases/(default)/documents:runQuery?key=' + key;
  var body = { structuredQuery: { from: [{ collectionId: 'profiles' }], where: { fieldFilter: { field: { fieldPath: 'citySlug' }, op: 'EQUAL', value: { stringValue: slug } } }, limit: 60 } };
  var order = { elite_seo: 1, vip: 2, turbo: 3, free: 4 };
  function v(f, k) { var x = f[k]; if (!x) return ''; return x.stringValue || x.integerValue || x.timestampValue || (x.booleanValue === undefined ? '' : x.booleanValue); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  fetch(url, { method: 'POST', body: JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .then(function (rows) {
      var now = Date.now();
      var list = (rows || []).filter(function (r) { return r.document; }).map(function (r) {
        var f = r.document.fields || {};
        return { id: r.document.name.split('/').pop(), name: v(f, 'name'), age: v(f, 'age'), image: v(f, 'image'), slug: v(f, 'slug'), plan: v(f, 'planId') || 'free', status: v(f, 'status'), exp: Date.parse(v(f, 'expiresAt')) || 0, online: v(f, 'online'), bairro: v(f, 'neighborhood') };
      }).filter(function (p) { return p.status === 'active' && p.exp > now && p.online !== false && p.name; })
        .sort(function (a, b) { return (order[a.plan] || 5) - (order[b.plan] || 5); });
      if (!list.length) { box.innerHTML = '<p class="empty">Novas musas chegando nesta cidade. <a href="/?anunciar=1">Seja a primeira a anunciar aqui — 45 dias grátis</a>.</p>'; return; }
      box.innerHTML = list.map(function (p) {
        var badge = p.plan === 'elite_seo' ? '<span class="b gold">Elite</span>' : p.plan === 'vip' ? '<span class="b pink">VIP</span>' : p.plan === 'turbo' ? '<span class="b orange">Turbo</span>' : '';
        return '<a class="card" href="/perfil/' + esc(p.slug ? p.slug + '-' : '') + esc(p.id) + '"><img loading="lazy" src="' + esc(p.image) + '" alt="' + esc(p.name) + ', acompanhante"><span class="i">' + badge + '<strong>' + esc(p.name) + (p.age ? ', ' + esc(p.age) : '') + '</strong><small>' + esc(p.bairro || '') + '</small></span></a>';
      }).join('');
    })
    .catch(function () { box.innerHTML = '<p class="empty"><a href="/">Ver todas as musas disponíveis</a></p>'; });
})();
