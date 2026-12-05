(() => {
  'use strict';

  const { products, catalogues } = window.NUREA_DATA;
  const config = window.NUREA_CONFIG;
  const searchTerms = window.NUREA_SEARCH_TERMS;
  const groups = {
    all: 'Tout', femme: 'Femme', homme: 'Homme', mixte: 'Mixte', enfant: 'Enfant',
    soins: 'Soins parfumés', accessoires: 'Accessoires', maison: 'Ambiance',
    beaute: 'Beauté', huiles: 'Huiles', entretien: 'Entretien', nutrition: 'Nutrition'
  };
  const $ = (selector) => document.querySelector(selector);
  const cart = $('#cart');
  const detail = $('#detail');
  const grid = $('#products');
  const results = $('#results');
  const filters = $('#filters');
  const search = $('#search');
  const sort = $('#sort');
  const more = $('#more');
  const currency = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
  const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
  const storageKey = 'nurea-cart-v1';
  const pageSize = 16;
  const maxQuantity = 99;
  const codePattern = /^[A-Z0-9][A-Z0-9-]{1,23}$/;
  const perfumeGroups = { femme: 'W', homme: 'M', mixte: 'U' };
  const productsById = new Map(products.map((product) => [product.id, product]));
  const variantsBySku = new Map();
  const clean = (value) => String(value).normalize('NFKD').replace(/\p{M}|ـ/gu, '')
    .toLowerCase().replace(/œ/g, 'oe').replace(/[أإآٱ]/g, 'ا')
    .replace(/[٠-٩۰-۹]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(digit) % 10))
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const signature = (value) => value.split(' ').sort().join(' ');
  const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  const money = (cents) => currency.format(cents / 100);
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const safeUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  };

  for (const product of products) {
    const genderCode = perfumeGroups[product.group];
    const isNumberedPerfume = /^\d{3}$/.test(product.code) && genderCode;
    product.displayCode = isNumberedPerfume ? `${product.code}${genderCode}` : product.code;
    const [reference, house, ...extraTerms] = searchTerms[product.code] || [];
    product.inspiration = isNumberedPerfume && reference ? { reference, house } : null;
    const variantCodes = product.variants.map(({ sku }) => sku);
    const oldCodes = product.aliases.flatMap((code) => [code, genderCode ? code + genderCode : code]);
    const oldReference = product.aliases.find((code) => Number(code) < 100 || code === '118');
    product.legacyCode = isNumberedPerfume && oldReference ? oldReference + genderCode : '';
    product.exactTerms = new Set([
      product.code, product.displayCode, product.name, ...variantCodes, ...oldCodes,
      reference, reference && house && `${reference} ${house}`, ...extraTerms
    ].filter(Boolean).map((value) => signature(clean(value))));
    product.searchText = clean([
      product.name, product.code, product.displayCode, product.brand, groups[product.group], product.collection,
      ...product.families, ...oldCodes, ...variantCodes, reference, house, ...extraTerms
    ].join(' '));
    const prices = product.variants.map(({ price }) => price).filter(Number.isInteger);
    product.lowest = prices.length ? Math.min(...prices) : null;
    product.variants.forEach((variant) => variantsBySku.set(variant.sku, { product, variant }));
  }

  function loadCart() {
    const saved = new Map();
    try {
      const entries = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(entries)) return saved;
      for (const entry of entries) {
        if (!Array.isArray(entry)) continue;
        const [sku, qty] = entry;
        if (typeof sku === 'string' && codePattern.test(sku) && Number.isInteger(qty) && qty > 0) {
          saved.set(sku, Math.min(qty, maxQuantity));
        }
      }
    } catch { /* The cart still works when browser storage is disabled. */ }
    return saved;
  }

  let basket = loadCart();
  let group = 'all';
  let limit = pageSize;
  let toastTimer;
  let activeProduct;
  const isWhatsAppConfigured = /^\d{8,15}$/.test(config.whatsapp);
  const whatsappUrl = (message) => `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`;
  const shopUrl = safeUrl(config.choganShop);

  function inspirationText(product) {
    if (!product.inspiration) return '';
    const { reference, house } = product.inspiration;
    return `<p class="inspiration">Inspiré de <strong>${escape(reference)}</strong>${house ? ` · ${escape(house)}` : ''}</p>`;
  }

  function media(product, className) {
    const image = product.image ? `<img src="assets/${escape(product.image)}" alt="${product.illustrative ? 'Visuel de la gamme' : escape(product.name)}" width="240" height="280" loading="lazy" decoding="async">` : `<span class="image-fallback">${icon('star')}</span>`;
    const tile = `tile-${product.collection === 'Luxury' ? 'luxury' : product.group}`;
    return className === 'card-art'
      ? `<button type="button" class="${className} ${tile}" data-product="${escape(product.id)}" aria-label="Voir ${escape(product.name)}">${image}</button>`
      : `<div class="${className} ${tile}">${image}</div>`;
  }

  function card(product) {
    const price = product.lowest === null ? 'Prix à confirmer'
      : `${product.variants.length > 1 ? 'Dès ' : ''}${money(product.lowest)}`;
    const range = [product.brand, product.displayCode].join(' · ');
    const description = product.families.length ? product.families.join(' · ') : product.collection || groups[product.group];
    return `<article class="card">
      ${media(product, 'card-art')}
      <div class="card-copy">
        <p class="card-kicker">${escape(range)}</p>
        <h3 class="card-title">${escape(product.name)}</h3>
        ${inspirationText(product)}
        <p class="card-reference">${escape(description)}</p>
        <div class="card-bottom"><strong>${price}</strong><button class="icon-button" type="button" data-product="${escape(product.id)}" aria-label="Choisir ${escape(product.name)}">${icon('plus')}</button></div>
      </div>
    </article>`;
  }

  function selectProducts() {
    const query = clean(search.value);
    const terms = query ? query.split(' ') : [];
    const querySignature = signature(query);
    const matched = products.filter((p) => (group === 'all' || p.group === group) && terms.every((term) => p.searchText.includes(term)));
    const choices = {
      name: (a, b) => collator.compare(a.name, b.name),
      reference: (a, b) => collator.compare(a.code, b.code),
      price: (a, b) => (a.lowest ?? Infinity) - (b.lowest ?? Infinity) || collator.compare(a.code, b.code),
      featured: (a, b) => Number(b.exactTerms.has(querySignature)) - Number(a.exactTerms.has(querySignature))
        || a.rank - b.rank || collator.compare(a.code, b.code)
    };
    return matched.sort(choices[sort.value] || choices.featured);
  }

  function renderProducts(appendFrom = 0) {
    const matching = selectProducts();
    results.textContent = `${matching.length} ${matching.length === 1 ? 'produit' : 'produits'}`;
    const items = matching.slice(appendFrom, limit).map(card).join('');
    if (appendFrom) grid.insertAdjacentHTML('beforeend', items);
    else grid.innerHTML = items || `<div class="grid-empty"><strong>Aucun produit trouvé.</strong><p>Essayez un autre nom ou indiquez la référence du catalogue.</p><button class="button button-line" data-action="reset-search" type="button">Réinitialiser la recherche</button></div>`;
    more.hidden = limit >= matching.length;
  }

  function updateFilters() {
    filters.querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.group === group));
    });
    limit = pageSize;
    renderProducts();
  }

  function cartRows() {
    return [...basket].map(([sku, qty]) => {
      const found = variantsBySku.get(sku);
      return { sku, qty, name: found?.product.name || 'Article sur référence',
        size: found?.variant.size || '', kind: found?.variant.kind || '', price: found?.variant.price ?? null };
    });
  }

  function recap(items) {
    const lines = items.map(({ name, sku, size, kind, qty, price }) => {
      const meta = [sku, kind, size].filter(Boolean).join(' · ');
      return `• ${qty} × ${name} (${meta})${price === null ? ' — prix à confirmer' : ' — ' + money(price * qty)}`;
    });
    const total = items.reduce((sum, item) => sum + (item.price ?? 0) * item.qty, 0);
    const text = items.some((item) => item.price !== null) ? `\n\nSous-total des prix indiqués : ${money(total)}` : '';
    return `Bonjour Nuréa, voici ma sélection :\n\n${lines.join('\n')}${text}\n\nPouvez-vous me confirmer la disponibilité, le prix final et la livraison ? Merci !`;
  }

  function cartRow({ name, sku, size, kind, qty, price }) {
    return `<article class="cart-row" data-row="${escape(sku)}">
      <div><h3>${escape(name)}</h3><p class="cart-row-meta">${escape([sku, kind, size].filter(Boolean).join(' · '))}</p></div>
      <strong class="cart-row-price">${price === null ? 'À confirmer' : money(price * qty)}</strong>
      <div class="cart-row-actions" aria-label="Quantité ${escape(name)}">
        <button type="button" class="icon-button" data-delta="-1" data-sku="${escape(sku)}" aria-label="Diminuer la quantité">${icon('minus')}</button>
        <span>${qty}</span>
        <button type="button" class="icon-button" data-delta="1" data-sku="${escape(sku)}" ${qty >= maxQuantity ? 'disabled' : ''} aria-label="Augmenter la quantité">${icon('plus')}</button>
        <button type="button" class="text-button" data-delta="0" data-sku="${escape(sku)}">Retirer</button>
      </div>
    </article>`;
  }

  function renderCart() {
    const items = cartRows();
    const total = items.reduce((sum, row) => sum + (row.price ?? 0) * row.qty, 0);
    const unknown = items.some(({ price }) => price === null);
    $('#cart-count').textContent = items.reduce((sum, row) => sum + row.qty, 0);
    $('#cart-body').innerHTML = items.length ? items.map(cartRow).join('')
      : `<div class="cart-empty">${icon('bag')}<p>Votre panier est vide.</p><button type="button" class="button button-line" data-action="close-cart">Retour à la boutique</button></div>`;
    $('#checkout').hidden = !items.length;
    $('#cart-total').textContent = items.some(({ price }) => price !== null) ? money(total) : 'À confirmer';
    const note = [unknown ? 'Sous-total hors articles à confirmer.' : '', 'Frais de livraison à confirmer.',
      items.some(({ kind }) => kind === 'Recharge') ? 'Un étui Olfazeta est nécessaire pour les recharges 15 ml.' : '',
      shopUrl ? 'La boutique Chogan permet de rajouter les références de votre sélection.' : ''].filter(Boolean).join(' ');
    $('#cart-note').textContent = note;
    $('#cart-status').textContent = '';
    const wa = $('#whatsapp');
    wa.hidden = !isWhatsAppConfigured;
    if (isWhatsAppConfigured) wa.href = whatsappUrl(recap(items));
    $('#chogan').hidden = !shopUrl;
    if (shopUrl) $('#chogan').href = shopUrl;
  }

  function changeQuantity(sku, qty) {
    if (!codePattern.test(sku)) return;
    if (qty > 0) basket.set(sku, Math.min(qty, maxQuantity));
    else basket.delete(sku);
    try { localStorage.setItem(storageKey, JSON.stringify([...basket])); }
    catch { /* Storage is optional for the current visit. */ }
    renderCart();
  }

  function toast(message) {
    const live = $('#toast');
    clearTimeout(toastTimer);
    live.textContent = message;
    live.hidden = false;
    toastTimer = setTimeout(() => { live.hidden = true; }, 2500);
  }

  function updateDetailVariant() {
    const variant = activeProduct.variants[Number($('#detail-format').value)];
    const isRecharge = variant.kind === 'Recharge';
    const photo = detail.querySelector('.detail-art img');
    if (photo) {
      photo.src = `assets/${isRecharge ? 'recharge.webp' : activeProduct.image}`;
      photo.alt = isRecharge ? 'Visuel d’une recharge Olfazeta' : activeProduct.illustrative ? 'Visuel de la gamme' : activeProduct.name;
    }
    $('#detail-price').textContent = `${variant.sku} · ${variant.price === null ? 'Prix à confirmer' : money(variant.price)}`;
    $('#detail-note').textContent = [isRecharge ? 'Ce format s’utilise avec un étui de poche Olfazeta.' : '', activeProduct.illustrative ? 'Visuel indicatif de la gamme.' : ''].filter(Boolean).join(' ');
    const direct = safeUrl(config.choganProducts?.[variant.sku]);
    $('#detail-chogan').hidden = !direct;
    if (direct) $('#detail-chogan').href = direct;
  }

  function openProduct(id) {
    const product = productsById.get(id);
    if (!product) return;
    activeProduct = product;
    const options = product.variants.map((v, index) => {
      const label = [v.kind, v.size, v.price === null ? 'Prix à confirmer' : money(v.price)].filter(Boolean).join(' · ');
      return `<option value="${index}">${escape(label)}</option>`;
    }).join('');
    const meta = [product.brand, product.collection, product.displayCode].filter(Boolean).join(' · ');
    detail.innerHTML = `<div class="detail-inner">
      ${media(product, 'detail-art')}
      <form class="detail-copy" id="detail-form">
        <button class="icon-button" type="button" data-action="close-detail" aria-label="Fermer la fiche" autofocus>${icon('close')}</button>
        <p class="eyebrow">${escape(meta)}</p>
        <h2 id="detail-title">${escape(product.name)}</h2>
        ${inspirationText(product)}
        ${product.legacyCode ? `<p class="microcopy">Ancienne référence ${escape(product.legacyCode)}</p>` : ''}
        ${product.families.length ? `<p>${escape(product.families.join(' · '))}</p>` : ''}
        <label for="detail-format">Choisir le format</label>
        <select id="detail-format">${options}</select>
        <p id="detail-price" class="microcopy"></p>
        <button type="submit" class="button button-dark">${icon('bag')} Ajouter au panier</button>
        <a id="detail-chogan" class="text-button" target="_blank" rel="noopener noreferrer" hidden>Voir chez Chogan</a>
        <p id="detail-note" class="microcopy"></p>
      </form>
    </div>`;
    $('#detail-format').addEventListener('change', updateDetailVariant);
    $('#detail-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const { sku } = product.variants[Number($('#detail-format').value)];
      changeQuantity(sku, (basket.get(sku) || 0) + 1);
      detail.close();
      toast('Article ajouté au panier.');
    });
    updateDetailVariant();
    detail.showModal();
  }

  function openCart() {
    if (!cart.open) cart.showModal();
  }

  async function copyCart() {
    const message = recap(cartRows());
    try {
      await navigator.clipboard.writeText(message);
      $('#cart-status').textContent = 'Récapitulatif copié.';
    } catch {
      $('#cart-status').textContent = 'La copie est indisponible sur ce navigateur. Vous pouvez envoyer le panier sur WhatsApp.';
    }
  }

  const actions = {
    'open-cart': openCart,
    'close-cart': () => cart.close(),
    'close-detail': () => detail.close(),
    'copy-cart': copyCart,
    'reset-search': () => { search.value = ''; group = 'all'; updateFilters(); search.focus(); }
  };
  document.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action) actions[action]?.();
    const productButton = event.target.closest('[data-product]');
    if (productButton) openProduct(productButton.dataset.product);
    const quantity = event.target.closest('[data-delta]');
    if (quantity) {
      const { sku, delta } = quantity.dataset;
      changeQuantity(sku, Number(delta) === 0 ? 0 : (basket.get(sku) || 0) + Number(delta));
      const next = cart.querySelector(`[data-sku="${sku}"][data-delta="${delta}"]:not(:disabled)`)
        || cart.querySelector('[data-delta="-1"], [data-action="close-cart"]');
      next?.focus();
    }
  });
  for (const dialog of [cart, detail]) {
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  }
  $('#open-cart').addEventListener('click', openCart);
  search.addEventListener('input', () => { limit = pageSize; renderProducts(); });
  sort.addEventListener('change', () => { limit = pageSize; renderProducts(); });
  more.addEventListener('click', () => {
    const before = limit;
    limit += pageSize;
    renderProducts(before);
    grid.children[before]?.querySelector('button')?.focus({ preventScroll: true });
  });
  filters.innerHTML = Object.entries(groups).map(([key, name]) => `<button class="chip" type="button" data-group="${key}" aria-pressed="${key === group}">${name}</button>`).join('');
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-group]');
    if (!button) return;
    group = button.dataset.group;
    updateFilters();
  });
  $('#catalogue-list').innerHTML = catalogues.map(({ name, url, image, description }) => `
    <a class="catalogue" href="${escape(safeUrl(url))}" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir le catalogue ${escape(name)} dans un nouvel onglet">
      <img src="assets/${escape(image)}" alt="" width="360" height="240" loading="lazy" decoding="async">
      <div class="catalogue-info"><strong>${escape(name)}</strong><small>${escape(description)}</small></div>
    </a>`).join('');
  $('#manual-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#manual-ref');
    const sku = input.value.trim().toUpperCase();
    const error = $('#manual-error');
    error.hidden = codePattern.test(sku);
    if (!error.hidden) {
      error.textContent = 'Utilisez les lettres, chiffres et tirets de la référence.';
      input.focus();
      return;
    }
    changeQuantity(sku, (basket.get(sku) || 0) + 1);
    input.value = '';
    openCart();
  });
  if (isWhatsAppConfigured) {
    $('#contact').href = whatsappUrl('Bonjour Nuréa, j’aimerais un renseignement sur votre boutique.');
    $('#contact').target = '_blank';
    $('#contact').rel = 'noopener noreferrer';
  }
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) { basket = loadCart(); renderCart(); }
  });
  search.value = (new URLSearchParams(location.search).get('q') || '').slice(0, 120);
  renderProducts();
  renderCart();
})();
