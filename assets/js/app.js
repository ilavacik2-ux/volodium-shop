/**
 * VOLODIUM PARFUM — Application Logic & Interactive Experience
 * Pure modern vanilla JS (ES6+), 60fps animations, interactive aroma pyramid,
 * interactive fragrance quiz, 3D certificate studio, and real-time cart.
 */

// Force browser to always restore to top of homepage on page reload
if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}
if (!window.location.hash) {
  window.scrollTo(0, 0);
}
window.addEventListener('beforeunload', () => {
  if (!window.location.hash) window.scrollTo(0, 0);
});

const SEASON_PRESET_META = {
  'Круглый год': { seasonIcon: '🌸', timeOfDay: 'День & Вечер', timeIcon: '✨' },
  'Весна — Лето': { seasonIcon: '☀️', timeOfDay: 'Идеально на день', timeIcon: '☀️' },
  'Осень — Зима': { seasonIcon: '🍂', timeOfDay: 'Вечер / Особый случай', timeIcon: '🌙' },
  'Весна — Осень': { seasonIcon: '🌿', timeOfDay: 'День & Романтический вечер', timeIcon: '✨' },
  'Зима': { seasonIcon: '❄️', timeOfDay: 'Морозный день & Вечер', timeIcon: '❄️' },
  'Лето': { seasonIcon: '🍋', timeOfDay: 'Лёгкий дневной шлейф', timeIcon: '☀️' }
};

let DYNAMIC_PROMO_CODES = [
  { code: 'СТАРТ', discountPercent: 10, active: true, label: 'Скидка 10% на первый заказ', firstOrderOnly: true },
  { code: 'START', discountPercent: 10, active: true, label: 'Скидка 10% (LAT)', firstOrderOnly: true },
  { code: 'МАМА', discountPercent: 0, active: true, label: 'Дополнительный бокс в подарок' },
  { code: 'MAMA', discountPercent: 0, active: true, label: 'Дополнительный бокс в подарок' },
  { code: 'VOLODIUM', discountPercent: 15, active: true, label: 'Клубная скидка 15%' },
  { code: 'VOVA', discountPercent: 15, active: true, label: 'Персональная скидка 15%' }
];

function hasUserOrderedBefore() {
  try {
    return localStorage.getItem('vp_order_completed') === 'true' ||
           Number(localStorage.getItem('vp_orders_count') || 0) > 0;
  } catch (e) {
    return false;
  }
}

function markOrderCompleted() {
  try {
    localStorage.setItem('vp_order_completed', 'true');
    const prev = Number(localStorage.getItem('vp_orders_count') || 0);
    localStorage.setItem('vp_orders_count', String(prev + 1));
  } catch (e) {}
}

function isFirstOrderPromo(promo) {
  if (!promo) return false;
  if (promo.firstOrderOnly === true) return true;
  const code = String(promo.code || '').trim().toUpperCase();
  const label = String(promo.label || '').toLowerCase();
  return code === 'СТАРТ' || code === 'START' || label.includes('первый заказ');
}

let ACTIVE_CONTACTS = {
  telegramHandle: 'volodiumparfum',
  channelHandle: 'vatsiik',
  whatsappPhone: '79094442617',
  whatsappDisplay: '+7 (909) 444-26-17',
  vkUrl: 'https://vk.ru/volodya_v_v',
  vkDisplay: 'vk.ru/volodya_v_v',
  address: 'Самовывоз Ⓜ️ Автозаводская',
  hours: 'Ежедневно 10:00 — 22:00 МСК',
  legalName: 'ИП Вацик Владимир Владимирович',
  inn: '230408543715',
  ogrnip: '324774600123456',
  email: 'order@volodium-parfum.ru'
};

let ACTIVE_SITE_CONTENT = null;

function resolveSafeMediaUrl(raw, fallback = 'assets/images/noroot.png') {
  const s = String(raw || '').trim();
  if (!s) return fallback;
  if (/^(javascript|vbscript|data:text\/html):/i.test(s)) return fallback;
  if (s.includes('assets/uploads/perfumes/') && !s.includes('?')) {
    return s + '?v=20261128_v1';
  }
  return s;
}

function syncSecretBoxesDom() {
  if (typeof SECRET_BOXES_DATA === 'undefined' || !Array.isArray(SECRET_BOXES_DATA)) return;
  const tabs = document.querySelectorAll('.secret-tab-btn');
  SECRET_BOXES_DATA.forEach((sb, idx) => {
    const card = document.querySelector(`.secret-card[data-secret-id="${sb.id}"]`) || document.querySelectorAll('.secret-card')[idx];
    if (!card) return;
    card.dataset.secretId = sb.id;
    card.classList.toggle('hit', Boolean(sb.isHit));

    const hitBadge = card.querySelector('.secret-badge-hit');
    if (hitBadge) {
      if (sb.badge && String(sb.badge).trim()) {
        hitBadge.textContent = sb.badge;
        hitBadge.style.display = '';
      } else {
        hitBadge.style.display = 'none';
      }
    }

    const img = card.querySelector('.secret-card-img-wrap img');
    if (img && sb.image) {
      img.src = resolveSafeMediaUrl(sb.image, img.getAttribute('src') || 'assets/img/aromaboxes/secret_box_explorer.jpg');
      img.alt = sb.name || sb.level || 'Secret Box';
      if (sb.objectPosition) img.style.objectPosition = sb.objectPosition;
    }

    const levelEl = card.querySelector('.secret-card-level');
    if (levelEl) levelEl.textContent = sb.level || sb.name || '';
    if (tabs[idx]) {
      const span = tabs[idx].querySelector('span');
      const tabTitle = sb.level || sb.name || '';
      if (span) span.textContent = sb.isHit ? `★ ${tabTitle}` : tabTitle;
    }

    const subEl = card.querySelector('.secret-card-sub');
    if (subEl && sb.subtitle != null) subEl.textContent = sb.subtitle;

    const descEl = card.querySelector('.secret-card-desc');
    if (descEl && sb.description != null) descEl.textContent = sb.description;

    const featList = card.querySelector('.secret-features-list');
    if (featList && Array.isArray(sb.features) && sb.features.length > 0) {
      featList.innerHTML = sb.features.map(f => `
        <li class="secret-feature-item">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          <span>${escapeHtml(String(f))}</span>
        </li>
      `).join('');
    }

    const curPriceEl = card.querySelector('.secret-current-price');
    if (curPriceEl && sb.price != null) curPriceEl.textContent = formatPrice(sb.price);

    const oldPriceEl = card.querySelector('.secret-old-price');
    if (oldPriceEl) {
      if (sb.oldPrice && Number(sb.oldPrice) > Number(sb.price || 0)) {
        oldPriceEl.textContent = formatPrice(sb.oldPrice);
        oldPriceEl.style.display = '';
      } else {
        oldPriceEl.style.display = 'none';
      }
    }
  });
}

function applySiteContent(sc) {
  if (!sc || typeof sc !== 'object') return;
  ACTIVE_SITE_CONTENT = sc;

  try {
    // 1. Brand, Logo, Favicon & Monroe Intro
    if (sc.brand) {
      const b = sc.brand;
      const bTitle = b.title || 'VOLODIUM';
      const bSub = b.subtitle || 'Parfum';
      document.querySelectorAll('.brand-title, .v-drawer-brand-name, .footer-brand-title').forEach(el => {
        el.textContent = bTitle;
      });
      document.querySelectorAll('.brand-sub, .v-drawer-brand-sub').forEach(el => {
        el.textContent = bSub;
      });
      const crestChar = bTitle.trim().charAt(0).toUpperCase() || 'V';
      document.querySelectorAll('.v-drawer-crest, .footer-emblem').forEach(el => {
        el.textContent = crestChar;
      });
      if (b.logo) {
        const logoSrc = resolveSafeMediaUrl(b.logo, 'assets/images/volodium_favicon.png');
        document.querySelectorAll('.brand-logo-img').forEach(img => {
          img.src = logoSrc;
          img.alt = bTitle;
        });
      }
      const favHref = b.favicon || b.logo;
      if (favHref) {
        const safeFav = resolveSafeMediaUrl(favHref, 'assets/images/volodium_favicon.png');
        document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach(link => {
          link.href = safeFav;
        });
      }
      const grandTitle = document.getElementById('monroeGrandTitle') || document.querySelector('#monroeIntro .mbb-title');
      if (grandTitle && b.introTitle && b.introTitle.trim()) {
        const cleanIntroTitle = b.introTitle.trim();
        grandTitle.setAttribute('aria-label', cleanIntroTitle);
        if (grandTitle.id === 'monroeGrandTitle') {
          const letters = Array.from(cleanIntroTitle);
          grandTitle.innerHTML = letters.map((ch, i) =>
            `<span class="monroe-title-letter" style="--l-idx: ${i}">${escapeHtml(ch)}</span>`
          ).join('');
        } else {
          grandTitle.textContent = cleanIntroTitle;
        }
      }
      const grandSub = document.querySelector('#monroeGrandSub .mgs-word') || document.querySelector('#monroeIntro .mbb-sub');
      if (grandSub && b.introSubtitle != null) {
        grandSub.textContent = b.introSubtitle;
      }
      if (b.introEnabled === false) {
        if (typeof window.dismissMonroeIntro === 'function') {
          window.dismissMonroeIntro();
        } else {
          const introEl = document.getElementById('monroeIntro');
          if (introEl) introEl.classList.add('hidden');
          document.documentElement.classList.remove('intro-active');
          document.body.classList.remove('intro-active');
          document.documentElement.style.overflow = '';
          document.body.style.overflow = '';
        }
      }
    }

    // 2. Top Promo Bar
    if (sc.promoBar) {
      const pb = sc.promoBar;
      const bar = document.getElementById('promoTopBar');
      if (bar) {
        bar.style.display = pb.enabled === false ? 'none' : '';
        const textEl = bar.querySelector('.promo-bar-text');
        const hiCode = (pb.highlightCode || '').trim();
        const codeToCopy = hiCode || 'СТАРТ';
        const btnEl = document.getElementById('btnCopyTopPromo');
        if (textEl) {
          if (btnEl) {
            textEl.innerHTML = `${escapeHtml(pb.prefix || '')} ${hiCode ? `<strong class="promo-highlight">${escapeHtml(hiCode)}</strong>` : ''} ${escapeHtml(pb.suffix || '')}`.trim();
          } else {
            const safePrefix = escapeHtml(pb.prefix || '');
            const safeSuffix = escapeHtml(pb.suffix || '');
            const safeCode = escapeHtml(codeToCopy);
            textEl.innerHTML = `${safePrefix} <strong class="promo-highlight promo-highlight-copy" role="button" tabindex="0" title="Нажмите, чтобы скопировать промокод">${hiCode ? safeCode : safeCode}</strong> ${safeSuffix}`.trim();
            const pill = textEl.querySelector('.promo-highlight-copy');
            if (pill) {
              pill.style.cursor = 'pointer';
              pill.onclick = () => window.copyPromoCode(codeToCopy);
              pill.onkeydown = (ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  window.copyPromoCode(codeToCopy);
                }
              };
            }
          }
        }
        if (btnEl) {
          btnEl.textContent = pb.buttonText || 'Применить в корзине';
          btnEl.onclick = () => window.copyPromoCode(codeToCopy);
        }
      }
    }

    // 3. Hero Texts, Box, Actions & Categories
    if (sc.hero) {
      const h = sc.hero;
      const eyebrowEl = document.querySelector('#hero .hero-brand-eyebrow span:last-child');
      if (eyebrowEl && h.eyebrow) eyebrowEl.textContent = h.eyebrow;

      const sanitizeHeroInline = (htmlStr) => {
        const tmp = document.createElement('div');
        tmp.innerHTML = String(htmlStr || '');
        const walk = (node) => {
          Array.from(node.childNodes).forEach((ch) => {
            if (ch.nodeType === 1) {
              const tag = ch.tagName.toLowerCase();
              if (!['span', 'strong', 'br', 'em', 'b'].includes(tag)) {
                ch.replaceWith(document.createTextNode(ch.textContent || ''));
              } else {
                Array.from(ch.attributes).forEach((attr) => {
                  if (attr.name !== 'class') ch.removeAttribute(attr.name);
                });
                walk(ch);
              }
            }
          });
        };
        walk(tmp);
        return tmp.innerHTML;
      };

      const titleEl = document.querySelector('#hero .hero-brand-title');
      if (titleEl && h.title) {
        const raw = h.title.trim();
        if (raw.includes('<span') || raw.includes('<strong>')) {
          titleEl.innerHTML = sanitizeHeroInline(raw);
        } else {
          const lines = raw.split(/\r?\n/).filter(Boolean);
          if (lines.length >= 2) {
            titleEl.innerHTML = `<span class="hero-title-thin">${escapeHtml(lines[0])}</span><br><span class="hero-title-bold">${escapeHtml(lines.slice(1).join(' '))}</span>`;
          } else {
            titleEl.innerHTML = `<span class="hero-title-bold">${escapeHtml(raw)}</span>`;
          }
        }
      } else if (titleEl && (h.titleLine || h.titleAccent)) {
        titleEl.innerHTML = `<span class="hero-title-thin">${escapeHtml(h.titleLine || '')}</span><br><span class="hero-title-bold">${escapeHtml(h.titleAccent || '')}</span>`;
      }

      const heroDesc = document.querySelector('#hero .hero-brand-sub, #hero .hero-description');
      if (heroDesc && h.description != null) {
        const rawDesc = h.description.trim();
        if (rawDesc.includes('<br>') || rawDesc.includes('<span>') || rawDesc.includes('<strong>')) {
          heroDesc.innerHTML = sanitizeHeroInline(rawDesc);
        } else if (rawDesc.includes('\n')) {
          heroDesc.innerHTML = rawDesc.split(/\r?\n/).map(l => escapeHtml(l.trim())).filter(Boolean).join('<br>');
        } else {
          heroDesc.textContent = rawDesc;
        }
      }

      const ctaCat = document.querySelector('#hero .btn-hero-burgundy span:first-child, #hero .hero-actions a[href*="catalog"] span');
      if (ctaCat && h.ctaCatalogText) ctaCat.textContent = h.ctaCatalogText;
      const ctaQuiz = document.querySelector('#hero .btn-hero-outline span:first-child, #hero .hero-actions a[href*="quiz"] span');
      if (ctaQuiz && h.ctaQuizText) ctaQuiz.textContent = h.ctaQuizText;

      const boxImg = document.querySelector('#hero .hero-stones-image, #hero .hero-box-image');
      if (Array.isArray(h.slides) && h.slides.length > 0) {
        const frame = document.querySelector('#hero .hero-visual-frame');
        const dotsWrap = document.querySelector('#hero .hero-banner-dots');
        const activeSlides = h.slides.filter((s) => s && s.enabled !== false && s.image);
        if (frame && dotsWrap && activeSlides.length > 0) {
          frame.innerHTML = '';
          dotsWrap.innerHTML = '';
          activeSlides.forEach((item, idx) => {
            const img = document.createElement('img');
            img.src = resolveSafeMediaUrl(item.image, 'assets/images/hero_newyear_5plus1.jpg');
            img.alt = item.alt || `Баннер Volodium Parfum ${idx + 1}`;
            img.className = 'hero-visual-img hero-slide';
            img.dataset.slideId = item.id || `slide-${idx + 1}`;
            if (idx === 0) img.setAttribute('fetchpriority', 'high');
            frame.appendChild(img);

            const dot = document.createElement('button');
            dot.type = 'button';
            dot.dataset.slideId = item.id || `slide-${idx + 1}`;
            dot.setAttribute('aria-label', item.alt || `Слайд ${idx + 1}`);
            dot.setAttribute('aria-pressed', idx === 0 ? 'true' : 'false');
            dotsWrap.appendChild(dot);
          });
          if (typeof initHeroBanners === 'function') initHeroBanners();
        }
      } else {
        const carouselSlides = [
          { id: 'promo', image: h.promoImage, enabled: h.promoEnabled },
          { id: 'gift', image: h.giftImage, enabled: h.giftEnabled },
          { id: 'box', image: h.boxImage || h.portraitImage, enabled: h.boxEnabled },
        ];
        for (const item of carouselSlides) {
          const slide = document.querySelector(`#hero .hero-slide[data-slide-id="${item.id}"]`);
          const dot = document.querySelector(`#hero .hero-banner-dots [data-slide-id="${item.id}"]`);
          if (slide && item.image) slide.src = resolveSafeMediaUrl(item.image, slide.src);
          if (slide) slide.hidden = item.enabled === false;
          if (dot) dot.hidden = item.enabled === false;
        }
      }
      if (boxImg && (h.boxImage || h.portraitImage)) {
        boxImg.src = resolveSafeMediaUrl(h.boxImage || h.portraitImage, 'assets/images/volodium_box_stones.jpg');
      }
    }

    // 4. Consultation Cards
    if (sc.consultation) {
      const c = sc.consultation;
      const cards = document.querySelectorAll('#consultation .consult-method-card');
      if (cards[0]) {
        const img = cards[0].querySelector('.method-card-media img');
        const h3 = cards[0].querySelector('.method-card-heading');
        const sub = cards[0].querySelector('.method-card-subheading');
        const pr = cards[0].querySelector('.method-price-amount');
        const note = cards[0].querySelector('.method-price-note');
        if (img && c.onlineImage) img.src = resolveSafeMediaUrl(c.onlineImage, img.getAttribute('src'));
        if (h3 && c.onlineTitle != null) h3.textContent = c.onlineTitle;
        if (sub && c.onlineSub != null) sub.textContent = c.onlineSub;
        if (pr && c.onlinePrice != null) pr.textContent = c.onlinePrice;
        if (note) {
          if (c.onlineNote) {
            note.textContent = c.onlineNote;
            note.style.display = '';
          } else {
            note.textContent = '';
            note.style.display = 'none';
          }
        }
      }
      if (cards[1]) {
        const img = cards[1].querySelector('.method-card-media img');
        const h3 = cards[1].querySelector('.method-card-heading');
        const sub = cards[1].querySelector('.method-card-subheading');
        const pr = cards[1].querySelector('.method-price-amount');
        const note = cards[1].querySelector('.method-price-note');
        if (img && c.offlineImage) img.src = resolveSafeMediaUrl(c.offlineImage, img.getAttribute('src'));
        if (h3 && c.offlineTitle != null) h3.textContent = c.offlineTitle;
        if (sub && c.offlineSub != null) sub.textContent = c.offlineSub;
        if (pr && c.offlinePrice != null) pr.textContent = c.offlinePrice;
        if (note && c.offlineNote != null) note.textContent = c.offlineNote;
      }
    }

    // 5. Reviews & Unboxings (Live Text, Photos & Vertical Crop)
    if (Array.isArray(sc.reviews)) {
      const grid = document.querySelector('.reviews-editorial-grid');
      let reviewCards = document.querySelectorAll('.reviews-editorial-grid .review-editorial-card');
      if (grid && sc.reviews.length > reviewCards.length) {
        for (let i = reviewCards.length; i < sc.reviews.length; i++) {
          const r = sc.reviews[i];
          if (!r) continue;
          const art = document.createElement('article');
          const hasPhoto = Boolean(r.image);
          art.className = 'review-editorial-card' + (!hasPhoto ? ' rec-card--no-photo' : '');
          art.setAttribute('data-has-photo', hasPhoto ? 'true' : 'false');
          art.innerHTML = `
            <div class="rec-top">
              <div class="rec-stars" aria-label="Оценка 5 из 5">★★★★★</div>
              <span class="rec-tag">${escapeHtml(r.tag || '')}</span>
            </div>
            <div class="rec-client">
              <span class="rec-name">${escapeHtml(r.name || '')}</span>
              <span class="rec-city">${escapeHtml(r.city || 'Telegram отзыв')}</span>
            </div>
            <p class="rec-text">${escapeHtml(r.text || '')}</p>
            ${hasPhoto ? `
            <div class="rec-photo-thumb">
              <img src="${escapeHtml(resolveSafeMediaUrl(r.image, ''))}" alt="${escapeHtml(r.name || '')}" loading="lazy" decoding="async" style="object-position: ${escapeHtml(r.objectPosition || 'center 25%')};">
            </div>` : '<div class="rec-quote-badge" aria-hidden="true">“</div>'}
          `;
          grid.appendChild(art);
        }
        reviewCards = document.querySelectorAll('.reviews-editorial-grid .review-editorial-card');
      }

      sc.reviews.forEach((r, idx) => {
        const card = reviewCards[idx];
        if (!card || !r) return;
        const tag = card.querySelector('.rec-tag');
        if (tag && r.tag) tag.textContent = r.tag;
        const name = card.querySelector('.rec-name');
        if (name && r.name) name.textContent = r.name;
        const city = card.querySelector('.rec-city');
        if (city && r.city) city.textContent = r.city;
        const text = card.querySelector('.rec-text');
        if (text && r.text) text.textContent = r.text;
        const hasPhoto = Boolean(r.image);
        card.setAttribute('data-has-photo', hasPhoto ? 'true' : 'false');
        const thumb = card.querySelector('.rec-photo-thumb');
        if (thumb) {
          if (!r.image) {
            thumb.remove();
            card.classList.add('rec-card--no-photo');
            if (!card.querySelector('.rec-quote-badge')) {
              const q = document.createElement('div');
              q.className = 'rec-quote-badge';
              q.setAttribute('aria-hidden', 'true');
              q.textContent = '“';
              card.appendChild(q);
            }
          } else {
            card.classList.remove('rec-card--no-photo');
            const q = card.querySelector('.rec-quote-badge');
            if (q) q.remove();
            const img = thumb.querySelector('img');
            if (img) {
              img.src = resolveSafeMediaUrl(r.image, img.getAttribute('src') || '');
              if (r.objectPosition) img.style.objectPosition = r.objectPosition;
            }
          }
        } else if (r.image) {
          card.classList.remove('rec-card--no-photo');
          const q = card.querySelector('.rec-quote-badge');
          if (q) q.remove();
          const newThumb = document.createElement('div');
          newThumb.className = 'rec-photo-thumb';
          newThumb.innerHTML = `<img src="${escapeHtml(resolveSafeMediaUrl(r.image, ''))}" alt="${escapeHtml(r.name || '')}" loading="lazy" decoding="async" style="object-position: ${escapeHtml(r.objectPosition || 'center 25%')};">`;
          card.appendChild(newThumb);
        } else {
          card.classList.add('rec-card--no-photo');
          if (!card.querySelector('.rec-quote-badge')) {
            const q = document.createElement('div');
            q.className = 'rec-quote-badge';
            q.setAttribute('aria-hidden', 'true');
            q.textContent = '“';
            card.appendChild(q);
          }
        }
      });

      if (typeof initReviewsFilter === 'function') {
        initReviewsFilter();
      }
    }

    // 5. Commerce Thresholds & Promo Codes
    if (sc.commerce) {
      const cm = sc.commerce;
      if (cm.minOrderThreshold != null && !Number.isNaN(Number(cm.minOrderThreshold))) {
        MIN_ORDER_THRESHOLD = 0;
      }
      if (cm.freeDeliveryThreshold != null && !Number.isNaN(Number(cm.freeDeliveryThreshold))) {
        FREE_DELIVERY_THRESHOLD = Math.max(0, Number(cm.freeDeliveryThreshold));
      }
      if (Array.isArray(cm.promoCodes)) {
        DYNAMIC_PROMO_CODES = cm.promoCodes;
      }

      document.querySelectorAll('#dfPanelDelivery .dcr-badge-free').forEach(el => {
        el.textContent = `Бесплатно от ${formatPrice(FREE_DELIVERY_THRESHOLD)}`;
      });
      const dgbStrong = document.querySelectorAll('#delivery .delivery-guarantee-bar .dgb-text strong');
      if (dgbStrong.length >= 2) {
        dgbStrong[dgbStrong.length - 1].textContent = formatPrice(MIN_ORDER_THRESHOLD);
      }
      const cartDelivNote = document.querySelector('.cart-delivery-calc-note');
      if (cartDelivNote) {
        cartDelivNote.textContent = `По тарифам СДЭК (от ${formatPrice(FREE_DELIVERY_THRESHOLD)} бесплатно)`;
      }
      const sdekOpt = document.querySelector('#orderDelivery option[value^="СДЭК по России"]');
      if (sdekOpt) {
        sdekOpt.textContent = `СДЭК по России (Бесплатно от ${formatPrice(FREE_DELIVERY_THRESHOLD)} / 300 ₽)`;
      }
      const faqItems = document.querySelectorAll('#dfPanelFaq .faq-item .faq-answer');
      if (faqItems[1]) {
        faqItems[1].textContent = `Минимальная сумма заказа составляет ${formatPrice(MIN_ORDER_THRESHOLD)}. Это позволяет обеспечить бесплатную премиальную крафтовую упаковку и оперативную отправку день-в-день.`;
      }

      if (appliedPromo && typeof findActivePromo === 'function') {
        const refreshedPromo = findActivePromo(appliedPromo.code);
        if (refreshedPromo) {
          const rPct = (refreshedPromo.discountPercent != null && refreshedPromo.discountPercent !== '') ? Number(refreshedPromo.discountPercent) : 0;
          appliedPromo.discountPercent = Math.min(90, Math.max(0, Number.isNaN(rPct) ? 0 : rPct));
          appliedPromo.label = String(refreshedPromo.label || '').trim();
          appliedPromo.firstOrderOnly = isFirstOrderPromo(refreshedPromo);
        }
      }

      const userAlreadyOrdered = hasUserOrderedBefore();
      const firstActivePromo = DYNAMIC_PROMO_CODES.find(p => p && p.active !== false && (!userAlreadyOrdered || !isFirstOrderPromo(p))) ||
                               DYNAMIC_PROMO_CODES.find(p => p && p.active !== false);
      const promoInp = document.getElementById('promoCodeInput');
      const promoTip = document.querySelector('.promo-tip');
      if (firstActivePromo) {
        if (promoInp) promoInp.placeholder = `Промокод (${firstActivePromo.code})`;
        if (promoTip) {
          promoTip.style.display = '';
          const discPct = Number(firstActivePromo.discountPercent) || 0;
          if (discPct > 0) {
            promoTip.innerHTML = `✦ Скидка ${discPct}% на ваш заказ по промокоду <strong>${escapeHtml(firstActivePromo.code)}</strong>`;
          } else {
            const giftName = firstActivePromo.label || 'дополнительный бокс в подарок';
            promoTip.innerHTML = `✦ 🎁 <strong>${escapeHtml(giftName)}</strong> к заказу по промокоду <strong>${escapeHtml(firstActivePromo.code)}</strong>`;
          }
        }
      } else {
        if (promoInp) promoInp.placeholder = 'Введите промокод';
        if (promoTip) promoTip.style.display = 'none';
      }
    }

    // 6. Contacts
    if (sc.contacts) {
      const ct = sc.contacts;
      const tg = (ct.telegramHandle || 'volodiumparfum').replace(/^@/, '').trim();
      const ch = (ct.channelHandle || 'vatsiik').replace(/^@/, '').trim();
      const waPhone = (ct.whatsappPhone || '79094442617').replace(/\D/g, '') || '79094442617';
      const waDisp = ct.whatsappDisplay || '+7 (909) 444-26-17';
      const rawVkUrl = String(ct.vkUrl || 'https://vk.ru/volodya_v_v').trim();
      const vkUrl = /^https?:\/\//i.test(rawVkUrl) ? rawVkUrl : 'https://vk.ru/volodya_v_v';
      const vkDisp = ct.vkDisplay || vkUrl.replace(/^https?:\/\//, '');
      const rawAddress = (ct.address || '').trim();
      const address = (!rawAddress || /23\s*к\s*7/i.test(rawAddress)) ? 'Самовывоз Ⓜ️ Автозаводская' : rawAddress;
      const hours = ct.hours || 'Ежедневно 10:00 — 22:00 МСК';

      const legalName = ct.legalName || 'ИП Вацик Владимир Владимирович';
      const ogrnip = ct.ogrnip || '324774600123456';
      const inn = ct.inn || '230408543715';
      const email = ct.email || 'order@volodium-parfum.ru';

      ACTIVE_CONTACTS = { telegramHandle: tg, channelHandle: ch, whatsappPhone: waPhone, whatsappDisplay: waDisp, vkUrl, vkDisplay: vkDisp, address, hours, legalName, ogrnip, inn, email };

      document.querySelectorAll('.footer-requisites-legal').forEach(el => el.textContent = legalName);
      document.querySelectorAll('.footer-requisites-ogrn').forEach(el => el.textContent = `ОГРНИП: ${ogrnip}`);
      document.querySelectorAll('.footer-requisites-inn').forEach(el => el.textContent = `ИНН: ${inn}`);
      document.querySelectorAll('.footer-requisites-email').forEach(el => {
        el.textContent = email;
        el.setAttribute('href', `mailto:${email}`);
      });

      document.querySelectorAll('a[href^="https://t.me/"]').forEach(a => {
        const href = a.getAttribute('href') || '';
        const qIdx = href.indexOf('?');
        const query = qIdx !== -1 ? href.slice(qIdx) : '';
        const handlePart = href.slice('https://t.me/'.length, qIdx !== -1 ? qIdx : undefined);
        const rowLbl = (a.closest('.footer-contact-row')?.querySelector('.fc-label')?.textContent || '').toLowerCase();
        const isChannelLink = a.classList.contains('reviews-tg-pill') || a.classList.contains('footer-channel-badge') || rowLbl.includes('канал') || (a.closest('.footer-contact-row') && (handlePart === 'vatsiik' || (a.textContent || '').includes('@vatsiik')));
        const nextHandle = isChannelLink ? ch : tg;
        a.setAttribute('href', `https://t.me/${encodeURIComponent(nextHandle)}${query}`);
      });

      const revPillSpan = document.querySelector('#reviews .reviews-tg-pill span');
      if (revPillSpan) revPillSpan.textContent = `Telegram-канал эксперта: распаковки и свежие поступления (@${ch})`;

      document.querySelectorAll('.footer-contact-row').forEach(row => {
        const lbl = (row.querySelector('.fc-label')?.textContent || '').toLowerCase();
        const valEl = row.querySelector('a, .fc-val, .fc-val-muted');
        if (!valEl) return;
        if (lbl.includes('связь в telegram')) {
          valEl.innerHTML = `@${escapeHtml(tg)} <small style="color: var(--bordo-light, #C87A7A); font-weight:600;">(быстрее всего)</small>`;
        } else if (lbl.includes('whatsapp')) {
          valEl.textContent = waDisp;
          valEl.setAttribute('href', `https://wa.me/${waPhone}`);
        } else if (lbl.includes('вконтакте')) {
          valEl.textContent = vkDisp;
          valEl.setAttribute('href', vkUrl);
        } else if (lbl.includes('канал')) {
          valEl.textContent = `@${ch}`;
        } else if (lbl.includes('режим')) {
          valEl.textContent = hours;
        }
      });

      document.querySelectorAll('a[href^="https://wa.me/"]').forEach(a => a.setAttribute('href', `https://wa.me/${waPhone}`));
      document.querySelectorAll('a[href^="https://vk.ru/"], a[href^="https://vk.com/"]').forEach(a => a.setAttribute('href', vkUrl));

      const drawerSub = document.querySelector('.v-drawer-tg-sub');
      if (drawerSub) drawerSub.textContent = `Быстрый ответ @${tg}`;
      document.querySelectorAll('.v-drawer-loc, .footer-showroom-item .fsi-line').forEach(el => {
        el.textContent = address;
      });
      const pickupOpt = document.querySelector('#orderDelivery option[value*="Самовывоз"]');
      if (pickupOpt) pickupOpt.textContent = address.includes('Самовывоз') ? address : `Самовывоз Москва (${address})`;
      const waCheckoutSub = document.querySelector('.cms-btn[data-messenger="WhatsApp"] .cms-speed-time');
      if (waCheckoutSub) waCheckoutSub.textContent = waDisp;
      const vkCheckoutSub = document.querySelector('.cms-btn[data-messenger="VK"] .cms-speed-time');
      if (vkCheckoutSub) vkCheckoutSub.textContent = vkDisp;
      const activeMessenger = document.querySelector('.cms-btn.active')?.getAttribute('data-messenger') || 'Telegram';
      if (typeof getCheckoutMessengerMeta === 'function') {
        const cfg = getCheckoutMessengerMeta(activeMessenger);
        const chHint = document.getElementById('checkoutMessengerHint');
        const subTxt = document.getElementById('btnCheckoutSubmitText');
        if (chHint) chHint.textContent = cfg.hint;
        if (subTxt) subTxt.textContent = cfg.btnText;
      }
    }
  } catch (err) {
    console.warn('Site content hydration notice:', err);
  }

  syncSecretBoxesDom();
  if (typeof renderCartDrawer === 'function') renderCartDrawer();
}

async function loadBootstrapFromApi(isLiveSync = false) {
  try {
    const res = await fetch('/api/bootstrap', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.perfumes)) {
      window.PERFUMES_DATA = data.perfumes;
      if (typeof PERFUMES_DATA !== 'undefined') PERFUMES_DATA = data.perfumes;
    }
    if (Array.isArray(data.aromaboxes)) {
      window.AROMA_BOXES_DATA = data.aromaboxes;
      if (typeof AROMA_BOXES_DATA !== 'undefined') AROMA_BOXES_DATA = data.aromaboxes;
    }
    if (Array.isArray(data.secretBoxes)) {
      window.SECRET_BOXES_DATA = data.secretBoxes;
      if (typeof SECRET_BOXES_DATA !== 'undefined') SECRET_BOXES_DATA = data.secretBoxes;
    }
    if (data.siteContent) {
      applySiteContent(data.siteContent);
    }
    if (typeof renderCatalog === 'function') renderCatalog(false);
    if (typeof renderAromaBoxes === 'function') renderAromaBoxes();
    syncSecretBoxesDom();
    if (typeof initProductDeepLinking === 'function') initProductDeepLinking();
    if (isLiveSync && typeof showToast === 'function') {
      showToast('Витрина обновлена в реальном времени');
    }
  } catch (_) {
    // Graceful static fallback when served without Python backend (GitHub Pages)
    try {
      const localP = localStorage.getItem('vp_admin_perfumes');
      const localA = localStorage.getItem('vp_admin_aromaboxes');
      const localS = localStorage.getItem('vp_admin_secret_boxes');
      const localC = localStorage.getItem('vp_admin_site_content');
      if (localP) {
        window.PERFUMES_DATA = JSON.parse(localP);
        if (typeof PERFUMES_DATA !== 'undefined') PERFUMES_DATA = window.PERFUMES_DATA;
      }
      if (localA) {
        window.AROMA_BOXES_DATA = JSON.parse(localA);
        if (typeof AROMA_BOXES_DATA !== 'undefined') AROMA_BOXES_DATA = window.AROMA_BOXES_DATA;
      }
      if (localS) {
        window.SECRET_BOXES_DATA = JSON.parse(localS);
        if (typeof SECRET_BOXES_DATA !== 'undefined') SECRET_BOXES_DATA = window.SECRET_BOXES_DATA;
      }
      if (localC) {
        applySiteContent(JSON.parse(localC));
      }
      if (typeof renderCatalog === 'function') renderCatalog(false);
      if (typeof renderAromaBoxes === 'function') renderAromaBoxes();
      syncSecretBoxesDom();
      if (isLiveSync && typeof showToast === 'function') {
        showToast('Витрина обновлена в реальном времени');
      }
    } catch (e) {
      console.warn('Local live sync notice:', e);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!window.location.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  // Initialize all subsystems cleanly from static bundle first
  initMonroeIntro();
  initHeroCanvas();
  initHeroLookbook();
  initNavServicesDropdown();
  if (typeof VOLODIUM_SITE_CONTENT !== 'undefined') {
    applySiteContent(VOLODIUM_SITE_CONTENT);
  } else {
    syncSecretBoxesDom();
  }
  initHeroBanners();
  initCatalog();
  initCart();
  initRussianPhonePrefix();
  initCustomerCabinet();
  refreshCustomerState();
  initProductDeepLinking();
  initQuiz();
  initCertificates();
  initFAQ();
  initCookieBanner();
  initSmoothScroll();
  initVolodiumDrawer();
  init3DTiltCards();
  initCardPlaqueAnimations();
  initVladimirHandwritingAnimation();
  initProductCardsAnimation();
  initFloatingBackTop();
  initSecretBoxesCarousel();
  initReviewsFilter();
  initReviewsCarousel();

  // Then hydrate live database state from backend API + listen for cross-tab studio updates
  loadBootstrapFromApi(false);
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('volodium_sync');
    ch.addEventListener('message', () => loadBootstrapFromApi(true));
  }
  window.addEventListener('storage', (e) => {
    if (e.key === 'volodium_sync_ts') loadBootstrapFromApi(true);
  });
});

window.addEventListener('load', () => {
  if (!window.location.hash) {
    window.scrollTo(0, 0);
  }
});

/* ==========================================================================
   0. Monroe Handwriting Intro Controller
   ========================================================================== */
function initMultiPageActiveNav() {
  const path = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const current = path === '' ? 'index.html' : path;
  document.querySelectorAll('.nav-desktop .nav-link, .nav-dropdown-item, .v-drawer-link, .mobile-bottom-dock .dock-item').forEach(el => {
    const href = (el.getAttribute('href') || '').split('#')[0].toLowerCase();
    if (!href) return;
    if (href === current || (current === 'index.html' && (href === '#' || href === 'index.html'))) {
      el.classList.add('is-active-page');
    }
  });
}

function initMonroeIntro() {
  const intro = document.getElementById('monroeIntro');
  const replayBtn = document.getElementById('btnReplayIntro');
  initMultiPageActiveNav();
  if (!intro) return;

  const urlParams = new URLSearchParams(window.location.search);
  const fontParam = urlParams.get('font') || localStorage.getItem('vp_intro_font');
  if (fontParam) {
    intro.setAttribute('data-font', fontParam);
  }

  const forceIntro = urlParams.has('intro') || urlParams.has('replay') || window.location.hash === '#intro';

  try {
    if (!forceIntro && (sessionStorage.getItem('vp_intro_seen') === '1' || (window.location.hash && window.location.hash !== '#intro'))) {
      intro.classList.add('hidden');
      document.documentElement.classList.remove('intro-active');
      document.body.classList.remove('intro-active');
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.backgroundColor = '';
      return;
    }
    sessionStorage.setItem('vp_intro_seen', '1');
  } catch (e) {}

  let autoTimer = null;
  let canDismiss = false;

  // Lock scroll while intro is playing on both html and body
  document.documentElement.style.overflow = 'hidden';
  document.body.style.overflow = 'hidden';
  document.body.style.backgroundColor = '#FAF8F5';

  // Grace period: ignore accidental clicks and reload keystrokes (Cmd+R, Ctrl+R, F5)
  setTimeout(() => {
    canDismiss = true;
  }, 150);

  function dismissIntro() {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    intro.classList.add('hidden');
    document.documentElement.classList.remove('intro-active');
    document.body.classList.remove('intro-active');
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    document.body.style.backgroundColor = '';
  }
  window.dismissMonroeIntro = dismissIntro;

  function playIntro(customFont) {
    if (customFont) {
      intro.setAttribute('data-font', customFont);
      localStorage.setItem('vp_intro_font', customFont);
    }
    canDismiss = false;
    setTimeout(() => {
      canDismiss = true;
    }, 150);
    intro.classList.remove('hidden');
    document.documentElement.classList.add('intro-active');
    document.body.classList.add('intro-active');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    // Restart brand reveal animation cleanly
    const brandStage = intro.querySelector('.monroe-brand-stage') || intro.querySelector('.monroe-handwriting-wrap');
    if (brandStage) {
      const clone = brandStage.cloneNode(true);
      brandStage.parentNode.replaceChild(clone, brandStage);
    }

    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      dismissIntro();
    }, 1800);
  }
  window.playMonroeIntro = playIntro;

  if (replayBtn) {
    replayBtn.addEventListener('click', () => playIntro());
  }

  // Initial auto-dismiss after brand reveal (~1.8s)
  autoTimer = setTimeout(() => {
    dismissIntro();
  }, 1800);

  // Click or touch anywhere to enter after grace period
  intro.addEventListener('click', (e) => {
    if (canDismiss) {
      dismissIntro();
    }
  });

  // Explicit user keys only (Escape, Enter, Space) after grace period
  window.addEventListener('keydown', (e) => {
    if (!intro.classList.contains('hidden') && canDismiss) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismissIntro();
      }
    }
  });
}

/* ==========================================================================
   1. Canvas Luxury Scent Particle Animation
   ========================================================================== */
function initHeroCanvas() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let width, height;
  let particles = [];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = canvas.parentElement.offsetHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  class Particle {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = Math.random() * width;
      this.y = height + Math.random() * 50;
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = -(Math.random() * 0.6 + 0.2);
      this.size = Math.random() * 2 + 0.8;
      this.alpha = Math.random() * 0.25 + 0.05;
      this.maxAlpha = this.alpha;
      this.color = Math.random() > 0.4 ? '129, 32, 32' : '180, 175, 165';
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (this.y < height * 0.1) {
        this.alpha -= 0.003;
      }
      if (this.y < 0 || this.alpha <= 0) {
        this.reset();
      }
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${this.color}, ${this.alpha})`;
      ctx.shadowBlur = 4;
      ctx.shadowColor = `rgba(${this.color}, 0.25)`;
      ctx.fill();
    }
  }

  // Create 60 ambient scent particles
  for (let i = 0; i < 60; i++) {
    const p = new Particle();
    p.y = Math.random() * height; // initial spread
    particles.push(p);
  }

  function loop() {
    ctx.clearRect(0, 0, width, height);
    particles.forEach(p => {
      p.update();
      p.draw();
    });
    requestAnimationFrame(loop);
  }
  loop();
}

/* ==========================================================================
   1.1 Hero Signature Portrait & Atmospheric Background
   ========================================================================== */
const HERO_PORTRAIT = {
  image: 'assets/img/editorial/vladimir_atomizer_portrait.jpg',
  tag: 'STUDIO EDITORIAL',
  title: 'ВЛАДИМИР ВАЦИК',
  sub: '«Парфюм — это чувственное продолжение вашей индивидуальности»'
};

const HERO_BACKDROP_IMAGE = 'assets/img/editorial/hero_perfume_flacons_neutral.jpg';

let heroCinematicMode = true;

function initHeroLookbook() {
  const hero = document.getElementById('hero');
  if (hero) hero.classList.add('hero-cinematic-mode');
  // Cinematic active mode disabled to keep header black and crisp on clean white background

  const backdropImg = document.getElementById('heroBackdropImg');
  if (backdropImg) {
    backdropImg.style.backgroundImage = `url('${HERO_BACKDROP_IMAGE}')`;
  }
}

function initHeroBanners() {
  const hero = document.querySelector('#hero');
  const visual = hero?.querySelector('.hero-brand-visual');
  const frame = visual?.querySelector('.hero-visual-frame');
  const slides = [...(frame?.querySelectorAll('.hero-slide:not([hidden])') || [])];
  const dots = [...(visual?.querySelectorAll('.hero-banner-dots button:not([hidden])') || [])];
  if (!hero || !frame || dots.length !== slides.length) return;
  if (slides.length === 0) return;
  if (slides.length === 1) {
    frame.dataset.slide = '0';
    slides[0].style.transform = 'translate3d(0, 0, 0)';
    slides[0].setAttribute('aria-hidden', 'false');
    const pagination = visual.querySelector('.hero-banner-dots');
    if (pagination) pagination.hidden = true;
    return;
  }
  const pagination = visual.querySelector('.hero-banner-dots');
  if (pagination) pagination.hidden = false;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let timer;
  let transitionTimer;
  let manual = false;
  let animating = false;
  let pointerStart = null;
  let wheelDistance = 0;
  let wheelLocked = false;
  let wheelReset;

  function syncSlideState() {
    frame.dataset.slide = String(current);
    slides.forEach((slide, i) => {
      slide.style.transform = `translate3d(${(i - current) * 100}%, 0, 0)`;
      slide.setAttribute('aria-hidden', String(i !== current));
    });
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === current)));
  }

  function show(index) {
    const next = (index + slides.length) % slides.length;
    if (next === current || animating) return;
    current = next;
    syncSlideState();
    if (!reducedMotion.matches) {
      animating = true;
      clearTimeout(transitionTimer);
      transitionTimer = setTimeout(() => { animating = false; }, 460);
    }
  }

  let resumeTimer;
  function schedule() {
    clearInterval(timer);
    if (frame._heroTimer) clearInterval(frame._heroTimer);
    if (!manual && !document.hidden && !reducedMotion.matches) {
      timer = setInterval(() => show(current + 1), 4500);
      frame._heroTimer = timer;
    }
  }

  function pauseAndResume() {
    manual = true;
    schedule();
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      manual = false;
      schedule();
    }, 10000);
  }

  dots.forEach((dot, index) => dot.addEventListener('click', () => {
    show(index);
    pauseAndResume();
  }));

  frame.addEventListener('pointerdown', event => {
    if (animating || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    frame.setPointerCapture(event.pointerId);
  });

  frame.addEventListener('pointerup', event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    const deltaX = event.clientX - pointerStart.x;
    const deltaY = event.clientY - pointerStart.y;
    pointerStart = null;
    if (Math.abs(deltaX) < 52 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    show(current + (deltaX < 0 ? 1 : -1));
    pauseAndResume();
  });

  frame.addEventListener('pointercancel', () => { pointerStart = null; });
  frame.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) < Math.abs(event.deltaY) || Math.abs(event.deltaX) < 2) return;
    event.preventDefault();
    clearTimeout(wheelReset);
    wheelReset = setTimeout(() => {
      wheelLocked = false;
      wheelDistance = 0;
    }, 550);
    if (animating || wheelLocked) return;
    wheelDistance += event.deltaX;
    if (Math.abs(wheelDistance) < 36) return;
    wheelLocked = true;
    manual = true;
    show(current + (wheelDistance > 0 ? 1 : -1));
    schedule();
  }, { passive: false });

  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', schedule);
  syncSlideState();
  schedule();
}

// Safe fallback no-op handlers
window.switchHeroLookbook = function(index) {};
window.toggleHeroBgMode = function() {};

/* ==========================================================================
   1.2 Header Services Dropdown Controller
   ========================================================================== */
function initNavServicesDropdown() {
  const wrap = document.getElementById('navServicesWrap');
  const btn = document.getElementById('navServicesBtn');
  const menu = document.getElementById('navServicesMenu');
  if (!wrap || !btn || !menu) return;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = wrap.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  });

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) {
      wrap.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && wrap.classList.contains('is-open')) {
      wrap.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      btn.focus();
    }
  });

  menu.querySelectorAll('.nav-dropdown-item').forEach(item => {
    item.addEventListener('click', () => {
      wrap.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ==========================================================================
   1.2 Interactive 3D Perspective Card Tilt (Desktop)
   ========================================================================== */
function init3DTiltCards() {
  if (window.matchMedia('(pointer: coarse)').matches) return; // Skip touch devices

  const tiltCards = document.querySelectorAll('.hero-lookbook-frame, .tester-compare-card, .decants-portrait-card, .pes-photo-card');

  tiltCards.forEach(card => {
    card.style.transformStyle = 'preserve-3d';
    card.style.transition = 'transform 0.15s ease-out, box-shadow 0.3s ease';

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -3.5;
      const rotateY = ((x - centerX) / centerX) * 3.5;

      card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01, 1.01, 1.01)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    });
  });
}

/* ==========================================================================
   1.3 Desktop Floating Quick Return Button
   ========================================================================== */
function initFloatingBackTop() {
  const btn = document.getElementById('floatingBackTop');
  if (!btn) return;

  window.addEventListener('scroll', () => {
    if (window.scrollY > 450) {
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }
  }, { passive: true });
}

/* ==========================================================================
   1.4 Universal Card & Plaque Reveal Animations ("при каждом появлении")
   ========================================================================== */
function initCardPlaqueAnimations() {
  if (typeof IntersectionObserver === 'undefined') {
    document.querySelectorAll('.home-hub-card, .hhs-pill, .tester-concierge-vip-card, .review-editorial-card, .standard-card, .reveal-card').forEach(el => {
      el.classList.add('is-revealed');
    });
    return;
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.home-hub-card, .hhs-pill, .tester-concierge-vip-card, .review-editorial-card, .standard-card, .reveal-card').forEach(el => {
      el.classList.add('is-revealed');
    });
    return;
  }

  const cardGroups = [
    { container: '.home-hub-section', items: '.home-hub-card, .hhs-pill' },
    { container: '.standards-grid', items: '.standard-card' },
    { container: '.reviews-editorial-grid', items: '.review-editorial-card' },
    { container: '.tester-section', items: '.tester-concierge-vip-card' },
    { container: '.tester-diff-layout', items: '.tester-expert-card, .tester-diff-card' },
    { container: '.custom-order-section', items: '.standard-card' }
  ];

  cardGroups.forEach(group => {
    const containers = document.querySelectorAll(group.container);
    containers.forEach(container => {
      const items = container.querySelectorAll(group.items);
      if (!items.length) return;

      items.forEach((item, idx) => {
        item.classList.add('reveal-card');
        item.style.setProperty('--card-stagger', `${idx * 75}ms`);
      });

      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            items.forEach(item => item.classList.add('is-revealed'));
          } else {
            // When scrolled completely away, reset so it re-triggers upon re-entry ("при каждом появлении")
            const rect = entry.boundingClientRect;
            const vh = window.innerHeight || document.documentElement.clientHeight;
            if (rect.top > vh || rect.bottom < 0) {
              items.forEach(item => item.classList.remove('is-revealed'));
            }
          }
        });
      }, {
        threshold: 0.12,
        rootMargin: '0px 0px -40px 0px'
      });

      observer.observe(container);
    });
  });

  // Also support any element with .reveal-card directly
  const standaloneCards = document.querySelectorAll('.reveal-card:not([style*="--card-stagger"])');
  if (standaloneCards.length) {
    const standaloneObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
        } else {
          const rect = entry.boundingClientRect;
          const vh = window.innerHeight || document.documentElement.clientHeight;
          if (rect.top > vh || rect.bottom < 0) {
            entry.target.classList.remove('is-revealed');
          }
        }
      });
    }, {
      threshold: 0.15,
      rootMargin: '0px 0px -30px 0px'
    });
    standaloneCards.forEach(c => standaloneObserver.observe(c));
  }
}

/* ==========================================================================
   1.5 Vladimir Authentic Handwriting Real-time Stroke Animation
   ========================================================================== */
function initVladimirHandwritingAnimation() {
  const mobileAuto = document.getElementById('vladimirAutograph');
  const desktopAuto = document.getElementById('vladimirDesktopAutograph');
  const elements = [mobileAuto, desktopAuto].filter(Boolean);
  if (!elements.length) return;

  function triggerWrite(el) {
    if (!el || el.classList.contains('is-writing') || el.classList.contains('is-completed')) return;
    el.classList.add('is-writing');
    setTimeout(() => {
      el.classList.remove('is-writing');
      el.classList.add('is-completed');
      el.querySelectorAll('.vao-word').forEach(w => { w.style.clipPath = 'none'; });
    }, 4200);
  }

  function replayWrite(el) {
    if (!el) return;
    el.querySelectorAll('.vao-word').forEach(w => { w.style.clipPath = ''; });
    el.classList.remove('is-writing', 'is-completed');
    void el.offsetWidth; // force reflow
    el.classList.add('is-writing');
    setTimeout(() => {
      el.classList.remove('is-writing');
      el.classList.add('is-completed');
      el.querySelectorAll('.vao-word').forEach(w => { w.style.clipPath = 'none'; });
    }, 4200);
  }

  // Once each individual word finishes its keyframe stroke, remove its clip-path completely
  elements.forEach(el => {
    el.querySelectorAll('.vao-word').forEach(word => {
      word.addEventListener('animationend', () => {
        word.style.clipPath = 'none';
      });
    });
  });

  // Click / tap on frame or text to replay
  const mobileFrame = document.getElementById('vladimirPortraitFrame');
  if (mobileFrame) {
    mobileFrame.style.cursor = 'pointer';
    mobileFrame.addEventListener('click', () => {
      replayWrite(mobileAuto);
    });
  }
  if (desktopAuto) {
    desktopAuto.style.cursor = 'pointer';
    desktopAuto.addEventListener('click', () => {
      replayWrite(desktopAuto);
    });
  }

  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elements.forEach(el => el.classList.add('is-completed'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        if (entry.target.id === 'custom-scent') {
          elements.forEach(el => triggerWrite(el));
        } else {
          triggerWrite(entry.target);
        }
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -20px 0px'
  });

  elements.forEach(el => observer.observe(el));
  const customSection = document.getElementById('custom-scent');
  if (customSection) {
    observer.observe(customSection);
  }
}

/* ==========================================================================
   1.6 Product Cards (Perfumes & Aroma Boxes) Scroll-Driven Staggered Reveal
   ========================================================================== */
let productCardsObserver = null;

function initProductCardsAnimation() {
  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.perfume-card, .aroma-box-card').forEach(c => c.classList.add('is-revealed'));
    return;
  }

  if (!productCardsObserver) {
    productCardsObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -30px 0px'
    });
  }

  attachProductCardObservers();
}

function attachProductCardObservers() {
  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.perfume-card, .aroma-box-card').forEach(c => c.classList.add('is-revealed'));
    return;
  }

  if (!productCardsObserver) {
    initProductCardsAnimation();
    return;
  }

  const unrevealed = document.querySelectorAll('.perfume-card:not(.is-revealed), .aroma-box-card:not(.is-revealed)');
  unrevealed.forEach((card, idx) => {
    const stagger = (idx % 4) * 65;
    card.style.setProperty('--card-stagger', `${stagger}ms`);
    productCardsObserver.observe(card);
  });
}

/* ==========================================================================
   2. Catalog Engine with Filter, Volume Selector & Modals
   ========================================================================== */
let currentCategory = 'all';
let currentAnalogGender = 'all';
let currentBoxGender = 'all';
let aromaBoxesExpanded = false;
let currentSearch = '';
let currentSort = 'popular';
const selectedVolumes = {}; // map of perfumeId -> selected volume string ('3ml', '5ml', '10ml', 'bottle')

const CATALOG_PAGE_SIZE = 12;
let catalogVisibleCount = CATALOG_PAGE_SIZE;
let lastFilteredCatalogItems = [];

function initCatalog() {
  const searchInput = document.getElementById('catalogSearch');
  const sortSelect = document.getElementById('catalogSort');
  const tabBtns = document.querySelectorAll('.catalog-tabs .tab-btn');
  const btnLoadMore = document.getElementById('btnLoadMore');
  const boxFilterBtns = document.querySelectorAll('.box-filter-bar .box-filter-btn');

  // Helper to extract & normalize category from URL query or hash
  function getCategoryFromLocation() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if ((urlParams.get('filter') || '').toLowerCase().trim() === 'favorites') {
        return 'favorites';
      }
      let cat = (urlParams.get('category') || urlParams.get('cat') || urlParams.get('gender') || '').toLowerCase().trim();
      if (!cat && window.location.hash) {
        const hash = window.location.hash.replace(/^#/, '').toLowerCase().trim();
        if (hash.startsWith('category=')) cat = hash.replace('category=', '');
        else if (hash.startsWith('cat=')) cat = hash.replace('cat=', '');
        else if (['women', 'men', 'unisex', 'analog', 'all', 'favorites', 'женские', 'мужские', 'унисекс', 'аналоги'].includes(hash)) {
          cat = hash;
        }
      }
      if (!cat) return null;
      if (['women', 'woman', 'female', 'женская', 'женские', 'женский', 'для-нее', 'для-женщин'].includes(cat)) {
        return 'women';
      }
      if (['men', 'man', 'male', 'мужская', 'мужские', 'мужской', 'для-него', 'для-мужчин'].includes(cat)) {
        return 'men';
      }
      if (['unisex', 'унисекс'].includes(cat)) {
        return 'unisex';
      }
      if (['analog', 'analogs', 'аналог', 'аналоги', 'dupe', 'dupes', 'дюп', 'дюпы'].includes(cat)) {
        return 'analog';
      }
      if (['favorites', 'wishlist', 'избранное'].includes(cat)) {
        return 'favorites';
      }
      if (['all', 'все', 'все духи', 'все-духи'].includes(cat)) {
        return 'all';
      }
      return cat;
    } catch (_) {
      return null;
    }
  }

  // Parse initial category from URL
  const initialCat = getCategoryFromLocation();
  if (initialCat) {
    currentCategory = initialCat;
  }

  function syncCatalogHeader() {
    const isFav = currentCategory === 'favorites';
    const isAnalog = currentCategory === 'analog';
    const titleEl = document.querySelector('#catalog .section-title');
    if (titleEl) {
      titleEl.textContent = isFav ? 'Избранные ароматы' : (isAnalog ? 'Аналоги' : 'Каталог парфюмерии');
    }
    const crumbEl = document.querySelector('.subpage-breadcrumb-inner .spb-current');
    if (crumbEl) {
      crumbEl.textContent = isFav ? 'Избранное' : (isAnalog ? 'Аналоги' : 'Каталог парфюмерии');
    }
  }

  // Helper to sync tab UI states
  function syncCategoryTabs() {
    tabBtns.forEach(btn => {
      const isTarget = btn.dataset.category === currentCategory;
      btn.classList.toggle('active', isTarget);
      if (isTarget && btn.parentElement) {
        // Keep active tab centered in horizontal scroll container on mobile
        const parent = btn.parentElement;
        const targetScroll = btn.offsetLeft - (parent.clientWidth - btn.clientWidth) / 2;
        parent.scrollLeft = Math.max(0, targetScroll);
      }
    });
    const analogBar = document.getElementById('analogGenderBar');
    if (analogBar) {
      analogBar.style.display = currentCategory === 'analog' ? 'flex' : 'none';
    }
    syncCatalogHeader();
  }

  syncCategoryTabs();

  const analogGenderBtns = document.querySelectorAll('#analogGenderBar .analog-sub-btn');
  analogGenderBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      analogGenderBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentAnalogGender = btn.dataset.analogGender || 'all';
      catalogVisibleCount = CATALOG_PAGE_SIZE;
      renderCatalog(true);
      playChime(480);
    });
  });

  // Helper to sync URL without reload
  function updateCategoryUrl(cat) {
    try {
      const url = new URL(window.location.href);
      if (cat === 'favorites') {
        url.searchParams.set('filter', 'favorites');
        url.searchParams.delete('category');
        url.searchParams.delete('cat');
        url.searchParams.delete('gender');
      } else {
        url.searchParams.delete('filter');
        if (cat === 'all') {
          url.searchParams.delete('category');
          url.searchParams.delete('cat');
          url.searchParams.delete('gender');
        } else {
          url.searchParams.set('category', cat);
        }
      }
      window.history.replaceState(null, '', url.toString());
    } catch (_) {}
  }

  window.switchCatalogCategory = function(cat) {
    currentCategory = cat || 'all';
    syncCategoryTabs();
    updateCategoryUrl(currentCategory);
    catalogVisibleCount = CATALOG_PAGE_SIZE;
    renderCatalog(true);
  };

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      currentCategory = btn.dataset.category || 'all';
      syncCategoryTabs();
      updateCategoryUrl(currentCategory);
      catalogVisibleCount = CATALOG_PAGE_SIZE;
      renderCatalog(true);
      playChime(500);
    });
  });

  // Support browser Back/Forward buttons
  window.addEventListener('popstate', () => {
    const poppedCat = getCategoryFromLocation() || 'all';
    if (poppedCat !== currentCategory) {
      currentCategory = poppedCat;
      syncCategoryTabs();
      catalogVisibleCount = CATALOG_PAGE_SIZE;
      renderCatalog(true);
    }
  });

  // Also support aroma box category URL param on boxes page
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const boxParam = (urlParams.get('boxGender') || urlParams.get('category') || urlParams.get('gender') || '').toLowerCase().trim();
    if (boxParam && ['women', 'men', 'unisex'].includes(boxParam)) {
      currentBoxGender = boxParam;
      aromaBoxesExpanded = true;
      boxFilterBtns.forEach(b => {
        b.classList.toggle('active', b.dataset.boxGender === currentBoxGender);
      });
    }
  } catch (_) {}

  boxFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      boxFilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentBoxGender = btn.dataset.boxGender || 'all';
      if (currentBoxGender !== 'all') {
        aromaBoxesExpanded = true;
      }
      renderAromaBoxes();
      playChime(500);
    });
  });

  if (searchInput) {
    // Check initial search param from URL
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const searchParam = urlParams.get('search') || urlParams.get('q');
      if (searchParam) {
        currentSearch = searchParam.toLowerCase().trim();
        searchInput.value = searchParam;
      }
    } catch (_) {}

    searchInput.addEventListener('input', (e) => {
      currentSearch = e.target.value.toLowerCase().trim();
      catalogVisibleCount = CATALOG_PAGE_SIZE;
      renderCatalog(true);
    });
  }

  if (sortSelect) {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const sortParam = urlParams.get('sort');
      if (sortParam) {
        currentSort = sortParam;
        sortSelect.value = sortParam;
      }
    } catch (_) {}

    sortSelect.addEventListener('change', (e) => {
      currentSort = e.target.value;
      catalogVisibleCount = CATALOG_PAGE_SIZE;
      renderCatalog(true);
    });
  }

  if (btnLoadMore) {
    btnLoadMore.addEventListener('click', () => {
      catalogVisibleCount += CATALOG_PAGE_SIZE;
      renderCatalog(false);
      playChime(520);
    });
  }

  renderCatalog(true);
  renderAromaBoxes();
  initProductDeepLinking();
}

function renderCatalog(resetScroll = false) {
  const grid = document.getElementById('perfumesGrid');
  if (!grid || typeof PERFUMES_DATA === 'undefined') return;

  // Filter items (purely perfumes, aromaboxes are in their own dedicated showcase unless viewing favorites)
  let items = [];
  const isFavoritesMode = currentCategory === 'favorites';
  const isAnalogMode = currentCategory === 'analog';
  grid.classList.toggle('analogs-grid-mode', isAnalogMode);

  if (isFavoritesMode) {
    const favList = (typeof getWishlist === 'function') ? getWishlist() : [];
    const allCatalogItems = [
      ...PERFUMES_DATA,
      ...(typeof AROMA_BOXES_DATA !== 'undefined' ? AROMA_BOXES_DATA : [])
    ];
    const seenIds = new Set();
    items = allCatalogItems.filter(p => {
      if (!favList.includes(p.id) || seenIds.has(p.id)) return false;
      seenIds.add(p.id);
      return true;
    });
  } else if (isAnalogMode) {
    items = PERFUMES_DATA.filter(p => p.category === 'analog');
    if (currentAnalogGender !== 'all') {
      items = items.filter(p => p.gender === currentAnalogGender);
    }
  } else if (currentCategory === 'all') {
    items = [...PERFUMES_DATA];
  } else if (currentCategory === 'men') {
    items = PERFUMES_DATA.filter(p => p.gender === 'men');
  } else if (currentCategory === 'women') {
    items = PERFUMES_DATA.filter(p => p.gender === 'women');
  } else if (currentCategory === 'unisex') {
    items = PERFUMES_DATA.filter(p => p.gender === 'unisex');
  } else {
    items = PERFUMES_DATA.filter(p => p.gender === currentCategory);
  }

  // Search filter
  if (currentSearch) {
    items = items.filter(item => {
      const name = (item.name || '').toLowerCase();
      const brand = (item.brand || '').toLowerCase();
      const desc = (item.description || '').toLowerCase();
      const fullTitle = (item.fullTitle || '').toLowerCase();
      return name.includes(currentSearch) || brand.includes(currentSearch) || desc.includes(currentSearch) || fullTitle.includes(currentSearch);
    });
  }

  // Sort
  if (currentSort === 'price-asc') {
    items.sort((a, b) => getMinPrice(a) - getMinPrice(b));
  } else if (currentSort === 'price-desc') {
    items.sort((a, b) => getMinPrice(b) - getMinPrice(a));
  }

  lastFilteredCatalogItems = items;

  const paginationWrap = document.getElementById('catalogPagination');
  const btnLoadMore = document.getElementById('btnLoadMore');
  const loadMoreCount = document.getElementById('loadMoreCount');
  const loadedInfo = document.getElementById('catalogLoadedInfo');

  if (items.length === 0) {
    if (isFavoritesMode && !currentSearch) {
      grid.innerHTML = `
        <div class="favorites-empty-state">
          <div class="favorites-empty-icon">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
          </div>
          <h3 class="favorites-empty-title">В избранном пока пусто</h3>
          <p class="favorites-empty-desc">Нажимайте на сердечко на карточках ароматов, чтобы сохранять понравившиеся композиции и быстро возвращаться к ним.</p>
          <button type="button" class="btn-primary" onclick="window.switchCatalogCategory && window.switchCatalogCategory('all')">Перейти в каталог</button>
        </div>
      `;
    } else {
      const totalCount = Array.isArray(PERFUMES_DATA) ? PERFUMES_DATA.length : 265;
      const tgHandle = encodeURIComponent((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');
      const notFoundText = currentSearch
        ? `Ничего не найдено по запросу «${escapeHtml(currentSearch)}»`
        : 'В выбранной категории пока нет ароматов';
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
          <p style="font-size: 1.2rem; margin-bottom: 0.5rem; color: var(--text-main);">${notFoundText}</p>
          <p style="font-size: 0.9rem;">В нашей коллекции более ${totalCount} нишевых ароматов. Попробуйте изменить запрос или напишите Владимиру в Telegram для индивидуального поиска.</p>
          <a href="https://t.me/${tgHandle}" target="_blank" rel="noopener noreferrer" class="btn-secondary" style="margin-top: 1.5rem; display: inline-flex;">Написать в Telegram</a>
        </div>
      `;
    }
    if (paginationWrap) paginationWrap.style.display = 'none';
    return;
  }

  const visibleItems = items.slice(0, catalogVisibleCount);
  grid.innerHTML = visibleItems.map(item => createProductCardHtml(item)).join('');

  // Update pagination controls
  if (paginationWrap && btnLoadMore) {
    const remaining = items.length - visibleItems.length;
    paginationWrap.style.display = 'flex';
    if (remaining > 0) {
      btnLoadMore.style.display = 'inline-flex';
      if (loadMoreCount) loadMoreCount.textContent = `(+${Math.min(remaining, CATALOG_PAGE_SIZE)})`;
      if (loadedInfo) loadedInfo.textContent = `Показано ${visibleItems.length} из ${items.length} ароматов`;
    } else {
      btnLoadMore.style.display = 'none';
      if (loadedInfo) {
        loadedInfo.textContent = isFavoritesMode
          ? `Показано ${items.length} в избранном`
          : `Все ${items.length} ароматов каталога показаны`;
      }
    }
  }

  // Attach card event listeners
  visibleItems.forEach(item => {
    // Favorite toggle button
    const cardEl = document.getElementById(`card-${item.id}`);
    const favBtn = cardEl ? cardEl.querySelector('.perfume-fav-btn') : null;
    if (favBtn) {
      favBtn.addEventListener('click', (e) => {
        toggleWishlist(item.id, e);
        playChime(560);
      });
    }

    // Volume buttons
    const volBtns = grid.querySelectorAll(`.vol-btn-${item.id}`);
    volBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vol = btn.dataset.vol;
        selectedVolumes[item.id] = vol;
        updateCardPrice(item.id, vol);
        volBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        playChime(440);
      });
    });

    // Add to cart buttons
    const addBtn = grid.querySelector(`.add-cart-${item.id}`);
    if (addBtn) {
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const vol = selectedVolumes[item.id] || getDefaultVolume(item);
        addItemToCart(item, vol);
        playChime(660);
      });
    }

    // Click on title/image -> open modal
    const detailsTriggers = grid.querySelectorAll(`.trigger-modal-${item.id}`);
    detailsTriggers.forEach(el => {
      el.addEventListener('click', () => {
        openProductModal(item.id);
        playChime(520);
      });
    });
  });

  attachProductCardObservers();
}

function renderAromaBoxes() {
  const grid = document.getElementById('aromaBoxesGrid');
  if (!grid || typeof AROMA_BOXES_DATA === 'undefined') return;

  const filteredBoxes = currentBoxGender === 'all'
    ? AROMA_BOXES_DATA
    : AROMA_BOXES_DATA.filter(b => b.gender === currentBoxGender);

  // Show all filtered boxes in clean multi-column grid
  const displayBoxes = filteredBoxes;

  // Update filter bar counts dynamically from AROMA_BOXES_DATA
  const totalBoxes = AROMA_BOXES_DATA.length;
  const filterCounts = {
    all: totalBoxes,
    women: AROMA_BOXES_DATA.filter(b => b.gender === 'women').length,
    men: AROMA_BOXES_DATA.filter(b => b.gender === 'men').length,
    unisex: AROMA_BOXES_DATA.filter(b => b.gender === 'unisex').length
  };
  document.querySelectorAll('#aromaBoxFilterBar .box-filter-btn').forEach(btn => {
    const g = btn.dataset.boxGender || 'all';
    const cntEl = btn.querySelector('.bf-count');
    if (cntEl && filterCounts[g] != null) cntEl.textContent = String(filterCounts[g]);
  });

  const filterBar = document.getElementById('aromaBoxFilterBar');
  if (filterBar) {
    filterBar.style.display = 'flex';
  }

  // Clear legacy expander
  const expanderWrap = document.getElementById('aromaExpanderWrap');
  if (expanderWrap) {
    expanderWrap.innerHTML = '';
  }

  if (displayBoxes.length === 0) {
    grid.innerHTML = `
      <div class="catalog-empty-state" style="grid-column: 1 / -1; padding: 4rem 1rem; text-align: center;">
        <p style="font-size: 1.1rem; color: var(--text-muted);">В выбранной категории сейчас нет аромабоксов.</p>
      </div>
    `;
    return;
  }

  const wishlist = typeof getWishlist === 'function' ? getWishlist() : [];

  grid.innerHTML = displayBoxes.map((box, idx) => {
    const prices = box.prices ? Object.values(box.prices) : [3240];
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const priceRangeStr = minPrice === maxPrice
      ? formatPrice(minPrice)
      : `${formatPrice(minPrice)} – ${formatPrice(maxPrice)}`;

    const oldPrices = box.oldPrices ? Object.values(box.oldPrices) : [];
    const firstOldPrice = oldPrices.length ? oldPrices[0] : null;
    const discountPct = (firstOldPrice && minPrice && firstOldPrice > minPrice)
      ? Math.round((1 - minPrice / firstOldPrice) * 100)
      : null;

    const boxImg = resolveSafeMediaUrl(box.image);
    const boxFallbackImg = resolveSafeMediaUrl(box.cdnImage || box.image);
    const objPos = escapeHtml(box.objectPosition || 'center center');
    const isFav = wishlist.includes(box.id);

    const rawName = (box.name || '').trim();
    // Clean name: capitalize nicely instead of screaming uppercase
    // E.g. "НЕцитрусовый сет для него" -> "Нецитрусовый сет"
    let cleanTitle = rawName
      .replace(/\s*\((для\s+нее|для\s+него|унисекс)\)\s*/gi, '')
      .replace(/\s+для\s+(нее|него)\s*$/gi, '')
      .trim();

    // Format clean first letter uppercase, rest normal case if not brand name
    if (cleanTitle.toLowerCase().startsWith('нецитрусовый')) {
      cleanTitle = 'Нецитрусовый сет';
    } else if (cleanTitle.toLowerCase().startsWith('самые «вкусные»')) {
      cleanTitle = 'Самые «вкусные» ароматы';
    } else if (cleanTitle.toLowerCase().startsWith('стойко, громко, ярко')) {
      cleanTitle = 'Стойко, громко, ярко';
    } else if (cleanTitle.toLowerCase().startsWith('знакомство с брендом')) {
      // Keep brand as is e.g. "Знакомство с M.INT" or "Знакомство с Rudross"
      cleanTitle = cleanTitle.replace(/знакомство с брендом/i, 'Знакомство с');
    }

    const normalizedGenderLabel = box.gender === 'men' ? 'Для мужчины' : (box.gender === 'women' ? 'Для женщины' : 'Унисекс');
    const genderLabel = normalizedGenderLabel.toUpperCase();
    const kicker = `АРОМАБОКС · ${genderLabel}`;
    const subtitle = box.shortSubtitle || '';

    return `
      <div class="aroma-box-card" id="card-${escapeHtml(box.id)}" data-box-id="${escapeHtml(box.id)}" role="button" tabindex="0">
        <div class="aroma-box-img-wrap">
          <img src="${escapeHtml(boxImg)}" alt="${escapeHtml(box.name)}" style="object-position: ${objPos};" ${idx < 4 ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" onerror="this.onerror=null;this.src='${escapeHtml(boxFallbackImg)}';">
          
          <div class="aroma-box-badges-overlay">
            ${box.badge ? `<span class="aroma-pill-badge pill-hit">${escapeHtml(box.badge)}</span>` : ''}
            ${discountPct ? `<span class="aroma-pill-badge pill-discount">-${discountPct}%</span>` : ''}
          </div>

          <button type="button" class="aroma-card-fav-btn ${isFav ? 'active' : ''}" data-box-id="${escapeHtml(box.id)}" aria-label="В избранное">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="${isFav ? '#812020' : 'none'}" stroke="${isFav ? '#812020' : '#4A4543'}" stroke-width="1.8">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
            </svg>
          </button>
        </div>

        <div class="aroma-box-content">
          <span class="aroma-box-kicker">${escapeHtml(kicker)}</span>
          <h3 class="aroma-box-title" title="${escapeHtml(box.name)}">${escapeHtml(cleanTitle)}</h3>
          ${subtitle ? `<p class="aroma-box-desc">${escapeHtml(subtitle)}</p>` : ''}
          <div class="aroma-box-price-row">
            <span class="aroma-price-prefix">от</span>
            <span class="aroma-price-current">${formatPrice(minPrice)}</span>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Attach card click handlers (open modal) and heart toggle
  displayBoxes.forEach(box => {
    const cardEl = document.getElementById(`card-${box.id}`);
    if (!cardEl) return;

    cardEl.addEventListener('click', (e) => {
      // If heart button was clicked, don't open modal
      if (e.target.closest('.aroma-card-fav-btn')) {
        return;
      }
      openProductModal(box.id);
      playChime(520);
    });

    cardEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        if (!e.target.closest('.aroma-card-fav-btn')) {
          e.preventDefault();
          openProductModal(box.id);
          playChime(520);
        }
      }
    });

    const favBtn = cardEl.querySelector('.aroma-card-fav-btn');
    if (favBtn) {
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleWishlist(box.id, e);
      });
    }
  });

  attachProductCardObservers();
}

window.toggleAromaBoxesExpanded = function() {
  renderAromaBoxes();
};

window.setAromaBoxGenderFilter = function(gender) {
  currentBoxGender = gender;
  aromaBoxesExpanded = true;
  const filterBtns = document.querySelectorAll('.box-filter-bar .box-filter-btn');
  filterBtns.forEach(btn => {
    btn.classList.toggle('active', (btn.dataset.boxGender || 'all') === gender);
  });
  renderAromaBoxes();
  playChime(520);
};

function getMinPrice(item) {
  if (item.price) return item.price;
  if (item.prices) {
    const vals = Object.values(item.prices);
    return Math.min(...vals);
  }
  return 0;
}

function getDefaultVolume(item) {
  if (item.prices) {
    if (item.prices['3ml']) return '3ml';
    if (item.prices['5ml']) return '5ml';
    return Object.keys(item.prices)[0];
  }
  return 'standard';
}

function getScentLifestyleMeta(item) {
  if (!item) return { season: 'Круглый год', seasonIcon: '🌸', timeOfDay: 'День & Вечер', timeIcon: '✨', mood: 'Изысканный нишевый стиль' };

  const family = (item.notesFamily || '').toLowerCase();
  const desc = (item.description || '').toLowerCase();
  const name = (item.name || '').toLowerCase();
  const text = family + ' ' + desc + ' ' + name;

  let season = 'Круглый год';
  let seasonIcon = '🌸';
  let timeOfDay = 'День & Вечер';
  let timeIcon = '✨';
  let mood = 'Изысканный нишевый стиль';

  if (family.includes('citrus') || text.includes('цитрус') || text.includes('бергамот') || text.includes('лимон') || text.includes('морск') || text.includes('акватич') || family.includes('fresh') || text.includes('свеж') || text.includes('лайм') || text.includes('мята') || text.includes('грейпфрут')) {
    season = 'Весна — Лето';
    seasonIcon = '☀️';
    timeOfDay = 'Идеально на день';
    timeIcon = '☀️';
    mood = 'Освежающий, энергичный, искрящийся';
  } else if (family.includes('oriental') || family.includes('gourmand') || text.includes('восток') || text.includes('ваниль') || text.includes('табак') || text.includes('кожа') || text.includes('уд') || text.includes('прян') || text.includes('смол') || text.includes('шоколад') || text.includes('кофе') || text.includes('амбр') || text.includes('вишн')) {
    season = 'Осень — Зима';
    seasonIcon = '🍂';
    timeOfDay = 'Вечер / Особый случай';
    timeIcon = '🌙';
    mood = 'Глубокий, согревающий, статусный';
  } else if (family.includes('floral') || text.includes('цвет') || text.includes('роза') || text.includes('пион') || text.includes('жасмин') || text.includes('тубероз') || text.includes('ландыш') || text.includes('ирис')) {
    season = 'Весна — Осень';
    seasonIcon = '🌿';
    timeOfDay = 'День & Романтический вечер';
    timeIcon = '✨';
    mood = 'Утонченный, женственный, летящий';
  } else if (family.includes('woody') || text.includes('древ') || text.includes('кедр') || text.includes('сандал') || text.includes('ветивер') || text.includes('пачули') || text.includes('мускус')) {
    season = 'Круглый год';
    seasonIcon = '🌲';
    timeOfDay = 'Деловой день & Вечер';
    timeIcon = '💼';
    mood = 'Благородный, сдержанный, стойкий';
  }

  const explicitSeason = (item.season || (item.metrics && item.metrics.season) || '').trim();
  if (explicitSeason) {
    season = explicitSeason;
    const preset = SEASON_PRESET_META[explicitSeason];
    if (preset) {
      seasonIcon = preset.seasonIcon;
      timeOfDay = preset.timeOfDay;
      timeIcon = preset.timeIcon;
    }
  }
  const explicitSeasonIcon = item.seasonIcon || (item.metrics && item.metrics.seasonIcon);
  if (explicitSeasonIcon) seasonIcon = explicitSeasonIcon;
  const explicitTime = item.timeOfDay || (item.metrics && item.metrics.timeOfDay);
  if (explicitTime) timeOfDay = explicitTime;
  const explicitTimeIcon = item.timeIcon || (item.metrics && item.metrics.timeIcon);
  if (explicitTimeIcon) timeIcon = explicitTimeIcon;
  const explicitMood = item.mood || (item.metrics && item.metrics.vibe);
  if (explicitMood) mood = explicitMood;

  return { season, seasonIcon, timeOfDay, timeIcon, mood };
}

function createProductCardHtml(item) {
  const currentVol = selectedVolumes[item.id] || getDefaultVolume(item);
  const currentPrice = item.prices ? item.prices[currentVol] : item.price;
  const isAromaBox = item.category === 'box';
  const lifestyle = getScentLifestyleMeta(item);
  const imgUrl = resolveSafeMediaUrl(item.image);
  const objPos = escapeHtml(item.objectPosition || 'center center');

  let volumeSelectorHtml = '';
  if (item.prices) {
    volumeSelectorHtml = `
      <div class="volume-selector">
        ${Object.keys(item.prices).map(v => `
          <button class="volume-btn vol-btn-${escapeHtml(item.id)} ${v === currentVol ? 'active' : ''}" data-vol="${escapeHtml(v)}">
            ${v === 'bottle' ? escapeHtml(item.bottleSize || 'Флакон') : escapeHtml(v)}
          </button>
        `).join('')}
      </div>
    `;
  }

  const seasonPillHtml = (!isAromaBox) ? `
    <div class="card-season-pill" title="Рекомендуемый сезон и время суток">
      <span class="csp-icon">${escapeHtml(lifestyle.seasonIcon)}</span>
      <span>${escapeHtml(lifestyle.season)}</span>
      <span class="csp-time">${escapeHtml(lifestyle.timeOfDay)}</span>
    </div>
  ` : '';

  const isFav = (typeof getWishlist === 'function') ? getWishlist().includes(item.id) : false;
  const isAnalog = item.category === 'analog';

  return `
    <div class="perfume-card${isAnalog ? ' perfume-card--analog' : ''}" id="card-${escapeHtml(item.id)}" data-perfume-id="${escapeHtml(item.id)}">
      ${(item.badge && !/наличи/i.test(item.badge)) ? `<span class="card-badge">${escapeHtml(item.badge)}</span>` : ''}
      <button type="button" class="perfume-fav-btn ${isFav ? 'active' : ''}" data-perfume-id="${escapeHtml(item.id)}" aria-label="${isFav ? 'Удалить из избранного' : 'Добавить в избранное'}" title="${isFav ? 'Удалить из избранного' : 'В избранное'}">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="${isFav ? '#812020' : 'none'}" stroke="${isFav ? '#812020' : '#4A4543'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
        </svg>
      </button>
      <div class="card-img-wrap trigger-modal-${escapeHtml(item.id)}">
        <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.name)}" style="object-position: ${objPos};" decoding="async" onerror="this.onerror=null;this.src='assets/images/noroot.png';">
      </div>
      <div class="card-brand">${escapeHtml(item.brand || 'VOLODIUM PARFUM')}</div>
      <h3 class="card-title trigger-modal-${escapeHtml(item.id)}">${escapeHtml(item.name)}</h3>
      ${seasonPillHtml}
      <p class="card-subtitle">${escapeHtml(item.subtitle || item.description)}</p>
      
      ${volumeSelectorHtml}

      <div class="card-footer">
        <div class="price-wrap">
          <div class="price-current" id="price-${escapeHtml(item.id)}">${formatPrice(currentPrice)}</div>
          <div class="price-unit">${currentVol === 'bottle' ? 'оригинальный флакон' : (item.category === 'box' ? 'набор миниатюр' : 'отливант ' + escapeHtml(currentVol))}</div>
        </div>
        <div class="card-actions-row">
          <button class="btn-details trigger-modal-${escapeHtml(item.id)}" title="Пирамида нот и подробности">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </button>
          <button class="btn-add-cart add-cart-${escapeHtml(item.id)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 0 1-8 0"/>
            </svg>
            В корзину
          </button>
        </div>
      </div>
    </div>
  `;
}

function updateCardPrice(itemId, vol) {
  const allItems = [...PERFUMES_DATA, ...AROMA_BOXES_DATA];
  const item = allItems.find(p => p.id === itemId);
  if (!item || !item.prices) return;

  const priceEl = document.getElementById(`price-${itemId}`);
  if (priceEl && item.prices[vol]) {
    priceEl.textContent = formatPrice(item.prices[vol]);
  }

  const oldPriceEl = document.getElementById(`old-price-${itemId}`);
  if (oldPriceEl) {
    if (item.oldPrices && item.oldPrices[vol]) {
      oldPriceEl.textContent = formatPrice(item.oldPrices[vol]);
      oldPriceEl.style.display = 'inline';
    } else {
      oldPriceEl.style.display = 'none';
    }
  }

  const sprayHintEl = document.getElementById(`spray-hint-${itemId}`);
  const sprayHints = {
    '3ml': '~45 распылений на флакон (225 всего)',
    '5ml': '~75 распылений на флакон (375 всего)',
    '10ml': '~150 распылений на флакон (750 всего)'
  };
  if (sprayHintEl && sprayHints[vol]) {
    sprayHintEl.textContent = sprayHints[vol];
  }

  const card = document.getElementById(`card-${itemId}`);
  if (card) {
    const volBtns = card.querySelectorAll(`.vol-btn-${itemId}`);
    volBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.vol === vol);
    });
  }
}

/* Format Editorial Perfume Description (Bold olfactory notes headings & light narrative) */
function formatPerfumeDescription(desc) {
  if (!desc) return '';
  const escaped = escapeHtml(desc);
  const formatted = escaped.replace(
    /(^|\n)(Верхние\s+ноты(?:\s*\([^)]+\))?|Верхняя\s+нота|Средние\s+ноты(?:\s*\([^)]+\))?|Ноты\s+сердца(?:\s*\([^)]+\))?|Нота\s+сердца|Базовые\s+ноты(?:\s*\([^)]+\))?|Базовая\s+нота|Базовая\s+основа|База|Сердце|Основные\s+ноты|Пирамида\s+нот|Ноты\s+аромата|Категория\s+ароматов|Группа\s+ароматов|Семейство(?:\s+ароматов)?|Стойкость(?:\s+и\s+шлейф)?|Шлейф|Концентрация|Для\s+кого(?:\s+и\s+когда)?|Для\s+каких\s+случаев(?:\s+подойд[её]т)?|Когда\s+и\s+где\s+носить|Сезонность|Сезон|Концепция|Звучание|Характер|Образ|Аромат)(:)/g,
    '$1<strong class="desc-note-heading">$2$3</strong>'
  );

  const paragraphs = formatted
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => `<p class="modal-desc-p">${p.replace(/\n/g, '<br>')}</p>`);

  return `<div class="modal-editorial-desc">${paragraphs.join('')}</div>`;
}

/* ==========================================================================
   3. Olfactory Pyramid & Product Details Modal
   ========================================================================== */
function getAllStorefrontItems() {
  const p = (typeof PERFUMES_DATA !== 'undefined' && Array.isArray(PERFUMES_DATA)) ? PERFUMES_DATA : [];
  const b = (typeof AROMA_BOXES_DATA !== 'undefined' && Array.isArray(AROMA_BOXES_DATA)) ? AROMA_BOXES_DATA : [];
  const s = (typeof SECRET_BOXES_DATA !== 'undefined' && Array.isArray(SECRET_BOXES_DATA)) ? SECRET_BOXES_DATA : [];
  return [...p, ...b, ...s];
}

function findStorefrontItem(query) {
  if (!query) return null;
  const raw = String(query).trim();
  if (!raw) return null;

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw).trim();
  } catch (_) {}

  const allItems = getAllStorefrontItems();
  const cleanQuery = decoded.toLowerCase();

  // 1. Exact match on id (case-insensitive)
  let match = allItems.find(item => item.id && item.id.toLowerCase() === cleanQuery);
  if (match) return match;

  // 2. Match with or without 'vp-' prefix
  if (cleanQuery.startsWith('vp-')) {
    const noPrefix = cleanQuery.slice(3);
    match = allItems.find(item => String(item.uid) === noPrefix || (item.id && item.id.toLowerCase().replace(/^vp-/, '') === noPrefix));
    if (match) return match;
  } else {
    const withVp = 'vp-' + cleanQuery;
    match = allItems.find(item => item.id && item.id.toLowerCase() === withVp);
    if (match) return match;
  }

  // 3. Match on numeric uid ONLY when cleanQuery consists of digits (or vp-digits)
  const isAllDigits = /^\d+$/.test(cleanQuery.replace(/^vp-/, ''));
  if (isAllDigits) {
    const queryDigits = cleanQuery.replace(/\D/g, '');
    match = allItems.find(item => {
      const itemUidStr = String(item.uid || '');
      const itemIdDigits = (item.id || '').replace(/\D/g, '');
      return itemUidStr === queryDigits || (itemIdDigits.length >= 6 && itemIdDigits === queryDigits);
    });
    if (match) return match;
  }

  // 4. Match on box id with or without 'box-' prefix
  if (cleanQuery.startsWith('box-')) {
    const noBox = cleanQuery.slice(4);
    match = allItems.find(item => item.category === 'box' && item.id && item.id.toLowerCase().replace(/^box-/, '') === noBox);
    if (match) return match;
  } else {
    const withBox = 'box-' + cleanQuery;
    match = allItems.find(item => item.category === 'box' && item.id && item.id.toLowerCase() === withBox);
    if (match) return match;
  }

  // 5. Match by exact name, fullTitle, or URL slug
  match = allItems.find(item => {
    if (item.name && item.name.toLowerCase() === cleanQuery) return true;
    if (item.fullTitle && item.fullTitle.toLowerCase() === cleanQuery) return true;
    if (item.brand && item.name && (item.brand + ' ' + item.name).toLowerCase() === cleanQuery) return true;
    if (item.brand && item.name && (item.brand + '-' + item.name).toLowerCase().replace(/\s+/g, '-') === cleanQuery) return true;
    if (item.url) {
      const urlLower = item.url.toLowerCase();
      const lastSlug = urlLower.split('/').pop().replace(/\.html$/, '');
      if (lastSlug === cleanQuery || lastSlug.endsWith('-' + cleanQuery)) return true;
    }
    return false;
  });

  return match || null;
}

function buildProductUrl(item) {
  if (!item || !item.id) return (window.location && window.location.href) || '';
  const isBox = item.category === 'box';
  const paramKey = isBox ? 'box' : 'scent';
  const paramVal = encodeURIComponent(item.id);

  const loc = (typeof window !== 'undefined' && window.location) ? window.location : { origin: '', pathname: '' };
  const origin = loc.origin || '';
  const pathname = loc.pathname || '';
  const currentIsCatalog = pathname.endsWith('catalog.html') || pathname.endsWith('catalog');
  const currentIsBoxes = pathname.endsWith('boxes.html') || pathname.endsWith('boxes');

  let targetPath = pathname;
  if (!currentIsCatalog && !currentIsBoxes) {
    targetPath = isBox ? '/boxes.html' : '/catalog.html';
  } else if (isBox && currentIsCatalog) {
    targetPath = '/boxes.html';
  } else if (!isBox && currentIsBoxes) {
    targetPath = '/catalog.html';
  }

  const cleanPath = targetPath.startsWith('/') ? targetPath : '/' + targetPath;
  return origin + cleanPath + '?' + paramKey + '=' + paramVal;
}

window.findStorefrontItem = findStorefrontItem;
window.buildProductUrl = buildProductUrl;

let _modalPushedByClick = false;

function getUpdatedProductUrl(item, isOpening) {
  const loc = (typeof window !== 'undefined' && window.location) ? window.location : { pathname: '/catalog.html', search: '', hash: '' };
  const pathname = loc.pathname || '/catalog.html';
  const search = loc.search || '';
  const hash = loc.hash || '';

  // Parse search params preserving existing (e.g. category=women)
  const params = [];
  if (search && search.length > 1) {
    const pairs = search.slice(1).split('&');
    for (let i = 0; i < pairs.length; i++) {
      if (!pairs[i]) continue;
      const keyVal = pairs[i].split('=');
      const k = decodeURIComponent(keyVal[0]);
      const v = keyVal.length > 1 ? decodeURIComponent(keyVal[1]) : '';
      if (!['scent', 'box', 'item', 'id', 'p'].includes(k.toLowerCase())) {
        params.push(encodeURIComponent(k) + (v ? ('=' + encodeURIComponent(v)) : ''));
      }
    }
  }

  if (isOpening && item) {
    const queryKey = item.category === 'box' ? 'box' : 'scent';
    params.push(queryKey + '=' + encodeURIComponent(item.id));
  }

  let cleanHash = hash;
  if (cleanHash.startsWith('#scent=') || cleanHash.startsWith('#box=') || cleanHash.startsWith('#item=')) {
    cleanHash = '';
  }

  const newSearch = params.length > 0 ? ('?' + params.join('&')) : '';
  return pathname + newSearch + cleanHash;
}

function syncModalAddressBar(item, isOpening) {
  if (typeof window === 'undefined' || !window.history) return;
  if (!window._defaultPageTitle) {
    window._defaultPageTitle = document.title || 'VOLODIUM PARFUM';
  }

  if (isOpening && item) {
    const newUrl = getUpdatedProductUrl(item, true);
    const itemTitle = (item.brand ? (item.brand + ' — ') : '') + item.name + ' | VOLODIUM PARFUM';
    try {
      window.history.pushState({ modalOpen: true, itemId: item.id }, '', newUrl);
      document.title = itemTitle;
      _modalPushedByClick = true;
    } catch (_) {}
  } else {
    const cleanUrl = getUpdatedProductUrl(null, false);
    try {
      window.history.replaceState({ modalOpen: false }, '', cleanUrl);
      if (window._defaultPageTitle) {
        document.title = window._defaultPageTitle;
      }
    } catch (_) {}
    _modalPushedByClick = false;
  }
}

let _deepLinkHandlerAttached = false;
function initProductDeepLinking() {
  if (typeof window === 'undefined') return;

  function checkAndOpenDeepLink() {
    let targetQuery = null;

    // 1. Check query parameters (?scent=, ?box=, ?item=, ?id=, ?p=)
    try {
      if (window.location && window.location.search) {
        const search = window.location.search;
        const scentMatch = search.match(/[?&]scent=([^&#]+)/i);
        const boxMatch = search.match(/[?&]box=([^&#]+)/i);
        const itemMatch = search.match(/[?&]item=([^&#]+)/i);
        const idMatch = search.match(/[?&]id=([^&#]+)/i);
        const pMatch = search.match(/[?&]p=([^&#]+)/i);

        if (scentMatch) targetQuery = scentMatch[1];
        else if (boxMatch) targetQuery = boxMatch[1];
        else if (itemMatch) targetQuery = itemMatch[1];
        else if (idMatch) targetQuery = idMatch[1];
        else if (pMatch) targetQuery = pMatch[1];
      }
    } catch (_) {}

    // 2. Check hash fallback (#scent=, #box=, #item=)
    if (!targetQuery && window.location && window.location.hash) {
      const hash = window.location.hash;
      const hashScentMatch = hash.match(/#scent=([^&]+)/i);
      const hashBoxMatch = hash.match(/#box=([^&]+)/i);
      const hashItemMatch = hash.match(/#item=([^&]+)/i);
      if (hashScentMatch) targetQuery = hashScentMatch[1];
      else if (hashBoxMatch) targetQuery = hashBoxMatch[1];
      else if (hashItemMatch) targetQuery = hashItemMatch[1];
    }

    if (targetQuery) {
      const item = findStorefrontItem(targetQuery);
      if (item) {
        openProductModal(item.id, false);
        const itemUrl = getUpdatedProductUrl(item, true);
        const itemTitle = (item.brand ? (item.brand + ' — ') : '') + item.name + ' | VOLODIUM PARFUM';
        try {
          window.history.replaceState({ modalOpen: true, itemId: item.id }, '', itemUrl);
          document.title = itemTitle;
        } catch (_) {}
        return true;
      }
    }
    return false;
  }

  checkAndOpenDeepLink();

  if (!_deepLinkHandlerAttached && typeof window.addEventListener === 'function') {
    _deepLinkHandlerAttached = true;
    window.addEventListener('hashchange', checkAndOpenDeepLink);
  }
}

window.initProductDeepLinking = initProductDeepLinking;

function openProductModal(itemId, updateUrl = true) {
  const item = findStorefrontItem(itemId);
  if (!item) return;

  const modalBackdrop = document.getElementById('productModalBackdrop');
  const modalContent = document.getElementById('productModalContent');
  if (!modalBackdrop || !modalContent) return;

  if (updateUrl) {
    syncModalAddressBar(item, true);
  }

  // Custom dedicated modal layout for Aromaboxes
  if (item.category === 'box') {
    const availableVols = item.prices ? Object.keys(item.prices) : ['3ml'];
    let activeModalVol = selectedVolumes[item.id] || availableVols[0];
    const currentPrice = item.prices ? item.prices[activeModalVol] : 3240;
    const oldPrice = item.oldPrices ? item.oldPrices[activeModalVol] : null;

    const volLabels = {
      '3ml': '5 × 3 мл',
      '5ml': '5 × 5 мл',
      '10ml': '5 × 10 мл'
    };

    const sprayHints = {
      '3ml': '~45 распылений на флакон (225 всего)',
      '5ml': '~75 распылений на флакон (375 всего)',
      '10ml': '~150 распылений на флакон (750 всего)'
    };

    const modalBoxImg = resolveSafeMediaUrl(item.image);
    const modalBoxFallback = resolveSafeMediaUrl(item.cdnImage || item.image);
    const modalObjPos = escapeHtml(item.objectPosition || 'center center');
    const compCount = Array.isArray(item.perfumes) && item.perfumes.length ? item.perfumes.length : 5;
    const tgHandle = encodeURIComponent((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');

    modalContent.innerHTML = `
      <div class="modal-grid modal-box-layout">
        <div class="modal-img-col">
          <div class="modal-box-img-wrap">
            <img class="modal-main-img" src="${escapeHtml(modalBoxImg)}" alt="${escapeHtml(item.name)}" style="object-position: ${modalObjPos};" onerror="this.onerror=null;this.src='${escapeHtml(modalBoxFallback)}';">
          </div>
          <div class="modal-guarantee-card">
            <div class="mg-head">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
              <span>100% гарантия подлинности</span>
            </div>
            <p>Все ароматы разливаются исключительно из оригинальных флаконов нишевых брендов в стерильные стеклянные атомайзеры с металлической помпой и герметичной крышкой.</p>
          </div>
        </div>

        <div class="modal-info-col">
          <div class="modal-box-badges">
            <span class="aroma-box-gender-badge gender-${escapeHtml(item.gender || 'unisex')}">${escapeHtml(item.genderLabel || 'Коллекция')}</span>
            <span class="modal-box-tag">Тематический сет • ${compCount} ароматов</span>
            ${item.badge ? `<span class="aroma-box-hit-badge-inline">${escapeHtml(item.badge)}</span>` : ''}
          </div>

          <h2 class="modal-box-title">${escapeHtml(item.name)}</h2>
          <p class="modal-box-subtitle">${escapeHtml(item.shortSubtitle || '')}</p>

          <div class="modal-box-description-block">
            <h4 class="mbd-heading">Концепция сета:</h4>
            <p class="mbd-text">${escapeHtml(item.fullDescription || item.description || '')}</p>
          </div>

          <div class="modal-box-perfumes-block">
            <h4 class="mbp-heading">
              <span style="color:var(--bordo-primary);">✦</span>
              <span>В наборе ${compCount} оригинальных композиций:</span>
            </h4>
            <div class="modal-box-perfumes-grid">
              ${(item.perfumes || []).map((perfume, idx) => {
                const parts = String(perfume).split('—');
                const brand = parts[0]?.trim() || '';
                const pName = parts[1]?.trim() || perfume;
                return `
                  <div class="mbp-card">
                    <span class="mbp-num">0${idx + 1}</span>
                    <div class="mbp-details">
                      <strong class="mbp-brand">${escapeHtml(brand)}</strong>
                      <span class="mbp-name">${escapeHtml(pName)}</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="modal-box-vol-block">
            <div class="mbv-header">
              <label class="mbv-label">Выберите объем атомайзеров:</label>
              <span class="mbv-hint" id="modalBoxSprayHint">${escapeHtml(sprayHints[activeModalVol] || '')}</span>
            </div>
            <div class="volume-selector" id="modalBoxVolumeSelector">
              ${availableVols.map(v => `
                <button type="button" class="volume-btn modal-vol-btn ${v === activeModalVol ? 'active' : ''}" data-vol="${escapeHtml(v)}">
                  ${escapeHtml(volLabels[v] || v)}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="modal-footer-cta">
            <div class="modal-price-wrap">
              <div class="modal-price-row">
                <span class="price-old" id="modalBoxOldPrice" style="${oldPrice ? '' : 'display:none;'}">${oldPrice ? formatPrice(oldPrice) : ''}</span>
                <div class="modal-price-val" id="modalBoxPrice">${formatPrice(currentPrice)}</div>
              </div>
              <div class="modal-price-sub">за комплект из ${compCount} флаконов в подарочном боксе</div>
            </div>

            <button type="button" class="btn-primary modal-cta-btn" id="modalAddToCartBtn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
              <span>В корзину</span>
            </button>
          </div>

          <div class="modal-concierge-row">
            <a href="https://t.me/${tgHandle}?text=${encodeURIComponent('Здравствуйте, Владимир! Подскажите, пожалуйста, стоимость: ' + item.name)}" 
               target="_blank" 
               rel="noopener noreferrer" 
               class="btn-ask-vladimir"
               title="Узнать стоимость флакона в Telegram">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.943z"/>
              </svg>
              <span>Узнать стоимость флакона</span>
            </a>
          </div>
        </div>
      </div>
    `;

    // Wire up modal volume buttons
    const modalVolBtns = modalContent.querySelectorAll('.modal-vol-btn');
    modalVolBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modalVolBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeModalVol = btn.dataset.vol;
        selectedVolumes[item.id] = activeModalVol;
        updateCardPrice(item.id, activeModalVol);

        const price = item.prices[activeModalVol];
        const oldP = item.oldPrices ? item.oldPrices[activeModalVol] : null;

        const pEl = document.getElementById('modalBoxPrice');
        if (pEl) pEl.textContent = formatPrice(price);

        const oldPEl = document.getElementById('modalBoxOldPrice');
        if (oldPEl) {
          if (oldP) {
            oldPEl.textContent = formatPrice(oldP);
            oldPEl.style.display = 'inline';
          } else {
            oldPEl.style.display = 'none';
          }
        }

        const hintEl = document.getElementById('modalBoxSprayHint');
        if (hintEl && sprayHints[activeModalVol]) {
          hintEl.textContent = sprayHints[activeModalVol];
        }

        playChime(440);
      });
    });

    document.getElementById('modalAddToCartBtn').addEventListener('click', () => {
      addItemToCart(item, activeModalVol);
      closeProductModal();
      playChime(660);
    });

    modalBackdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
    return;
  }

  const currentVol = selectedVolumes[item.id] || getDefaultVolume(item);
  const currentPrice = item.prices ? item.prices[currentVol] : item.price;

  // Volume choices in modal
  let volumeOptionsHtml = '';
  if (item.prices) {
    volumeOptionsHtml = `
      <div style="margin-bottom: 1.5rem;">
        <label style="font-size: 0.85rem; color: var(--text-muted); display: block; margin-bottom: 0.5rem;">Выберите объем:</label>
        <div class="volume-selector" id="modalVolumeSelector">
          ${Object.keys(item.prices).map(v => `
            <button class="volume-btn modal-vol-btn ${v === currentVol ? 'active' : ''}" data-vol="${escapeHtml(v)}">
              ${escapeHtml(v === 'bottle' ? (item.bottleSize || 'Флакон') : v)}
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Unified Haute Parfumerie Olfactory Presentation (Clean, artisanal, no AI-dashboard clutter)
  const lifestyle = getScentLifestyleMeta(item);
  const normalizeNotes = (val) => {
    if (Array.isArray(val)) return val.map(x => String(x || '').trim()).filter(Boolean);
    if (typeof val === 'string') return val.split(/[·,;|\n]+/).map(x => x.trim()).filter(Boolean);
    return [];
  };
  let olfactoryProfileHtml = '';
  if (item.pyramid && typeof item.pyramid === 'object') {
    const topStr = normalizeNotes(item.pyramid.top).map(escapeHtml).join(' · ') || '—';
    const heartStr = normalizeNotes(item.pyramid.heart).map(escapeHtml).join(' · ') || '—';
    const baseStr = normalizeNotes(item.pyramid.base).map(escapeHtml).join(' · ') || '—';
    olfactoryProfileHtml = `
      <div class="scent-olfactory-card">
        <div class="soc-header">
          <div class="soc-header-left">
            <span class="soc-crest">✦</span>
            <span class="soc-title">Ольфакторная композиция</span>
          </div>
          <span class="soc-vibe">${escapeHtml(item.metrics?.vibe || lifestyle.mood || 'Нишевый ольфакторный профиль')}</span>
        </div>

        <div class="soc-notes-list">
          <div class="soc-note-item">
            <span class="soc-phase">Верхние ноты</span>
            <span class="soc-notes">${topStr}</span>
          </div>
          <div class="soc-note-item heart">
            <span class="soc-phase">Ноты сердца</span>
            <span class="soc-notes">${heartStr}</span>
          </div>
          <div class="soc-note-item base">
            <span class="soc-phase">Шлейф и база</span>
            <span class="soc-notes">${baseStr}</span>
          </div>
        </div>

        <div class="soc-meta-strip">
          <div class="soc-meta-col">
            <span class="soc-meta-k">Сезон</span>
            <span class="soc-meta-v">${escapeHtml(lifestyle.seasonIcon)} ${escapeHtml(lifestyle.season)}</span>
          </div>
          <div class="soc-meta-sep"></div>
          <div class="soc-meta-col">
            <span class="soc-meta-k">Время</span>
            <span class="soc-meta-v">${escapeHtml(lifestyle.timeIcon)} ${escapeHtml(lifestyle.timeOfDay)}</span>
          </div>
          <div class="soc-meta-sep"></div>
          <div class="soc-meta-col">
            <span class="soc-meta-k">Стойкость</span>
            <span class="soc-meta-v">${escapeHtml(item.metrics?.longevity || 'До 12 часов')}</span>
          </div>
          <div class="soc-meta-sep"></div>
          <div class="soc-meta-col">
            <span class="soc-meta-k">Шлейф</span>
            <span class="soc-meta-v">${escapeHtml(item.metrics?.sillage || 'Выразительный')}</span>
          </div>
        </div>
      </div>
    `;
  }

  const safeImgUrl = resolveSafeMediaUrl(item.image, 'assets/images/noroot.png');
  const safeObjPos = escapeHtml(item.objectPosition || 'center center');
  const tgHandle = encodeURIComponent((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');

  modalContent.innerHTML = `
    <div class="modal-grid">
      <div class="modal-img-col">
        <img class="modal-main-img${item.category === 'analog' ? ' modal-main-img--analog' : ''}" src="${escapeHtml(safeImgUrl)}" alt="${escapeHtml(item.name)}" style="object-position: ${safeObjPos};" onerror="this.onerror=null;this.src='assets/images/noroot.png';">
        <div style="background: #FFFFFF; border: 1px solid rgba(0, 0, 0, 0.08); border-radius: var(--radius-sm); padding: 1rem; font-size: 0.8rem; color: var(--text-muted);">
          <div style="color: #111216; font-weight: 600; margin-bottom: 0.25rem;">Гарантия оригинальности</div>
          100% оригинальный парфюм из официального флакона бренда. Разливается в стерильные стеклянные атомайзеры с металлической помпой.
        </div>
      </div>
      <div class="modal-info-col">
        <div class="card-brand">${escapeHtml(item.brand || 'VOLODIUM PARFUM')}</div>
        <h2 style="font-family: var(--font-serif); font-size: 2.2rem; font-weight: 600; color: #111216; margin-bottom: 0.4rem;">${escapeHtml(item.name)}</h2>
        <p style="color: var(--gold-primary); font-size: 0.95rem; margin-bottom: 1.25rem;">${escapeHtml(item.subtitle || '')}</p>
        
        ${formatPerfumeDescription(item.description)}

        ${olfactoryProfileHtml}
        ${volumeOptionsHtml}

        <div style="display: flex; align-items: center; justify-content: space-between; border-top: 1px solid var(--border-subtle); padding-top: 1.5rem; margin-top: 1.5rem; gap: 1rem;">
          <div style="min-width: 0; flex-shrink: 0;">
            <div style="font-family: var(--font-serif); font-size: 1.9rem; font-weight: 700; color: #111216; white-space: nowrap;" id="modalPrice">
              ${formatPrice(currentPrice)}
            </div>
            <div style="font-size: 0.8rem; color: var(--text-dim); white-space: nowrap;" id="modalVolLabel">
              ${escapeHtml(currentVol === 'bottle' ? 'полноразмерный флакон' : 'отливант ' + currentVol)}
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 0.6rem;">
            <button type="button" class="modal-fav-btn ${((typeof getWishlist === 'function') && getWishlist().includes(item.id)) ? 'active' : ''}" id="modalFavBtn" data-perfume-id="${escapeHtml(item.id)}" aria-label="В избранное" title="В избранное">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="${((typeof getWishlist === 'function') && getWishlist().includes(item.id)) ? '#812020' : 'none'}" stroke="${((typeof getWishlist === 'function') && getWishlist().includes(item.id)) ? '#812020' : '#4A4543'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
            </button>
            <button class="btn-primary" id="modalAddToCartBtn" style="padding: 0.9rem 1.6rem; white-space: nowrap;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <path d="M16 10a4 4 0 0 1-8 0"/>
              </svg>
              Добавить в корзину
            </button>
          </div>
        </div>

        <div class="modal-concierge-row">
          <a href="https://t.me/${tgHandle}?text=${encodeURIComponent('Здравствуйте, Владимир! Подскажите, пожалуйста, стоимость флакона: ' + (item.fullTitle || item.name))}" 
             target="_blank" 
             rel="noopener noreferrer" 
             class="btn-ask-vladimir"
             title="Узнать стоимость флакона в Telegram">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.943z"/>
            </svg>
            <span>Узнать стоимость флакона</span>
          </a>
        </div>
      </div>
    </div>
  `;

  // Attach modal volume switcher
  let activeModalVol = currentVol;
  const modalVolBtns = modalContent.querySelectorAll('.modal-vol-btn');
  modalVolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      modalVolBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeModalVol = btn.dataset.vol;
      selectedVolumes[item.id] = activeModalVol;
      updateCardPrice(item.id, activeModalVol);

      const price = item.prices[activeModalVol];
      document.getElementById('modalPrice').textContent = formatPrice(price);
      document.getElementById('modalVolLabel').textContent = activeModalVol === 'bottle' ? 'полноразмерный флакон' : 'отливант ' + activeModalVol;
      playChime(440);
    });
  });

  const modalFavBtn = document.getElementById('modalFavBtn');
  if (modalFavBtn) {
    modalFavBtn.addEventListener('click', (e) => {
      toggleWishlist(item.id, e);
      playChime(560);
    });
  }

  document.getElementById('modalAddToCartBtn').addEventListener('click', () => {
    addItemToCart(item, activeModalVol);
    closeProductModal();
    playChime(660);
  });

  modalBackdrop.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeProductModal(updateUrl = true) {
  const modalBackdrop = document.getElementById('productModalBackdrop');
  if (modalBackdrop) {
    modalBackdrop.classList.remove('active');
    document.body.style.overflow = '';
  }
  if (updateUrl) {
    syncModalAddressBar(null, false);
  }
}

// Handle browser Back / Forward buttons and mobile swipe gestures
window.addEventListener('popstate', (e) => {
  const modalBackdrop = document.getElementById('productModalBackdrop');
  const isModalActive = modalBackdrop && modalBackdrop.classList.contains('active');
  if (e.state && e.state.modalOpen && e.state.itemId) {
    openProductModal(e.state.itemId, false);
    const item = findStorefrontItem(e.state.itemId);
    if (item) {
      document.title = (item.brand ? (item.brand + ' — ') : '') + item.name + ' | VOLODIUM PARFUM';
    }
  } else if (isModalActive) {
    closeProductModal(false);
    if (window._defaultPageTitle) {
      document.title = window._defaultPageTitle;
    }
  }
});

// Share scent via Web Share API or Clipboard fallback
function shareScent(itemId) {
  const allItems = [...PERFUMES_DATA, ...AROMA_BOXES_DATA, ...(typeof SECRET_BOXES_DATA !== 'undefined' ? SECRET_BOXES_DATA : [])];
  const item = allItems.find(p => p.id === itemId);
  if (!item) return;

  const title = (item.brand ? `${item.brand} — ` : '') + item.name + ' в VOLODIUM PARFUM';
  const text = item.subtitle || item.description || 'Оригинальный нишевый аромат';
  const shareUrl = buildProductUrl(item);

  if (navigator.share) {
    navigator.share({
      title: title,
      text: `${title}\n${text}\n`,
      url: shareUrl
    }).catch((err) => {
      if (err.name !== 'AbortError') {
        copyShareFallback(shareUrl);
      }
    });
  } else {
    copyShareFallback(shareUrl);
  }
}

function copyShareFallback(url) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showShareCopiedNotification();
    }).catch(() => {
      prompt('Скопируйте ссылку на аромат:', url);
    });
  } else {
    prompt('Скопируйте ссылку на аромат:', url);
  }
}

function showShareCopiedNotification() {
  const btns = document.querySelectorAll('.btn-share-scent');
  btns.forEach(btn => {
    btn.classList.add('copied');
    const span = btn.querySelector('span');
    const origText = span ? span.textContent : '';
    if (span) span.textContent = 'Скопировано!';
    setTimeout(() => {
      btn.classList.remove('copied');
      if (span) span.textContent = origText || 'Поделиться';
    }, 2400);
  });
  if (typeof showToast === 'function') {
    showToast('Ссылка на аромат скопирована в буфер обмена');
  }
}

window.shareScent = shareScent;

// Modal close button & outside click
document.addEventListener('click', (e) => {
  if (e.target.matches('#productModalBackdrop') || e.target.closest('#btnModalClose')) {
    closeProductModal();
  }
  if (e.target.matches('#cartDrawerBackdrop') || e.target.closest('#btnCartClose')) {
    closeCart();
  }
  if (e.target.matches('#checkoutModalBackdrop') || e.target.closest('#btnCheckoutClose')) {
    closeCheckoutModal();
  }
});





/* ==========================================================================
   4. Shopping Cart & Checkout System
   ========================================================================== */
let cart = [];
let appliedPromo = null; // e.g. { code: 'СТАРТ', discountPercent: 10 }
let FREE_DELIVERY_THRESHOLD = 5000;
let MIN_ORDER_THRESHOLD = 0;

function findActivePromo(rawCode) {
  const normalized = String(rawCode || '').trim().toUpperCase();
  if (!normalized) return null;
  let promo = (Array.isArray(DYNAMIC_PROMO_CODES) ? DYNAMIC_PROMO_CODES : []).find(
    (p) => p && p.active !== false && String(p.code || '').trim().toUpperCase() === normalized
  ) || null;

  // Fallback and normalization for MAMA / МАМА gift promo code
  if (normalized === 'МАМА' || normalized === 'MAMA') {
    if (!promo) {
      promo = { code: normalized, discountPercent: 0, active: true, label: 'Дополнительный бокс в подарок' };
    } else {
      if (Number(promo.discountPercent) <= 1) {
        promo.discountPercent = 0;
      }
      if (!promo.label) {
        promo.label = 'Дополнительный бокс в подарок';
      }
    }
  }

  return promo;
}

window.resetOrderHistory = function() {
  try {
    localStorage.removeItem('vp_order_completed');
    localStorage.removeItem('vp_orders_count');
    if (typeof showToast === 'function') showToast('История заказов сброшена (промокод СТАРТ снова доступен)');
  } catch (e) {}
};
window.hasUserOrderedBefore = hasUserOrderedBefore;
window.markOrderCompleted = markOrderCompleted;

function getCheckoutMessengerMeta(messenger) {
  const ct = ACTIVE_CONTACTS || {};
  const tg = String(ct.telegramHandle || 'volodiumparfum').replace(/^@/, '').trim() || 'volodiumparfum';
  const waPhone = String(ct.whatsappPhone || '79094442617').replace(/\D/g, '') || '79094442617';
  const waDisp = String(ct.whatsappDisplay || '+7 909 444-26-17').trim();
  const vkUrlRaw = String(ct.vkUrl || 'https://vk.ru/volodya_v_v').trim();
  const vkUrl = /^https?:\/\//i.test(vkUrlRaw) ? vkUrlRaw : 'https://vk.ru/volodya_v_v';
  const vkDisp = String(ct.vkDisplay || 'vk.ru/volodya_v_v').trim();

  const map = {
    Telegram: {
      hint: `⚡ Быстрее всего: менеджер @${tg} ответит почти мгновенно, согласует состав и отправит трек СДЭК`,
      btnText: 'Отправить заказ в Telegram (Быстрее всего)',
      send: (orderText) => {
        const tgUrl = `https://t.me/${encodeURIComponent(tg)}?text=${encodeURIComponent(orderText)}`;
        window.open(tgUrl, '_blank', 'noopener,noreferrer');
        showToast('✦ Заказ сформирован! Перенаправляем в Telegram к менеджеру...', 6000);
      }
    },
    WhatsApp: {
      hint: `💬 Прямой чат с Владимиром в WhatsApp (${waDisp}) для согласования заказа`,
      btnText: `Отправить заказ в WhatsApp (${waDisp})`,
      send: (orderText) => {
        const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(orderText)}`;
        window.open(waUrl, '_blank', 'noopener,noreferrer');
        showToast('✦ Заказ сформирован! Открываем чат WhatsApp с Владимиром...', 6000);
      }
    },
    VK: {
      hint: `👤 Личные сообщения ВКонтакте (${vkDisp}). Владимир или менеджер ответит и оформит доставку`,
      btnText: `Отправить заказ во ВКонтакте (${vkDisp})`,
      send: (orderText) => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(orderText).catch(() => {});
        }
        window.open(vkUrl, '_blank', 'noopener,noreferrer');
        showToast(`✦ Текст заказа скопирован в буфер! Отправьте его в открывшемся профиле ВКонтакте (${vkDisp})`, 7000);
      }
    }
  };
  return map[messenger] || map.Telegram;
}

function initCart() {
  // Load from LocalStorage and sanitize
  try {
    const saved = localStorage.getItem('vp_cart');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        cart = parsed.filter(item => item && typeof item === 'object').map(item => {
          let resolvedName = item.name;
          if (!resolvedName || resolvedName === 'undefined' || resolvedName === 'null') {
            resolvedName = item.title || (item.level ? `Secret Box «${item.level}»` : 'Фирменный сет Volodium');
          }
          let resolvedVol = item.volume;
          if (!resolvedVol || resolvedVol === 'undefined' || resolvedVol === 'null') {
            resolvedVol = 'стандарт';
          }
          return {
            ...item,
            cartId: String(item.cartId || `${item.itemId || 'item'}__${resolvedVol}`),
            name: String(resolvedName),
            volume: String(resolvedVol),
            image: resolveSafeMediaUrl(item.image, 'assets/img/aromaboxes/real_box_open_kraft.jpg'),
            price: Number(item.price) || 4900,
            qty: Math.max(1, Number(item.qty) || 1)
          };
        });
      }
    }
  } catch (e) {
    cart = [];
  }

  const cartTriggers = document.querySelectorAll('.trigger-cart');
  cartTriggers.forEach(btn => {
    btn.addEventListener('click', () => {
      openCart();
      playChime(440);
    });
  });

  const itemsContainer = document.getElementById('cartItemsList');
  if (itemsContainer && !itemsContainer.dataset.delegated) {
    itemsContainer.dataset.delegated = '1';
    itemsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cart-action]');
      if (!btn) return;
      const action = btn.dataset.cartAction;
      const cid = btn.dataset.cartId;
      if (!cid) return;
      if (action === 'remove') {
        window.removeCartItem(cid);
      } else if (action === 'qty') {
        const delta = parseInt(btn.dataset.delta || '0', 10);
        if (delta) window.changeCartQty(cid, delta);
      }
    });
  }

  const promoBtn = document.getElementById('btnApplyPromo');
  if (promoBtn) {
    promoBtn.addEventListener('click', applyPromoCode);
  }

  const checkoutBtn = document.getElementById('btnCartCheckout');
  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (!cart || cart.length === 0) {
        showToast('Ваша парфюмерная корзина пуста');
        return;
      }
      openCheckoutModal();
    });
  }

  initCheckoutForm();
  updateCartBadge();
  renderCartDrawer();
  selectCartMessenger('Telegram');

  // Prevent background touch-scrolling through cart drawer on mobile Safari
  const drawerBackdrop = document.getElementById('cartDrawerBackdrop');
  if (drawerBackdrop) {
    drawerBackdrop.addEventListener('touchmove', (e) => {
      const scrollable = e.target.closest('.cart-body-scroll');
      if (!scrollable) {
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
  }

  // Messenger Selection in Cart Drawer: click selects preferred channel without navigating
  document.addEventListener('click', (e) => {
    const badge = e.target.closest('.ccs-badge');
    if (badge) {
      e.preventDefault();
      e.stopPropagation();
      let m = badge.getAttribute('data-messenger');
      if (!m) {
        if (badge.classList.contains('tg')) m = 'Telegram';
        else if (badge.classList.contains('wa')) m = 'WhatsApp';
        else if (badge.classList.contains('vk')) m = 'ВКонтакте';
      }
      if (m) {
        selectCartMessenger(m);
        if (typeof playChime === 'function') playChime(620);
      }
    }
  });
}

let _bodyScrollPos = 0;
let _isScrollLocked = false;

function lockBodyScroll() {
  if (_isScrollLocked) return;
  _bodyScrollPos = window.pageYOffset || document.documentElement.scrollTop || 0;
  document.body.style.position = 'fixed';
  document.body.style.top = `-${_bodyScrollPos}px`;
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';
  document.body.classList.add('cart-open');
  document.documentElement.classList.add('cart-open');
  _isScrollLocked = true;
}

function unlockBodyScroll() {
  if (!_isScrollLocked) return;
  const cartOpen = document.getElementById('cartDrawerBackdrop')?.classList.contains('active');
  const checkoutOpen = document.getElementById('checkoutModalBackdrop')?.classList.contains('active');
  const productModalOpen = document.getElementById('productModalBackdrop')?.classList.contains('active');
  const legalOpen = document.getElementById('legalModalBackdrop')?.classList.contains('active');
  const menuOpen = document.getElementById('volodiumMobileDrawer')?.classList.contains('active');
  if (cartOpen || checkoutOpen || productModalOpen || legalOpen || menuOpen) {
    return;
  }

  document.body.style.removeProperty('position');
  document.body.style.removeProperty('top');
  document.body.style.removeProperty('left');
  document.body.style.removeProperty('right');
  document.body.style.removeProperty('width');
  document.body.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('overflow');
  document.body.classList.remove('cart-open');
  document.documentElement.classList.remove('cart-open');
  window.scrollTo(0, _bodyScrollPos);
  _isScrollLocked = false;
}

let selectedOrderMessenger = 'Telegram';

function selectCartMessenger(channelName) {
  if (!channelName) return;
  selectedOrderMessenger = channelName;

  // Sync cart drawer badges (.ccs-badge)
  document.querySelectorAll('.ccs-badge').forEach(b => {
    let m = b.getAttribute('data-messenger') || '';
    if (!m) {
      if (b.classList.contains('tg')) m = 'Telegram';
      else if (b.classList.contains('wa')) m = 'WhatsApp';
      else if (b.classList.contains('vk')) m = 'ВКонтакте';
    }
    const isMatch = m.toLowerCase() === channelName.toLowerCase();
    b.classList.toggle('active', isMatch);
    b.setAttribute('aria-checked', isMatch ? 'true' : 'false');
  });

  // Sync cart drawer checkout button text
  const cartCheckoutBtn = document.getElementById('btnCartCheckout');
  if (cartCheckoutBtn) {
    const textSpan = cartCheckoutBtn.querySelector('span');
    if (textSpan) {
      const lower = channelName.toLowerCase();
      if (lower.includes('what')) {
        textSpan.textContent = 'Перейти к оформлению в WhatsApp';
      } else if (lower.includes('вк') || lower.includes('vk')) {
        textSpan.textContent = 'Перейти к оформлению во ВКонтакте';
      } else {
        textSpan.textContent = 'Перейти к оформлению в Telegram';
      }
    }
  }

  // Sync checkout modal buttons (.cms-btn)
  const messengerButtons = document.querySelectorAll('.cms-btn');
  messengerButtons.forEach(btn => {
    const m = btn.getAttribute('data-messenger') || '';
    const match = m.toLowerCase() === channelName.toLowerCase();
    btn.classList.toggle('active', match);
    btn.setAttribute('aria-checked', match ? 'true' : 'false');
  });

  const messengerHint = document.getElementById('checkoutMessengerHint');
  const submitBtnText = document.getElementById('btnCheckoutSubmitText');
  if (typeof getCheckoutMessengerMeta === 'function') {
    const cfg = getCheckoutMessengerMeta(channelName);
    if (messengerHint) messengerHint.textContent = cfg.hint;
    if (submitBtnText) submitBtnText.textContent = cfg.btnText;
  }
}
window.selectCartMessenger = selectCartMessenger;

function openCart() {
  const drawer = document.getElementById('cartDrawerBackdrop');
  if (drawer) {
    drawer.classList.add('active');
    lockBodyScroll();
    selectCartMessenger(selectedOrderMessenger);
    renderCartDrawer();
  }
}

function closeCart() {
  const drawer = document.getElementById('cartDrawerBackdrop');
  if (drawer) {
    drawer.classList.remove('active');
    unlockBodyScroll();
  }
}

function addItemToCart(item, volume) {
  if (!item) return;
  const vol = volume || 'стандарт';
  const cartId = `${item.id || 'box'}__${vol}`;
  const existing = cart.find(ci => ci.cartId === cartId);

  const price = item.prices ? (item.prices[vol] || Object.values(item.prices)[0] || item.price || 0) : (item.price || 0);

  if (existing) {
    existing.qty += 1;
  } else {
    let itemName = item.name || item.title || item.fullTitle;
    if (!itemName && item.level) {
      itemName = `Secret Box «${item.level}»`;
    }
    if (!itemName || itemName === 'undefined') {
      itemName = 'VOLODIUM Парфюм';
    }

    cart.push({
      cartId: cartId,
      itemId: item.id || '',
      name: itemName,
      brand: item.brand || 'VOLODIUM PARFUM',
      volume: vol,
      price: price,
      image: resolveSafeMediaUrl(item.image || item.cdnImage, 'assets/img/aromaboxes/real_box_open_kraft.jpg'),
      qty: 1
    });
  }

  saveCart();
  updateCartBadge();
  renderCartDrawer();
  showToast(`«${item.name || item.title || 'Товар'}» добавлен в корзину`);
}

window.addItemToCartById = function(itemId, volume = 'стандарт') {
  const allItems = [...PERFUMES_DATA, ...AROMA_BOXES_DATA, ...SECRET_BOXES_DATA];
  const item = allItems.find(p => p.id === itemId);
  if (item) {
    const vol = item.prices ? (item.prices[volume] ? volume : Object.keys(item.prices)[0]) : volume;
    addItemToCart(item, vol);
  }
};

function saveCart() {
  try {
    localStorage.setItem('vp_cart', JSON.stringify(cart));
  } catch (e) {}
}

function updateCartBadge() {
  const totalCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const badges = document.querySelectorAll('.cart-badge-count, .cart-count-badge');
  badges.forEach(b => {
    b.textContent = totalCount;
    b.style.display = totalCount > 0 ? 'flex' : 'none';
  });
}

function renderCartDrawer() {
  const itemsContainer = document.getElementById('cartItemsList');
  const subtotalEl = document.getElementById('cartSubtotal');
  const discountRow = document.getElementById('cartDiscountRow');
  const discountValEl = document.getElementById('cartDiscountVal');
  const totalEl = document.getElementById('cartTotal');
  const freeTrackEl = document.getElementById('freeDeliveryFill');
  const freeTextEl = document.getElementById('freeDeliveryText');
  const orderExtras = document.getElementById('cartOrderExtras');
  const stickyBottom = document.getElementById('cartStickyBottom');
  if (!itemsContainer) return;

  if (cart.length === 0) {
    itemsContainer.innerHTML = `
      <div class="cart-empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color: var(--bordo-primary); opacity: 0.85;">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
          <line x1="3" y1="6" x2="21" y2="6"/>
          <path d="M16 10a4 4 0 0 1-8 0"/>
        </svg>
        <p style="font-size: 1.15rem; color: #111216; font-weight: 600;">Ваша парфюмерная корзина пуста</p>
        <p style="font-size: 0.85rem; max-width: 280px; color: var(--text-muted); line-height: 1.45;">Выберите понравившийся аромат или готовый аромабокс в каталоге.</p>
        <button class="btn-primary" onclick="closeCart(); if(!document.getElementById('perfumesGrid')){window.location.href='catalog.html';}" style="margin-top: 1rem; padding: 0.75rem 1.5rem; font-size: 0.9rem;">Перейти к ароматам</button>
      </div>
    `;
    if (orderExtras) orderExtras.style.display = 'none';
    if (stickyBottom) stickyBottom.style.display = 'none';
    if (subtotalEl) subtotalEl.textContent = '0 ₽';
    if (totalEl) totalEl.textContent = '0 ₽';
    if (discountRow) discountRow.style.display = 'none';
    if (freeTrackEl) freeTrackEl.style.width = '0%';
    if (freeTextEl) freeTextEl.innerHTML = `Бесплатная доставка СДЭК при заказе от&nbsp;<strong>5&nbsp;000&nbsp;₽</strong>`;
    return;
  }

  if (orderExtras) orderExtras.style.display = 'block';
  if (stickyBottom) stickyBottom.style.display = 'block';

  let itemsHtml = cart.map(item => {
    const rawName = (item.name && item.name !== 'undefined' && item.name !== 'null') ? item.name : (item.title || 'Фирменный сет Volodium');
    const rawVol = (item.volume && item.volume !== 'undefined' && item.volume !== 'null') ? item.volume : 'стандарт';
    const volMeta = rawVol === 'bottle' ? 'Полноразмерный флакон' : 
                    (item.itemId && item.itemId.startsWith('box-') ? `Сет из 5 флаконов × ${rawVol}` : `Отливант ${rawVol}`);
    const imgSrc = resolveSafeMediaUrl(item.image, 'assets/img/aromaboxes/real_box_open_kraft.jpg');
    const cidEsc = escapeHtml(String(item.cartId || ''));
    return `
    <div class="cart-item">
      <img class="cart-item-img" src="${escapeHtml(imgSrc)}" alt="${escapeHtml(rawName)}" onerror="this.onerror=null;this.src='assets/img/aromaboxes/real_box_open_kraft.jpg';">
      <div class="cart-item-info">
        <div class="cart-item-top">
          <div class="cart-item-title">${escapeHtml(rawName)}</div>
          <button class="cart-item-del" data-cart-action="remove" data-cart-id="${cidEsc}" title="Удалить" aria-label="Удалить товар">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <div class="cart-item-meta">${escapeHtml(volMeta)}</div>
        <div class="cart-item-bot">
          <div class="cart-item-qty">
            <button class="qty-btn" data-cart-action="qty" data-delta="-1" data-cart-id="${cidEsc}" aria-label="Уменьшить">−</button>
            <span class="qty-number">${Math.max(1, Number(item.qty) || 1)}</span>
            <button class="qty-btn" data-cart-action="qty" data-delta="1" data-cart-id="${cidEsc}" aria-label="Увеличить">+</button>
          </div>
          <div class="cart-item-price">${formatPrice((Number(item.price) || 0) * Math.max(1, Number(item.qty) || 1))}</div>
        </div>
      </div>
    </div>
  `}).join('');

  if (appliedPromo && (!appliedPromo.discountPercent || Number(appliedPromo.discountPercent) === 0)) {
    const giftTitle = escapeHtml(appliedPromo.label || 'Рандом-бокс в подарок');
    const giftCode = escapeHtml(appliedPromo.code);
    itemsHtml += `
      <div class="cart-gift-box-card" style="display:flex;align-items:center;gap:12px;background:#fbf8f5;border:1.5px dashed var(--bordo-primary);border-radius:14px;padding:12px 14px;margin-top:10px;">
        <div style="font-size:1.8rem;line-height:1;">🎁</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:0.92rem;font-weight:700;color:#1f2024;margin-bottom:2px;">${giftTitle}</div>
          <div style="font-size:0.78rem;color:#737373;line-height:1.35;">Бонус к заказу по промокоду <strong>${giftCode}</strong></div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.92rem;font-weight:700;color:#1b7340;">В подарок</div>
          <div style="font-size:0.75rem;color:#888;">0 ₽</div>
        </div>
      </div>
    `;
  }

  itemsContainer.innerHTML = itemsHtml;

  const subtotal = getCartSubtotal();
  const total = getCartTotal();
  const discountAmount = subtotal - total;

  if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);
  if (totalEl) totalEl.textContent = formatPrice(total);

  if (discountRow && discountValEl) {
    if (appliedPromo) {
      discountRow.style.display = 'flex';
      const labelSpan = discountRow.querySelector('span:first-child');
      if (appliedPromo.discountPercent > 0 && discountAmount > 0) {
        if (labelSpan) labelSpan.textContent = 'Скидка по промокоду:';
        discountValEl.textContent = `-${formatPrice(discountAmount)} (${appliedPromo.discountPercent}%)`;
        discountValEl.style.color = 'var(--bordo-primary)';
      } else {
        if (labelSpan) labelSpan.textContent = 'Подарок к заказу:';
        const giftTitle = appliedPromo.label || 'Рандом-бокс в подарок';
        discountValEl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;color:#1b7340;font-weight:600;">🎁 ${escapeHtml(giftTitle)} (0 ₽)</span>`;
      }
    } else {
      discountRow.style.display = 'none';
    }
  }

  // Free delivery progress
  if (freeTrackEl && freeTextEl) {
    const denom = FREE_DELIVERY_THRESHOLD > 0 ? FREE_DELIVERY_THRESHOLD : 1;
    const pct = Math.min(100, Math.round((total / denom) * 100));
    freeTrackEl.style.width = `${pct}%`;
    if (total >= FREE_DELIVERY_THRESHOLD) {
      freeTextEl.innerHTML = `✨ <strong>Поздравляем!</strong> Вам доступна бесплатная доставка СДЭК`;
    } else {
      const diff = FREE_DELIVERY_THRESHOLD - total;
      freeTextEl.innerHTML = `До бесплатной доставки осталось <strong>${formatPrice(diff)}</strong>`;
    }
  }
}

window.changeCartQty = function(cartId, delta) {
  const item = cart.find(ci => ci.cartId === cartId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter(ci => ci.cartId !== cartId);
  }
  saveCart();
  updateCartBadge();
  renderCartDrawer();
  playChime(500);
};

window.removeCartItem = function(cartId) {
  cart = cart.filter(ci => ci.cartId !== cartId);
  saveCart();
  updateCartBadge();
  renderCartDrawer();
  playChime(350);
  showToast('Товар удален из корзины');
};

function getCartSubtotal() {
  return cart.reduce((sum, item) => sum + ((Number(item.price) || 0) * Math.max(1, Number(item.qty) || 1)), 0);
}

function getCartTotal() {
  const sub = getCartSubtotal();
  if (appliedPromo && Number(appliedPromo.discountPercent) > 0) {
    return Math.round(sub * (1 - appliedPromo.discountPercent / 100));
  }
  return sub;
}

function applyPromoCode() {
  const input = document.getElementById('promoCodeInput');
  if (!input) return;
  const code = input.value.trim().toUpperCase();
  const found = findActivePromo(code);

  if (found) {
    if (isFirstOrderPromo(found) && hasUserOrderedBefore()) {
      showToast(`Промокод «${found.code}» действует только на первый заказ`);
      return;
    }

    const rawPct = (found.discountPercent != null && found.discountPercent !== '') ? Number(found.discountPercent) : 0;
    const pct = Math.min(90, Math.max(0, Number.isNaN(rawPct) ? 0 : rawPct));
    appliedPromo = {
      code: String(found.code).trim().toUpperCase(),
      discountPercent: pct,
      label: String(found.label || '').trim(),
      firstOrderOnly: isFirstOrderPromo(found)
    };
    renderCartDrawer();
    if (pct > 0) {
      showToast(`Промокод применен: скидка ${pct}% на ваш заказ`);
    } else {
      const giftName = appliedPromo.label || 'дополнительный бокс в подарок';
      showToast(`🎁 Промокод «${appliedPromo.code}» применен: ${giftName}!`);
    }
  } else {
    showToast('Неверный промокод или срок его действия истек');
  }
}

window.copyPromoCode = function(code) {
  const firstActive = (Array.isArray(DYNAMIC_PROMO_CODES) && DYNAMIC_PROMO_CODES.find(p => p && p.active !== false)) || null;
  const targetCode = String(code || firstActive?.code || 'СТАРТ').trim().toUpperCase();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(targetCode).catch(() => {});
  }
  const input = document.getElementById('promoCodeInput');
  if (input) {
    input.value = targetCode;
  }
  const found = findActivePromo(targetCode);
  if (found && isFirstOrderPromo(found) && hasUserOrderedBefore()) {
    openCart();
    renderCartDrawer();
    showToast(`Промокод «${targetCode}» действует только на первый заказ`);
    return;
  }
  const rawPct = found ? ((found.discountPercent != null && found.discountPercent !== '') ? Number(found.discountPercent) : 0) : (Number(firstActive?.discountPercent) || 0);
  const pct = Math.min(90, Math.max(0, Number.isNaN(rawPct) ? 0 : rawPct));
  appliedPromo = {
    code: targetCode,
    discountPercent: pct,
    label: String((found && found.label) || (firstActive && firstActive.label) || '').trim(),
    firstOrderOnly: isFirstOrderPromo(found || firstActive)
  };
  openCart();
  renderCartDrawer();
  playChime(660);
  if (pct > 0) {
    showToast(`Промокод «${targetCode}» активирован! Скидка ${pct}% применена.`);
  } else {
    const giftName = appliedPromo.label || 'дополнительный бокс в подарок';
    showToast(`🎁 Промокод «${targetCode}» активирован! ${giftName} добавлен к заказу.`);
  }
};

/* ==========================================================================
   7. Customer Auth, Personal Cabinet & Verified Checkout Flow
   ========================================================================== */
let CURRENT_CUSTOMER = null;
let CUSTOMER_ORDERS = [];

async function refreshCustomerState() {
  try {
    const res = await fetch('/api/customer/me', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data.authenticated && data.customer) {
      CURRENT_CUSTOMER = data.customer;
      CUSTOMER_ORDERS = data.orders || [];
      updateCabinetUiState();
    } else {
      CURRENT_CUSTOMER = null;
      CUSTOMER_ORDERS = [];
      updateCabinetUiState();
    }
  } catch (e) {
    console.warn('Customer state sync:', e);
  }
}

function updateCabinetUiState() {
  const dot = document.getElementById('cabinetStatusDot');
  if (dot) dot.style.display = CURRENT_CUSTOMER ? 'block' : 'none';
  const btn = document.getElementById('hdrCabinetBtn');
  if (btn) {
    btn.title = CURRENT_CUSTOMER ? `Личный кабинет (${CURRENT_CUSTOMER.email})` : 'Личный кабинет / Войти';
  }

  // Sync checkout fields if checkout form is present
  const emailInput = document.getElementById('orderEmail');
  const verifiedBadge = document.getElementById('checkoutVerifiedBadge');
  const verifiedText = document.getElementById('checkoutVerifiedEmailText');
  const getCodeBtn = document.getElementById('btnCheckoutGetCode');
  const otpSubgroup = document.getElementById('checkoutOtpSubgroup');

  if (CURRENT_CUSTOMER) {
    if (emailInput) {
      emailInput.value = CURRENT_CUSTOMER.email || '';
      emailInput.readOnly = true;
    }
    if (verifiedBadge) {
      verifiedBadge.style.display = 'flex';
      if (verifiedText) verifiedText.textContent = CURRENT_CUSTOMER.email || '';
    }
    if (getCodeBtn) getCodeBtn.style.display = 'none';
    if (otpSubgroup) otpSubgroup.style.display = 'none';

    const nameInput = document.getElementById('orderName');
    const phoneInput = document.getElementById('orderPhone');
    if (nameInput && !nameInput.value && CURRENT_CUSTOMER.name) nameInput.value = CURRENT_CUSTOMER.name;
    if (phoneInput && !phoneInput.value && CURRENT_CUSTOMER.phone) phoneInput.value = CURRENT_CUSTOMER.phone;
  } else {
    if (emailInput) emailInput.readOnly = false;
    if (verifiedBadge) verifiedBadge.style.display = 'none';
    if (getCodeBtn) getCodeBtn.style.display = '';
  }
}

let activeCabinetTab = 'orders';

async function openCustomerCabinet() {
  let backdrop = document.getElementById('customerCabinetModalBackdrop');
  if (!backdrop) {
    initCustomerCabinet();
    backdrop = document.getElementById('customerCabinetModalBackdrop');
  }
  if (!backdrop) return;
  await refreshCustomerState();
  renderCabinetContent();
  backdrop.classList.add('active');
  lockBodyScroll();
}

function closeCustomerCabinet() {
  const backdrop = document.getElementById('customerCabinetModalBackdrop');
  if (backdrop) {
    backdrop.classList.remove('active');
    unlockBodyScroll();
  }
}

window.openCustomerCabinet = openCustomerCabinet;
window.closeCustomerCabinet = closeCustomerCabinet;
window.refreshCustomerState = refreshCustomerState;

window.reorderCabinetItems = function(orderId) {
  const order = (CUSTOMER_ORDERS || []).find(o => String(o.id) === String(orderId) || String(o.order_number) === String(orderId));
  if (!order || !Array.isArray(order.items) || order.items.length === 0) {
    showToast('Не удалось найти состав заказа');
    return;
  }
  
  order.items.forEach(it => {
    cart.push({
      cartId: 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      itemId: it.id || it.itemId || '',
      name: it.name || it.title || 'VOLODIUM Парфюм',
      brand: it.brand || 'VOLODIUM PARFUM',
      volume: it.volume || 'стандарт',
      price: Number(it.price) || 0,
      image: resolveSafeMediaUrl(it.image, 'assets/images/noroot.png'),
      qty: Number(it.qty || it.quantity) || 1
    });
  });
  
  saveCart();
  updateCartBadge();
  renderCartDrawer();
  closeCustomerCabinet();
  openCartDrawer();
  showToast('Позиции из заказа добавлены в корзину! 🛍️');
};

function renderCabinetContent() {
  const body = document.getElementById('customerCabinetBody');
  const title = document.getElementById('cabinetModalTitle');
  if (!body) return;

  if (CURRENT_CUSTOMER) {
    if (title) title.innerHTML = '<span class="vp-cab-title-serif">Личный кабинет</span>';
    const hasUsedDiscount = CURRENT_CUSTOMER.discount_used === 1;
    const discountPillHtml = hasUsedDiscount
      ? '<span class="vp-discount-status-pill used">Скидка 10% использована</span>'
      : '<span class="vp-discount-status-pill available">✦ Скидка 10% на 1-й заказ (код СТАРТ)</span>';

    // Extract all unique wardrobe items across customer orders
    const wardrobeItemsMap = new Map();
    (CUSTOMER_ORDERS || []).forEach(o => {
      const its = Array.isArray(o.items) ? o.items : [];
      its.forEach(it => {
        const key = `${it.name || it.title || ''}_${it.volume || ''}`;
        if (!wardrobeItemsMap.has(key)) {
          wardrobeItemsMap.set(key, { ...it, orderDate: o.created_at });
        }
      });
    });
    const wardrobeItems = Array.from(wardrobeItemsMap.values());

    const initials = (CURRENT_CUSTOMER.name || CURRENT_CUSTOMER.email || 'V')
      .trim()
      .slice(0, 1)
      .toUpperCase();

    // Tab Bar (Clean Luxury Segmented Control)
    const tabsHtml = `
      <div class="vp-cab-nav-tabs">
        <button type="button" class="vp-cab-tab-btn ${activeCabinetTab === 'orders' ? 'active' : ''}" data-cab-tab="orders">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
          <span>Заказы (${CUSTOMER_ORDERS.length})</span>
        </button>
        <button type="button" class="vp-cab-tab-btn ${activeCabinetTab === 'wardrobe' ? 'active' : ''}" data-cab-tab="wardrobe">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3v19"/><path d="M2 9h20"/></svg>
          <span>Коллекция (${wardrobeItems.length})</span>
        </button>
        <button type="button" class="vp-cab-tab-btn ${activeCabinetTab === 'profile' ? 'active' : ''}" data-cab-tab="profile">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          <span>Профиль &amp; Привилегии</span>
        </button>
      </div>
    `;

    // Tab 1: Orders
    let tabContentHtml = '';
    if (activeCabinetTab === 'orders') {
      if (!CUSTOMER_ORDERS || CUSTOMER_ORDERS.length === 0) {
        tabContentHtml = `
          <div class="vp-cabinet-empty-state">
            <div class="vp-empty-icon-wrap">
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 3h6v3H9z"/>
                <path d="M10 6v2m4-2v2"/>
                <rect x="5" y="8" width="14" height="13" rx="3"/>
                <path d="M12 12v4"/>
              </svg>
            </div>
            <h4 class="vp-empty-title">У вас пока нет оформленных заказов</h4>
            <p class="vp-empty-desc">
              Откройте для себя мир авторской нишевой парфюмерии Владимира Вацика. На ваш первый заказ действует персональная скидка 10%!
            </p>
            <div class="vp-empty-promo-banner">
              <span>Ваш промокод:</span>
              <button type="button" class="vp-promo-code-badge" id="btnCopyEmptyPromo" title="Нажмите, чтобы скопировать">
                <span>СТАРТ</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
            </div>
            <div class="vp-empty-actions">
              <button type="button" class="vp-cabinet-btn-primary" id="btnCabinetGoCatalog">
                <span>Каталог ароматов →</span>
              </button>
              <button type="button" class="vp-cabinet-btn-secondary" id="btnCabinetGoBoxes">
                <span>Secret Box &amp; Аромабоксы</span>
              </button>
            </div>
          </div>
        `;
      } else {
        tabContentHtml = `
          <div class="vp-orders-scroll-container">
            ${CUSTOMER_ORDERS.map((o) => {
              const dateStr = o.created_at
                ? (typeof o.created_at === 'number'
                    ? new Date(o.created_at * 1000)
                    : new Date(o.created_at)
                  ).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
                : '';
              
              const items = Array.isArray(o.items) ? o.items : [];
              const st = String(o.status || 'new').toLowerCase();
              let stName = 'Новый заказ';
              if (st === 'confirmed') stName = 'Подтверждён мастером';
              else if (st === 'shipped') stName = 'Отправлен СДЭК';
              else if (st === 'completed') stName = 'Выполнен';
              else if (st === 'cancelled') stName = 'Отменён';

              const productsHtml = items.map(it => {
                const imgUrl = resolveSafeMediaUrl(it.image, 'assets/images/noroot.png');
                const title = escapeHtml(it.name || it.title || 'Парфюмерная композиция');
                const vol = escapeHtml(it.volume || '3 мл');
                const qty = Number(it.qty || it.quantity) || 1;
                const price = Number(it.price) || 0;
                return `
                  <div class="vp-order-product-row">
                    <div class="vp-order-product-left">
                      <img src="${imgUrl}" alt="${title}" class="vp-order-product-thumb" loading="lazy">
                      <div class="vp-order-product-info">
                        <div class="vp-order-product-name" title="${title}">${title}</div>
                        <div class="vp-order-product-sub">
                          <span class="vp-vol-badge">${vol}</span>
                          ${qty > 1 ? `<span class="vp-qty-badge">• ${qty} шт.</span>` : ''}
                        </div>
                      </div>
                    </div>
                    <div class="vp-order-product-price">
                      ${formatPrice(price * qty)}
                    </div>
                  </div>
                `;
              }).join('');

              const tgMsg = encodeURIComponent(`Здравствуйте! Хочу уточнить детали по заказу ${o.order_number}`);
              const tgUrl = `https://t.me/volodium_parfum?text=${tgMsg}`;

              return `
                <div class="vp-order-item-card">
                  <div class="vp-order-item-header">
                    <div class="vp-order-num-block">
                      <span class="vp-order-num">${escapeHtml(o.order_number)}</span>
                      <span class="vp-order-date">• ${dateStr}</span>
                    </div>
                    <span class="vp-order-status-tag vp-order-status-${st}">${stName}</span>
                  </div>

                  <div class="vp-order-delivery-meta">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                    <span><strong>${escapeHtml(o.delivery_type || 'Доставка')}</strong>: ${escapeHtml(o.delivery_address || 'Уточнить при подтверждении')}</span>
                  </div>

                  <div class="vp-order-products-list">
                    ${productsHtml}
                  </div>

                  <div class="vp-order-financials-bar">
                    <div>
                      ${o.discount_amount > 0 ? `<span class="vp-order-discount-text">Скидка: -${formatPrice(o.discount_amount)} (${escapeHtml(o.promo_code || 'СТАРТ')})</span>` : '<span class="vp-order-nodiscount-text">Оплата по чеку</span>'}
                    </div>
                    <div class="vp-order-total-block">
                      <span class="vp-order-total-label">Итого:</span>
                      <strong class="vp-order-total-sum">${formatPrice(o.total_price || 0)}</strong>
                    </div>
                  </div>

                  <div class="vp-order-actions-bar">
                    <button type="button" class="vp-order-btn-action vp-order-btn-reorder" onclick="window.reorderCabinetItems('${escapeHtml(o.order_number)}')">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                      <span>Повторить этот заказ</span>
                    </button>
                    <a href="${tgUrl}" target="_blank" rel="noopener noreferrer" class="vp-order-btn-action">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.295-.6.295-.002 0-.003 0-.005 0l.213-3.054 5.56-5.022c.24-.213-.054-.334-.373-.121l-6.869 4.326-2.96-.924c-.643-.204-.657-.643.136-.953l11.57-4.458c.538-.196 1.006.128.832.943z"/></svg>
                      <span>Вопрос в Telegram</span>
                    </a>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    } else if (activeCabinetTab === 'wardrobe') {
      // Tab 2: Wardrobe Collection
      if (wardrobeItems.length === 0) {
        tabContentHtml = `
          <div class="vp-cabinet-empty-state">
            <div class="vp-empty-icon-wrap">
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3v19"/><path d="M2 9h20"/>
              </svg>
            </div>
            <h4 class="vp-empty-title">Ваша парфюмерная полка пока пуста</h4>
            <p class="vp-empty-desc">
              После оформления заказов все купленные ароматы появятся здесь в виде вашей личной коллекции, чтобы вы могли заказывать любимые флаконы снова в 1 клик.
            </p>
            <div class="vp-empty-actions">
              <button type="button" class="vp-cabinet-btn-primary" id="btnCabinetGoCatalog">
                <span>Выбрать аромат в каталоге →</span>
              </button>
            </div>
          </div>
        `;
      } else {
        tabContentHtml = `
          <div class="vp-cab-wardrobe-grid">
            ${wardrobeItems.map(it => {
              const imgUrl = resolveSafeMediaUrl(it.image, 'assets/images/noroot.png');
              const title = escapeHtml(it.name || it.title || 'Парфюм');
              const vol = escapeHtml(it.volume || '10 мл');
              return `
                <div class="vp-wardrobe-card">
                  <img src="${imgUrl}" alt="${title}" class="vp-wardrobe-thumb" loading="lazy">
                  <div class="vp-wardrobe-details">
                    <div class="vp-wardrobe-title" title="${title}">${title}</div>
                    <div class="vp-wardrobe-sub">${vol} • ${formatPrice(it.price || 0)}</div>
                    <button type="button" class="vp-wardrobe-btn" onclick="window.addItemToCartById && window.addItemToCartById('${it.id || it.itemId || ''}', '${it.volume || '10ml'}')">
                      + В корзину
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    } else if (activeCabinetTab === 'profile') {
      // Tab 3: Profile & Discounts
      tabContentHtml = `
        <div class="vp-profile-info-card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 8px;">
            <h4 class="vp-profile-info-heading" style="margin-bottom: 0;">Персональные данные</h4>
            <span style="font-size: 11px; color: #76726B;">Укажите имя для обращения и быстрого заказа</span>
          </div>

          <form id="cabinetProfileForm" style="margin-bottom: 18px;">
            <div class="vp-profile-grid" style="margin-bottom: 14px;">
              <div class="vp-profile-field">
                <span class="vp-profile-label">Email для заказов</span>
                <div class="vp-profile-static-email" title="Привязанная почта">${escapeHtml(CURRENT_CUSTOMER.email)}</div>
              </div>
              <div class="vp-profile-field">
                <label class="vp-profile-label" for="profileNameInput">Имя покупателя</label>
                <input type="text" id="profileNameInput" class="vp-cabinet-input" style="padding: 10px 14px; font-size: 14px;" placeholder="Ваше имя" value="${escapeHtml(CURRENT_CUSTOMER.name || '')}" maxlength="60">
              </div>
              <div class="vp-profile-field">
                <label class="vp-profile-label" for="profilePhoneInput">Телефон</label>
                <input type="tel" id="profilePhoneInput" class="vp-cabinet-input" style="padding: 10px 14px; font-size: 14px;" placeholder="+7 (999) 000-00-00" value="${escapeHtml(CURRENT_CUSTOMER.phone || '')}" maxlength="25">
              </div>
            </div>
            <div style="display: flex; justify-content: flex-end;">
              <button type="submit" class="vp-cabinet-btn-primary" id="btnSaveProfile" style="padding: 10px 24px; font-size: 13px; border-radius: 999px;">
                Сохранить имя
              </button>
            </div>
          </form>

          <div class="vp-profile-promo-box">
            <div class="vp-profile-promo-head">
              <div class="vp-profile-promo-title-wrap">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>
                <strong class="vp-profile-promo-title">Скидка на первый заказ</strong>
              </div>
              ${hasUsedDiscount 
                ? '<span class="vp-discount-status-pill used">Использована</span>'
                : '<span class="vp-discount-status-pill available">Активна (-10%)</span>'
              }
            </div>
            <p class="vp-profile-promo-desc">
              ${hasUsedDiscount
                ? 'Вы уже воспользовались приветственной скидкой 10% на ваш первый заказ. Новые персональные акции будут приходить на вашу почту.'
                : 'Используйте промокод <strong>СТАРТ</strong> в корзине при оформлении заказа, чтобы получить скидку 10% на любой аромат или аромабокс.'
              }
            </p>
            ${!hasUsedDiscount ? `
              <button type="button" class="vp-promo-code-badge" id="btnCopyProfilePromo">
                <span>Скопировать промокод: СТАРТ</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }

    // Assemble Cabinet Body
    body.innerHTML = `
      <div class="vp-cabinet-user-badge">
        <div class="vp-user-badge-left">
          <div class="vp-user-avatar">${initials}</div>
          <div class="vp-user-details">
            <div class="vp-user-email">${escapeHtml(CURRENT_CUSTOMER.name || CURRENT_CUSTOMER.email)}</div>
            <div class="vp-user-meta">${escapeHtml(CURRENT_CUSTOMER.name ? CURRENT_CUSTOMER.email : 'Покупатель')} ${escapeHtml(CURRENT_CUSTOMER.phone ? '• ' + CURRENT_CUSTOMER.phone : '')}</div>
          </div>
        </div>
        <div class="vp-user-badge-right">${discountPillHtml}</div>
      </div>

      ${tabsHtml}
      ${tabContentHtml}

      <div class="vp-cabinet-footer">
        <span class="vp-cabinet-brand-label">VOLODIUM PARFUM</span>
        <button type="button" class="vp-cabinet-btn-secondary" id="btnCabinetLogout">Выйти из аккаунта</button>
      </div>
    `;

    // Bind profile save form
    const profileForm = body.querySelector('#cabinetProfileForm');
    if (profileForm) {
      profileForm.onsubmit = async (e) => {
        e.preventDefault();
        const nameInput = profileForm.querySelector('#profileNameInput');
        const phoneInput = profileForm.querySelector('#profilePhoneInput');
        const saveBtn = profileForm.querySelector('#btnSaveProfile');
        const name = (nameInput?.value || '').trim();
        const phone = (phoneInput?.value || '').trim();

        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Сохранение...';
        }

        try {
          const res = await fetch('/api/customer/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, phone })
          });
          const data = await res.json();
          if (!res.ok) {
            showToast(data.detail || 'Не удалось сохранить имя');
            if (saveBtn) {
              saveBtn.disabled = false;
              saveBtn.textContent = 'Сохранить имя';
            }
            return;
          }
          if (data.customer) {
            CURRENT_CUSTOMER = data.customer;
          } else {
            CURRENT_CUSTOMER.name = name;
            CURRENT_CUSTOMER.phone = phone;
          }
          showToast('✓ Данные успешно сохранены!');
          updateCabinetUiState();
          renderCabinetContent();
        } catch (err) {
          showToast('Ошибка сохранения данных');
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Сохранить имя';
          }
        }
      };
    }

    // Bind tab clicks
    body.querySelectorAll('[data-cab-tab]').forEach(btn => {
      btn.onclick = () => {
        activeCabinetTab = btn.dataset.cabTab;
        renderCabinetContent();
      };
    });

    // Bind promo code copy
    const copyPromo = (code) => {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).then(() => {
          showToast(`Промокод ${code} скопирован! Примените в корзине.`);
        }).catch(() => {
          showToast(`Промокод: ${code}`);
        });
      } else {
        showToast(`Промокод: ${code}`);
      }
    };

    const emptyPromoBtn = document.getElementById('btnCopyEmptyPromo');
    if (emptyPromoBtn) emptyPromoBtn.onclick = () => copyPromo('СТАРТ');

    const profilePromoBtn = document.getElementById('btnCopyProfilePromo');
    if (profilePromoBtn) profilePromoBtn.onclick = () => copyPromo('СТАРТ');

    // Bind Catalog / Boxes quick navigation buttons in empty state
    const goCatalogBtn = document.getElementById('btnCabinetGoCatalog');
    if (goCatalogBtn) {
      goCatalogBtn.onclick = () => {
        closeCustomerCabinet();
        const catEl = document.getElementById('catalog') || document.querySelector('.catalog-section');
        if (catEl) {
          catEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.location.href = 'catalog.html';
        }
      };
    }

    const goBoxesBtn = document.getElementById('btnCabinetGoBoxes');
    if (goBoxesBtn) {
      goBoxesBtn.onclick = () => {
        closeCustomerCabinet();
        const boxesEl = document.getElementById('secret-box') || document.getElementById('aroma-boxes');
        if (boxesEl) {
          boxesEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          window.location.href = 'boxes.html';
        }
      };
    }

    const logoutBtn = document.getElementById('btnCabinetLogout');
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        try {
          await fetch('/api/customer/logout', { method: 'POST' });
          CURRENT_CUSTOMER = null;
          CUSTOMER_ORDERS = [];
          updateCabinetUiState();
          renderCabinetContent();
          showToast('Вы вышли из личного кабинета');
        } catch (e) {
          console.error(e);
        }
      };
    }
  } else {
    if (title) title.innerHTML = '<span class="vp-cab-title-serif">Вход в личный кабинет</span>';
    body.innerHTML = `
      <p class="vp-auth-step-desc">
        Введите вашу электронную почту. Мы отправим 4-значный код для безопасного входа и применения скидок.
      </p>
      <div id="cabinetAlertBox" style="display: none; margin-bottom: 16px; padding: 12px 14px; border-radius: 10px; font-size: 13px; line-height: 1.4;"></div>
      <div class="vp-cabinet-input-group">
        <label class="vp-cabinet-label" for="cabinetEmailInput">Электронная почта</label>
        <input type="email" id="cabinetEmailInput" class="vp-cabinet-input" placeholder="example@mail.ru" autocomplete="email">
      </div>
      <div id="cabinetOtpStep" style="display: none;">
        <div class="vp-cabinet-input-group">
          <label class="vp-cabinet-label" for="cabinetCodeInput">Код подтверждения (4 цифры)</label>
          <input type="text" id="cabinetCodeInput" class="vp-cabinet-input vp-cabinet-otp-input" maxlength="4" placeholder="0000" inputmode="numeric">
          <div id="cabinetDevHint" style="display: none;"></div>
        </div>
        <button type="button" class="vp-cabinet-btn-primary" id="btnCabinetVerify">Войти в кабинет</button>
      </div>
      <button type="button" class="vp-cabinet-btn-primary" id="btnCabinetSendCode">Получить код входа</button>
    `;

    const sendBtn = document.getElementById('btnCabinetSendCode');
    const verifyBtn = document.getElementById('btnCabinetVerify');
    const emailInp = document.getElementById('cabinetEmailInput');
    const codeInp = document.getElementById('cabinetCodeInput');
    const otpStep = document.getElementById('cabinetOtpStep');
    const devHint = document.getElementById('cabinetDevHint');
    const alertBox = document.getElementById('cabinetAlertBox');

    const showAlert = (msg, isError = true) => {
      if (!alertBox) return;
      alertBox.style.display = 'block';
      if (isError) {
        alertBox.style.background = 'rgba(239, 68, 68, 0.08)';
        alertBox.style.color = '#B91C1C';
        alertBox.style.border = '1px solid rgba(239, 68, 68, 0.25)';
        alertBox.innerHTML = `✕ ${escapeHtml(msg)}`;
      } else {
        alertBox.style.background = 'rgba(129, 32, 32, 0.06)';
        alertBox.style.color = '#812020';
        alertBox.style.border = '1px solid rgba(129, 32, 32, 0.2)';
        alertBox.innerHTML = `✓ ${escapeHtml(msg)}`;
      }
    };

    if (sendBtn && emailInp) {
      sendBtn.onclick = async () => {
        const email = emailInp.value.trim();
        if (!email || !email.includes('@')) {
          showAlert('Пожалуйста, укажите корректный email');
          showToast('Пожалуйста, укажите корректный email');
          emailInp.focus();
          return;
        }
        sendBtn.disabled = true;
        sendBtn.textContent = 'Отправка кода...';
        alertBox.style.display = 'none';
        try {
          const res = await fetch('/api/customer/request-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
          });
          const data = await res.json();
          if (!res.ok) {
            const errText = data.detail || data.message || 'Ошибка запроса кода';
            showAlert(errText);
            showToast(errText);
            sendBtn.disabled = false;
            sendBtn.textContent = 'Получить код входа';
            return;
          }
          showAlert(data.message || 'Код сформирован', false);
          showToast(data.message || 'Код сформирован');
          sendBtn.style.display = 'none';
          emailInp.readOnly = true;
          otpStep.style.display = 'block';
          if (data.dev_code && devHint) {
            devHint.style.display = 'block';
            devHint.style.padding = '10px 14px';
            devHint.style.background = 'rgba(129, 32, 32, 0.06)';
            devHint.style.border = '1px solid rgba(129, 32, 32, 0.2)';
            devHint.style.borderRadius = '10px';
            devHint.style.color = '#812020';
            devHint.style.fontWeight = '500';
            devHint.style.marginTop = '10px';
            devHint.style.fontSize = '12px';
            devHint.style.lineHeight = '1.4';
            if (data.smtp_configured === false) {
              devHint.innerHTML = `✦ Код для входа: <strong style="font-size: 15px; letter-spacing: 2px;">${data.dev_code}</strong> <br><span style="font-size: 11px; color: #76726B;">(Почтовый сервер еще не подключен в .env, код показан для теста)</span>`;
            } else {
              devHint.innerHTML = `✦ Код отправлен на почту. Быстрый тест: <strong>${data.dev_code}</strong>`;
            }
            codeInp.value = data.dev_code;
          }
          codeInp.focus();
        } catch (e) {
          showAlert('Не удалось отправить код. Проверьте интернет-соединение');
          showToast('Не удалось отправить код. Проверьте интернет-соединение');
          sendBtn.disabled = false;
          sendBtn.textContent = 'Получить код входа';
        }
      };
    }

    if (verifyBtn && codeInp && emailInp) {
      verifyBtn.onclick = async () => {
        const email = emailInp.value.trim();
        const code = codeInp.value.trim();
        if (!code || code.length < 4) {
          showAlert('Введите 4-значный код');
          showToast('Введите 4-значный код');
          codeInp.focus();
          return;
        }
        verifyBtn.disabled = true;
        verifyBtn.textContent = 'Проверка...';
        alertBox.style.display = 'none';
        try {
          const res = await fetch('/api/customer/verify-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, code })
          });
          const data = await res.json();
          if (!res.ok) {
            const errText = data.detail || 'Неверный код подтверждения';
            showAlert(errText);
            showToast(errText);
            verifyBtn.disabled = false;
            verifyBtn.textContent = 'Войти в кабинет';
            return;
          }
          showToast('Успешный вход в личный кабинет!');
          await refreshCustomerState();
          renderCabinetContent();
        } catch (e) {
          showAlert('Ошибка проверки кода');
          showToast('Ошибка проверки кода');
          verifyBtn.disabled = false;
          verifyBtn.textContent = 'Войти в кабинет';
        }
      };
    }
  }
}

function initCustomerCabinet() {
  // 1. Inject cabinet button into header-actions if not already present
  const actions = document.querySelector('.header-actions');
  if (actions && !document.getElementById('hdrCabinetBtn')) {
    const btn = document.createElement('button');
    btn.className = 'hdr-minimal-btn';
    btn.id = 'hdrCabinetBtn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Личный кабинет');
    btn.title = 'Личный кабинет / Войти';
    btn.onclick = openCustomerCabinet;
    btn.style.position = 'relative';
    btn.innerHTML = `
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
      <span class="cabinet-status-dot" id="cabinetStatusDot" style="display: none;"></span>
    `;
    const cartBtn = actions.querySelector('.trigger-cart');
    if (cartBtn) {
      actions.insertBefore(btn, cartBtn);
    } else {
      actions.appendChild(btn);
    }
  }

  // 2. Inject modal dialog if not present
  if (!document.getElementById('customerCabinetModalBackdrop')) {
    const modalHtml = `
      <div class="vp-cabinet-backdrop" id="customerCabinetModalBackdrop" role="dialog" aria-modal="true" aria-label="Личный кабинет">
        <div class="vp-cabinet-dialog">
          <div class="vp-cabinet-header">
            <div class="vp-cabinet-title">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span id="cabinetModalTitle">Личный кабинет</span>
            </div>
            <button type="button" class="vp-cabinet-close" onclick="closeCustomerCabinet()" aria-label="Закрыть">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div class="vp-cabinet-body" id="customerCabinetBody"></div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    const backdrop = document.getElementById('customerCabinetModalBackdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeCustomerCabinet();
      });
    }
  }
}

function openCheckoutModal() {
  closeCart(); // Close cart drawer so it doesn't overlap/block checkout
  const backdrop = document.getElementById('checkoutModalBackdrop');
  if (backdrop) {
    backdrop.classList.add('active');
    lockBodyScroll();
    selectCartMessenger(selectedOrderMessenger);
    updateCabinetUiState();

    // Check discount eligibility if logged in
    if (CURRENT_CUSTOMER && CURRENT_CUSTOMER.discount_used === 1 && appliedPromo && Number(appliedPromo.discountPercent) > 0) {
      showToast('Скидка на 1-й заказ уже была использована для вашей почты. Сумма пересчитана.');
      appliedPromo = null;
      updateCartBadge();
    }

    const totalEl = document.getElementById('checkoutDisplayTotal');
    if (totalEl) totalEl.textContent = formatPrice(getCartTotal());
  }
}

function closeCheckoutModal() {
  const backdrop = document.getElementById('checkoutModalBackdrop');
  if (backdrop) {
    backdrop.classList.remove('active');
    unlockBodyScroll();
  }
}
window.openCheckoutModal = openCheckoutModal;
window.closeCheckoutModal = closeCheckoutModal;

function initRussianPhonePrefix() {
  document.addEventListener('focusin', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'tel' || !input.placeholder.startsWith('+7')) return;
    if (!input.value.trim()) {
      input.value = '+7 ';
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });

  document.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'tel' || !input.placeholder.startsWith('+7')) return;
    if (!input.value.trim()) {
      input.value = '+7 ';
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
}

function initCheckoutForm() {
  const form = document.getElementById('checkoutForm');
  const closeBtn = document.getElementById('btnCheckoutClose');
  const checkoutBackdrop = document.getElementById('checkoutModalBackdrop');
  const messengerButtons = document.querySelectorAll('.cms-btn');

  // Optional email field in checkout form
  if (form && !document.getElementById('checkoutEmailGroup')) {
    const phoneGroup = form.querySelector('#orderPhone')?.closest('.form-group') || form.firstElementChild;
    const emailGroupHtml = `
      <div class="form-group" id="checkoutEmailGroup" style="margin-bottom: 1.25rem;">
        <label class="form-label" for="orderEmail">Электронная почта <span style="font-weight: 400; color: #8E8E93;">(для чека и трек-номера СДЭК)</span></label>
        <input type="email" id="orderEmail" name="email" class="form-input" placeholder="example@mail.ru" autocomplete="email">
      </div>
    `;
    if (phoneGroup && phoneGroup.parentNode) {
      phoneGroup.insertAdjacentHTML('afterend', emailGroupHtml);
    } else {
      form.insertAdjacentHTML('afterbegin', emailGroupHtml);
    }
  }

  if (messengerButtons.length) {
    messengerButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.getAttribute('data-messenger') || 'Telegram';
        selectCartMessenger(m);
        if (typeof playChime === 'function') playChime(620);
      });
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeCheckoutModal();
    });
  }

  if (checkoutBackdrop) {
    checkoutBackdrop.addEventListener('click', (e) => {
      if (e.target === checkoutBackdrop) {
        closeCheckoutModal();
      }
    });
  }

  if (!form) return;
  const submitButton = form.querySelector('[type="submit"]');
  let submitting = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting || !cart.length) return;
    const name = form.querySelector('[name="name"]')?.value.trim();
    const phone = form.querySelector('[name="phone"]')?.value.trim();
    const email = form.querySelector('[name="email"]')?.value.trim();
    const delivery = form.querySelector('[name="delivery"]')?.value;
    const address = form.querySelector('[name="address"]')?.value.trim();
    const comment = form.querySelector('[name="comment"]')?.value.trim();
    const consent = form.querySelector('[name="consent"]');

    if (!name || !phone) {
      showToast('Пожалуйста, заполните ваше имя и телефон');
      return;
    }

    if (consent && !consent.checked) {
      showToast('Необходимо подтвердить согласие на обработку персональных данных (152-ФЗ)');
      consent.focus();
      return;
    }

    const total = getCartTotal();
    const subtotal = getCartSubtotal();
    const promoDiscount = appliedPromo && Number(appliedPromo.discountPercent) > 0
      ? Math.round((subtotal * Number(appliedPromo.discountPercent)) / 100)
      : 0;

    // Send order to backend API for verification & DB record
    const orderPayload = {
      items: cart.map(item => {
        const box = AROMA_BOXES_DATA.find(box => box.id === item.itemId);
        return box?.perfumes?.length ? { ...item, perfumes: [...box.perfumes] } : { ...item };
      }),
      subtotal: subtotal,
      discount_amount: promoDiscount,
      promo_code: appliedPromo ? appliedPromo.code : '',
      total_price: total,
      delivery_type: delivery,
      delivery_address: address || 'Уточнить при подтверждении',
      comment: comment || '',
      messenger: selectedOrderMessenger,
      customer_name: name,
      customer_phone: phone,
      customer_email: (CURRENT_CUSTOMER && CURRENT_CUSTOMER.email) || email || ''
    };

    submitting = true;
    submitButton.disabled = true;
    let createdOrder = null;
    try {
      const resp = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload)
      });
      const respData = await resp.json();
      if (!resp.ok) {
        showToast(respData.detail || 'Не удалось оформить заказ');
        if (respData.detail && respData.detail.includes('Скидка на первый заказ')) {
          appliedPromo = null;
          updateCartBadge();
          const totalEl = document.getElementById('checkoutDisplayTotal');
          if (totalEl) totalEl.textContent = formatPrice(getCartTotal());
        }
        return;
      }
      createdOrder = respData.order;
    } catch (err) {
      console.error('Order creation error:', err);
      showToast('Ошибка при оформлении заказа. Попробуйте еще раз.');
      return;
    } finally {
      submitting = false;
      submitButton.disabled = false;
    }

    const orderNumber = createdOrder?.order_number || `VP-${Date.now().toString().slice(-6)}`;
    const itemsListText = orderPayload.items.map((item, idx) => {
      const volume = item.perfumes?.length
        ? `${item.perfumes.length} × ${item.volume.replace(/ml$/i, ' мл')}`
        : item.volume;
      const line = `${idx + 1}. ${item.name} (${volume}) × ${item.qty} шт. = ${formatPrice(item.price * item.qty)}`;
      return [line, ...(item.perfumes || []).map(name => `   • ${name}`)].join('\n');
    }).join('\n');

    let promoInfo = '';
    let giftInfo = '';
    if (appliedPromo) {
      if (Number(appliedPromo.discountPercent) > 0) {
        promoInfo = `Промокод: ${appliedPromo.code} (-${appliedPromo.discountPercent}%)\n`;
      } else {
        const giftName = appliedPromo.label || 'Дополнительный бокс в подарок';
        promoInfo = `Промокод: ${appliedPromo.code} (Бонус: ${giftName})\n`;
        giftInfo = `🎁 ПОДАРОК К ЗАКАЗУ: ${giftName} (по промокоду ${appliedPromo.code})\n`;
      }
    }

    const customerEmailLine = (CURRENT_CUSTOMER && CURRENT_CUSTOMER.email) ? `Email: ${CURRENT_CUSTOMER.email}\n` : (email ? `Email: ${email}\n` : '');
    const orderText = `🛍️ НОВЫЙ ЗАКАЗ #${orderNumber} — VOLODIUM PARFUM
-----------------------------
Клиент: ${name}
Телефон: ${phone}
${customerEmailLine}Канал связи: ${selectedOrderMessenger}
Доставка: ${delivery}
Адрес / ПВЗ: ${address || 'Уточнить при подтверждении'}
${comment ? `Пожелания: ${comment}\n` : ''}
${giftInfo}${promoInfo}ИТОГО К ОПЛАТЕ: ${formatPrice(total)}

СОСТАВ ЗАКАЗА:
${itemsListText}
-----------------------------
Заказ зафиксирован в системе. Менеджер свяжется для подтверждения и отправки трек-номера СДЭК.`;

    // Clear cart, mark order completed and close modals
    cart = [];
    saveCart();
    updateCartBadge();
    markOrderCompleted();
    closeCheckoutModal();
    closeCart();
    refreshCustomerState();

    // Trigger messenger-specific routing
    const cfg = getCheckoutMessengerMeta(selectedOrderMessenger);
    cfg.send(orderText);
  });
}

/* ==========================================================================
   8. Delivery & FAQ Tabs and Accordion
   ========================================================================== */
window.switchDeliveryTab = function(tabName) {
  const tabDelivery = document.getElementById('dfTabDelivery');
  const tabFaq = document.getElementById('dfTabFaq');
  const panelDelivery = document.getElementById('dfPanelDelivery');
  const panelFaq = document.getElementById('dfPanelFaq');

  if (!tabDelivery || !tabFaq || !panelDelivery || !panelFaq) return;

  if (tabName === 'faq') {
    tabDelivery.classList.remove('active');
    tabDelivery.setAttribute('aria-selected', 'false');
    tabFaq.classList.add('active');
    tabFaq.setAttribute('aria-selected', 'true');

    panelDelivery.classList.remove('active');
    panelFaq.classList.add('active');

    // Recalculate height for open FAQ answer
    const openItem = panelFaq.querySelector('.faq-item.open');
    if (openItem) {
      const ans = openItem.querySelector('.faq-answer');
      if (ans) ans.style.maxHeight = (ans.scrollHeight || 220) + 'px';
    }
  } else {
    tabFaq.classList.remove('active');
    tabFaq.setAttribute('aria-selected', 'false');
    tabDelivery.classList.add('active');
    tabDelivery.setAttribute('aria-selected', 'true');

    panelFaq.classList.remove('active');
    panelDelivery.classList.add('active');
  }
};

function initFAQ() {
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const questionBtn = item.querySelector('.faq-question');
    const answer = item.querySelector('.faq-answer');

    if (questionBtn && answer) {
      if (item.classList.contains('open')) {
        answer.style.maxHeight = answer.scrollHeight ? (answer.scrollHeight + 'px') : '220px';
      }

      questionBtn.addEventListener('click', () => {
        const isOpen = item.classList.contains('open');
        // Close others
        faqItems.forEach(i => {
          i.classList.remove('open');
          const ans = i.querySelector('.faq-answer');
          if (ans) ans.style.maxHeight = null;
        });

        if (!isOpen) {
          item.classList.add('open');
          const updateHeight = () => {
            answer.style.maxHeight = (answer.scrollHeight + 30) + 'px';
          };
          updateHeight();
          const img = answer.querySelector('img');
          if (img && !img.complete) {
            img.onload = updateHeight;
          }
          if (typeof playChime === 'function') playChime(420);
        }
      });
    }
  });
}

/* ==========================================================================
   9. Official Legal Document Modals (152-ФЗ, Public Offer, Returns) & Cookies
   ========================================================================== */
function playChime() {
  // Silent audio fallback to ensure no synthetic noise
}

window.openLegalDoc = function(type) {
  const modalBackdrop = document.getElementById('legalModalBackdrop');
  const modalBody = document.getElementById('legalModalContent');
  if (!modalBackdrop || !modalBody) return;

  const leg = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.legalName) || 'ИП Вацик Владимир Владимирович');
  const inn = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.inn) || '230408543715');
  const ogrn = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.ogrnip) || '324774600123456');
  const email = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.email) || 'order@volodium-parfum.ru');
  const address = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.address) || 'г. Москва, Автозаводская');
  const tgHandle = escapeHtml((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');
  const freeThreshold = escapeHtml(formatPrice(FREE_DELIVERY_THRESHOLD || 5000));

  if (type === 'privacy') {
    modalBody.innerHTML = `
      <div class="legal-doc-header">
        <span class="section-tag">Федеральный закон № 152-ФЗ</span>
        <h3 class="legal-doc-title">Политика обработки персональных данных</h3>
        <p class="legal-doc-subtitle">Интернет-магазин селективной нишевой парфюмерии VOLODIUM PARFUM</p>
      </div>
      <div class="legal-doc-content">
        <h4>1. Общие положения</h4>
        <p>1.1. Настоящая Политика обработки персональных данных разработана в строгом соответствии с требованиями Федерального закона от 27.07.2006 № 152-ФЗ «О персональных данных» и определяет порядок сбора, систематизации, хранения, защиты и уничтожения персональной информации клиентов интернет-магазина VOLODIUM PARFUM, оператором которой является <strong>${leg}</strong> (ИНН: ${inn}, ОГРНИП: ${ogrn}, далее — «Оператор»).</p>
        <p>1.2. Оператор ставит приоритетной целью строгое соблюдение прав и свобод человека при обработке его персональных данных, включая защиту прав на неприкосновенность частной жизни, личную и семейную тайну.</p>

        <h4>2. Категории и объем обрабатываемых данных</h4>
        <p>2.1. Для оформления заказов, экспресс-доставки курьерскими службами и индивидуального подбора ароматов Оператор обрабатывает следующие персональные данные:</p>
        <ul>
          <li>Фамилия, имя Покупателя;</li>
          <li>Контактный номер телефона для подтверждения и SMS-информирования;</li>
          <li>Идентификатор (username) в мессенджере Telegram, WhatsApp или профиль ВКонтакте;</li>
          <li>Город и адрес доставки (включая конкретный пункт выдачи курьерской службы СДЭК);</li>
          <li>Технические обезличенные файлы cookie для обеспечения функционирования корзины покупок.</li>
        </ul>

        <h4>3. Правовые основания и цели обработки (ст. 6 152-ФЗ)</h4>
        <p>3.1. Обработка персональных данных осуществляется на основании добровольного информированного согласия субъекта персональных данных, а также в целях заключения и исполнения договора розничной купли-продажи товаров дистанционным способом (п. 1 и п. 5 ч. 1 ст. 6 Федерального закона № 152-ФЗ).</p>
        <p>3.2. Цели обработки включают:</p>
        <ul>
          <li>Идентификацию Покупателя и формирование индивидуального заказа;</li>
          <li>Согласование нот, состава аромабоксов и консультацию основателем бутика;</li>
          <li>Формирование транспортных накладных в курьерской службе СДЭК и экспресс-доставку по РФ;</li>
          <li>Предоставление трек-номеров отправлений, сверку батч-кодов и фискализацию расчетов (54-ФЗ).</li>
        </ul>

        <h4>4. Безопасность и локализация баз данных (242-ФЗ)</h4>
        <p>4.1. В соответствии с Федеральным законом № 242-ФЗ базы данных с персональными сведениями граждан Российской Федерации размещаются на защищенных серверах, физически расположенных на территории Российской Федерации.</p>
        <p>4.2. Персональные данные не передаются третьим лицам, за исключением логистического партнера (курьерской службы СДЭК) строго в объеме, необходимом для доставки и выдачи заказа, либо по законному запросу уполномоченных органов РФ.</p>

        <h4>5. Сроки обработки и порядок отзыва согласия</h4>
        <p>5.1. Персональные данные обрабатываются до достижения целей обработки либо до момента отзыва согласия субъектом персональных данных.</p>
        <p>5.2. Согласие может быть отозвано Покупателем в любой момент путем направления электронного заявления на официальный e-mail Оператора: <strong>${email}</strong> или через канал поддержки Telegram @${tgHandle}. Срок прекращения обработки и удаления данных — не более 10 рабочих дней в соответствии со ст. 21 № 152-ФЗ.</p>

        <h4>6. Реквизиты Оператора</h4>
        <p>
          ${leg}<br>
          ОГРНИП: ${ogrn} • ИНН: ${inn}<br>
          Адрес: ${address}<br>
          Электронная почта: ${email} • Telegram: @${tgHandle}
        </p>
      </div>
    `;
  } else if (type === 'offer') {
    modalBody.innerHTML = `
      <div class="legal-doc-header">
        <span class="section-tag">Статьи 435, 437 ГК РФ • ЗоЗПП</span>
        <h3 class="legal-doc-title">Публичная оферта и условия продажи</h3>
        <p class="legal-doc-subtitle">Условия дистанционной розничной купли-продажи нишевой парфюмерии</p>
      </div>
      <div class="legal-doc-content">
        <h4>1. Общие положения и порядок акцепта</h4>
        <p>1.1. Настоящий документ представляет собой официальное предложение (публичную оферту в соответствии со ст. 435 и п. 2 ст. 437 Гражданского кодекса РФ) <strong>${leg}</strong> (далее — «Продавец») заключить договор дистанционной розничной купли-продажи селективной парфюмерии с любым дееспособным физическим лицом (далее — «Покупатель»).</p>
        <p>1.2. Каталог продукции на сайте носит информационно-ознакомительный характер и является приглашением делать оферты (п. 1 ст. 437 ГК РФ). Оформление заявки через корзину сайта является направлением оферты Покупателем, а моментом акцепта оферты и заключения договора розничной купли-продажи является подтверждение заказа менеджером интернет-магазина и оплата Покупателем.</p>

        <h4>2. Гарантия оригинальности и маркировка («Честный ЗНАК»)</h4>
        <p>2.1. Продавец гарантирует 100% подлинность и оригинальность всей реализуемой парфюмерной продукции, ее соответствие техническому регламенту ТР ТС 009/2011 «О безопасности парфюмерно-косметической продукции».</p>
        <p>2.2. Полноразмерные оригинальные флаконы реализуются с обязательным нанесением кодов цифровой маркировки государственной системы «Честный ЗНАК» (Постановление Правительства РФ № 1957). Распив (атомайзеры 3–15 мл) и тематические сеты Secret Box формируются исключительно из оригинальных сертифицированных флаконов при лабораторном декантировании с сохранением формулы.</p>
        <p>2.3. Покупателю предоставляется право предварительной сверки батч-кодов флаконов до вскрытия заводской упаковки.</p>

        <h4>3. Оплата и фискальные чеки (54-ФЗ)</h4>
        <p>3.1. Все расчеты производятся в валюте РФ (российских рублях) безналичным способом (эквайринг банковскими картами, Система быстрых платежей СБП или выставленный счет).</p>
        <p>3.2. В соответствии с требованиями Федерального закона № 54-ФЗ «О применении контрольно-кассовой техники» при совершении платежа Покупателю в обязательном порядке формируется и направляется электронный кассовый чек на указанный e-mail или номер телефона.</p>

        <h4>4. Доставка</h4>
        <p>4.1. Доставка осуществляется курьерской службой СДЭК (до пункта выдачи ПВЗ или курьером до двери) по всей России, а также курьером по Москве. При сумме заказа от ${freeThreshold} доставка до ПВЗ СДЭК предоставляется бесплатно.</p>

        <h4>5. Интеллектуальная собственность</h4>
        <p>5.1. Все товарные знаки, знаки обслуживания, фирменные наименования парфюмерных брендов и домов, упоминаемые в каталоге, принадлежат их законным правообладателям и используются исключительно для индивидуализации предлагаемых оригинальных товаров в рамках принципа исчерпания исключительных прав (ст. 1487 ГК РФ).</p>

        <h4>6. Реквизиты Продавца</h4>
        <p>
          ${leg}<br>
          ОГРНИП: ${ogrn} • ИНН: ${inn}<br>
          Электронная почта: ${email} • Telegram: @${tgHandle}
        </p>
      </div>
    `;
  } else if (type === 'returns') {
    modalBody.innerHTML = `
      <div class="legal-doc-header">
        <span class="section-tag">Постановление Правительства РФ № 2463 • ст. 26.1 ЗоЗПП</span>
        <h3 class="legal-doc-title">Регламент обмена и возврата товаров</h3>
        <p class="legal-doc-subtitle">Правовые стандарты возврата парфюмерно-косметической продукции при дистанционной торговле</p>
      </div>
      <div class="legal-doc-content">
        <h4>1. Нормативная база дистанционной торговли</h4>
        <p>1.1. Порядок возврата и обмена товаров в интернет-магазине VOLODIUM PARFUM регулируется Законом РФ «О защите прав потребителей» (включая <strong>статью 26.1 «Дистанционный способ продажи товара»</strong>) и <strong>Постановлением Правительства РФ от 31.12.2020 № 2463</strong>.</p>

        <h4>2. Возврат товара надлежащего качества (ст. 26.1 ЗоЗПП)</h4>
        <p>2.1. При дистанционном способе продажи Покупатель вправе отказаться от товара надлежащего качества в любое время до его передачи, а после передачи товара — <strong>в течение 7 (семи) календарных дней</strong>.</p>
        <p>2.2. <strong>Обязательные условия возврата товара надлежащего качества:</strong></p>
        <ul>
          <li>Сохранен товарный вид, потребительские свойства и фабричная упаковка;</li>
          <li>Полная целостность оригинальной заводской защитной слюды (пленки), контрольных стикеров и пломб производителя;</li>
          <li>Отсутствие каких-либо следов вскрытия, распыления или использования аромата;</li>
          <li>Наличие документа либо электронного подтверждения покупки (кассовый чек 54-ФЗ, номер заказа).</li>
        </ul>
        <p>2.3. В соответствии с санитарно-гигиеническими нормами и Постановлением Правительства РФ № 2463, парфюмерно-косметическая продукция с нарушенной заводской слюдой/упаковкой, следами распыления, а также индивидуально декантированные атомайзеры и вскрытые аромабоксы <strong>возврату и обмену не подлежат</strong> в связи с утратой потребительских свойств.</p>

        <h4>3. Гарантии целостности при транспортировке курьерской службой СДЭК</h4>
        <p>3.1. Интернет-магазин VOLODIUM PARFUM использует усиленную многослойную премиальную упаковку, защищающую флаконы от механических повреждений и температурных колебаний в процессе пересылки.</p>
        <p>3.2. При получении заказа в ПВЗ СДЭК или от курьера Покупатель имеет право осмотреть целостность транспортировочной коробки. В случае выявления повреждения флакона или механического боя при доставке совместно с сотрудником СДЭК составляется коммерческий акт, после чего VOLODIUM PARFUM производит мгновенную бесплатную повторную отправку либо 100% возврат денежных средств.</p>

        <h4>4. Порядок оформления возврата и сроки</h4>
        <p>4.1. Для оформления возврата Покупатель направляет заявление на e-mail: <strong>${email}</strong> или в Telegram @${tgHandle} с приложением фотографий заводской упаковки, батч-кодов и чека.</p>
        <p>4.2. Возврат денежных средств осуществляется в течение 10 дней с момента поступления возвращенного товара на склад Продавца.</p>
      </div>
    `;
  }

  modalBackdrop.classList.add('active');
  document.body.style.overflow = 'hidden';
};

window.closeLegalDoc = function() {
  const modalBackdrop = document.getElementById('legalModalBackdrop');
  if (modalBackdrop) {
    modalBackdrop.classList.remove('active');
  }
  document.body.style.overflow = '';
};

// Close legal modal on backdrop click
document.addEventListener('click', (e) => {
  const modalBackdrop = document.getElementById('legalModalBackdrop');
  if (modalBackdrop && e.target === modalBackdrop) {
    closeLegalDoc();
  }
});

// Close modals on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeLegalDoc();
    closeProductModal();
    const checkoutModal = document.getElementById('checkoutModalBackdrop');
    if (checkoutModal && checkoutModal.classList.contains('active')) {
      checkoutModal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }
});

function initCookieBanner() {
  try {
    if (!localStorage.getItem('volodium_cookie_consent')) {
      const banner = document.getElementById('volodiumCookieBanner');
      if (banner) {
        setTimeout(() => {
          banner.style.display = 'flex';
        }, 1200);
      }
    }
  } catch (e) {}
}

window.acceptVolodiumCookies = function() {
  try {
    localStorage.setItem('volodium_cookie_consent', 'true');
  } catch (e) {}
  const banner = document.getElementById('volodiumCookieBanner');
  if (banner) {
    banner.style.opacity = '0';
    banner.style.transform = 'translate(-50%, 20px)';
    setTimeout(() => {
      banner.style.display = 'none';
    }, 300);
  }
};

/* ==========================================================================
   10. Helper Utilities & Toast System
   ========================================================================== */
function formatPrice(val) {
  if (val == null || isNaN(val)) return '0\u00A0₽';
  return new Intl.NumberFormat('ru-RU').format(val).replace(/\s+/g, '\u00A0') + '\u00A0₽';
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[m]);
}

function showToast(msg, duration = 3500) {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `
    <span class="toast-sparkle" style="color: var(--gold-primary);">✦</span>
    <span class="toast-text">${escapeHtml(msg)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = window.innerWidth <= 768 ? 'translateY(-16px)' : 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Secret Boxes Mobile Carousel Sync
window.scrollToSecretCard = function(index) {
  const grid = document.querySelector('.secret-grid');
  if (!grid) return;
  const cards = grid.querySelectorAll('.secret-card');
  if (cards[index]) {
    cards[index].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
};

function initSecretBoxesCarousel() {
  const grid = document.querySelector('.secret-grid');
  if (!grid) return;
  const cards = grid.querySelectorAll('.secret-card');
  const tabs = document.querySelectorAll('.secret-tab-btn');
  const dots = document.querySelectorAll('.secret-dot');

  let ticking = false;
  grid.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const gridCenter = grid.scrollLeft + grid.clientWidth / 2;
        let closestIndex = 0;
        let minDistance = Infinity;

        cards.forEach((card, idx) => {
          const cardCenter = card.offsetLeft + card.clientWidth / 2;
          const dist = Math.abs(gridCenter - cardCenter);
          if (dist < minDistance) {
            minDistance = dist;
            closestIndex = idx;
          }
        });

        tabs.forEach((tab, idx) => {
          const isActive = idx === closestIndex;
          tab.classList.toggle('active', isActive);
          tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });

        dots.forEach((dot, idx) => {
          dot.classList.toggle('active', idx === closestIndex);
        });

        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

function initReviewsFilter() {
  const filterBar = document.querySelector('.reviews-filter-bar');
  const grid = document.querySelector('.reviews-editorial-grid');
  if (!filterBar || !grid) return;

  const buttons = filterBar.querySelectorAll('.reviews-filter-btn');
  const cards = grid.querySelectorAll('.review-editorial-card');

  let photoCount = 0;
  let textCount = 0;

  cards.forEach(card => {
    const hasPhoto = card.getAttribute('data-has-photo') === 'true' || !!card.querySelector('.rec-photo-thumb');
    card.setAttribute('data-has-photo', hasPhoto ? 'true' : 'false');
    if (hasPhoto) photoCount++;
    else textCount++;
  });

  const allCountBadge = filterBar.querySelector('[data-review-filter="all"] .rfb-count');
  const photoCountBadge = filterBar.querySelector('[data-review-filter="photo"] .rfb-count');
  const textCountBadge = filterBar.querySelector('[data-review-filter="text"] .rfb-count');
  if (allCountBadge) allCountBadge.textContent = cards.length;
  if (photoCountBadge) photoCountBadge.textContent = photoCount;
  if (textCountBadge) textCountBadge.textContent = textCount;

  buttons.forEach(btn => {
    btn.onclick = () => {
      const filter = btn.getAttribute('data-review-filter');
      buttons.forEach(b => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });

      cards.forEach(card => {
        const hasPhoto = card.getAttribute('data-has-photo') === 'true';
        let show = true;
        if (filter === 'photo') show = hasPhoto;
        else if (filter === 'text') show = !hasPhoto;

        if (show) {
          card.classList.remove('rec-card--hidden');
          card.style.opacity = '0';
          card.style.transform = 'translateY(12px)';
          requestAnimationFrame(() => {
            card.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
          });
        } else {
          card.classList.add('rec-card--hidden');
        }
      });

      // Update mobile carousel dots & reset scroll
      initReviewsCarousel();
      grid.scrollTo({ left: 0, behavior: 'smooth' });
    };
  });
}

function initReviewsCarousel() {
  const grid = document.querySelector('.reviews-editorial-grid');
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll('.review-editorial-card')).filter(c => !c.classList.contains('rec-card--hidden'));
  const dotsNav = document.getElementById('reviewsDotsNav');

  if (dotsNav) {
    if (cards.length > 1) {
      dotsNav.style.display = '';
      dotsNav.innerHTML = '';
      cards.forEach((_, idx) => {
        const dot = document.createElement('span');
        dot.className = 'reviews-dot' + (idx === 0 ? ' active' : '');
        dot.dataset.index = idx;
        dot.addEventListener('click', () => {
          if (cards[idx]) {
            cards[idx].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          }
        });
        dotsNav.appendChild(dot);
      });
    } else {
      dotsNav.innerHTML = '';
      dotsNav.style.display = 'none';
      return;
    }
  }

  const dots = dotsNav ? dotsNav.querySelectorAll('.reviews-dot') : [];
  if (!dots.length) return;

  let ticking = false;
  if (!grid._hasReviewsScrollListener) {
    grid._hasReviewsScrollListener = true;
    grid.addEventListener('scroll', () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const visibleCards = Array.from(grid.querySelectorAll('.review-editorial-card')).filter(c => !c.classList.contains('rec-card--hidden'));
          const currentDots = dotsNav ? dotsNav.querySelectorAll('.reviews-dot') : [];
          if (!visibleCards.length || !currentDots.length) {
            ticking = false;
            return;
          }

          const gridCenter = grid.scrollLeft + grid.clientWidth / 2;
          let closestIndex = 0;
          let minDistance = Infinity;

          visibleCards.forEach((card, idx) => {
            const cardCenter = card.offsetLeft + card.clientWidth / 2;
            const dist = Math.abs(gridCenter - cardCenter);
            if (dist < minDistance) {
              minDistance = dist;
              closestIndex = idx;
            }
          });

          currentDots.forEach((dot, idx) => {
            dot.classList.toggle('active', idx === closestIndex);
          });

          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });
  }
}

function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      const targetId = this.getAttribute('href');
      if (!targetId || targetId === '#' || targetId === '#opencart') return;
      const targetEl = document.querySelector(targetId);
      if (targetEl) {
        e.preventDefault();
        targetEl.scrollIntoView({ behavior: 'smooth' });
        // Close Saisei menu if open
        if (typeof closeSaiseiMenu === 'function') closeSaiseiMenu();
      }
    });
  });
}

/* ==========================================================================
   Bespoke Volodium Boutique Drawer Controller (100% Volodium Identity)
   ========================================================================== */
function initVolodiumDrawer() {
  const menuBtn = document.getElementById('volodiumMenuBtn') || document.getElementById('saiseiMenuBtn');
  const drawerOverlay = document.getElementById('volodiumDrawer') || document.getElementById('saiseiMenuOverlay');
  const closeBtn = document.getElementById('vDrawerCloseBtn') || document.getElementById('smoCleanCloseBtn');
  const labelEl = menuBtn ? menuBtn.querySelector('.vmt-label, .smt-label') : null;

  function openDrawer() {
    if (!drawerOverlay) return;
    drawerOverlay.classList.add('is-open');
    drawerOverlay.setAttribute('aria-hidden', 'false');
    if (menuBtn) {
      menuBtn.classList.add('is-active');
      menuBtn.setAttribute('aria-expanded', 'true');
      if (labelEl) labelEl.textContent = 'ЗАКРЫТЬ';
    }
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    if (!drawerOverlay) return;
    drawerOverlay.classList.remove('is-open');
    drawerOverlay.setAttribute('aria-hidden', 'true');
    if (menuBtn) {
      menuBtn.classList.remove('is-active');
      menuBtn.setAttribute('aria-expanded', 'false');
      if (labelEl) labelEl.textContent = 'МЕНЮ';
    }
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
  }

  function toggleDrawer(force) {
    if (typeof force === 'boolean') {
      if (force) openDrawer();
      else closeDrawer();
      return;
    }
    if (drawerOverlay && drawerOverlay.classList.contains('is-open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }

  if (menuBtn) {
    menuBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleDrawer();
    };
  }

  if (closeBtn) {
    closeBtn.onclick = (e) => {
      e.preventDefault();
      closeDrawer();
    };
  }

  const drawerBackdrop = drawerOverlay ? drawerOverlay.querySelector('.v-drawer-backdrop') : null;
  if (drawerBackdrop) {
    drawerBackdrop.onclick = (e) => {
      e.preventDefault();
      closeDrawer();
    };
  }

  if (drawerOverlay) {
    drawerOverlay.querySelectorAll('.v-drawer-link, .smo-clean-link').forEach(link => {
      link.addEventListener('click', () => {
        closeDrawer();
      });
    });
  }

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (drawerOverlay && drawerOverlay.classList.contains('is-open')) {
        closeDrawer();
      }
      closeBusinessCardModal();
    }
  });

  window.toggleVolodiumMenu = toggleDrawer;
  window.openVolodiumMenu = openDrawer;
  window.closeVolodiumMenu = closeDrawer;
  // Backward compatibility aliases
  window.openSaiseiMenu = openDrawer;
  window.closeSaiseiMenu = closeDrawer;
  window.toggleSaiseiMenu = toggleDrawer;
}

function switchTesterExpertImg(btn, src) {
  const img = document.getElementById('testerExpertImg');
  if (img) {
    img.style.opacity = '0.3';
    setTimeout(() => {
      img.src = src;
      img.style.opacity = '1';
    }, 140);
  }
  const tabs = btn && btn.parentElement ? btn.parentElement.querySelectorAll('.tec-tab') : [];
  tabs.forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
}
window.switchTesterExpertImg = switchTesterExpertImg;

/* ==========================================================================
   Business Card Print Center & QR Modal Controller
   ========================================================================== */
function openBusinessCardModal() {
  if (typeof closeSaiseiMenu === 'function') closeSaiseiMenu();
  const backdrop = document.getElementById('businessCardModalBackdrop');
  if (backdrop) {
    backdrop.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    if (typeof playChime === 'function') playChime(640);
  }
}

function closeBusinessCardModal() {
  const backdrop = document.getElementById('businessCardModalBackdrop');
  if (backdrop) {
    backdrop.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function switchCardPreview(side) {
  const backView = document.getElementById('cardBackView');
  const frontView = document.getElementById('cardFrontView');
  const btnBack = document.getElementById('btnCardBackTab');
  const btnFront = document.getElementById('btnCardFrontTab');

  if (side === 'front') {
    if (backView) backView.style.display = 'none';
    if (frontView) frontView.style.display = 'block';
    if (btnBack) btnBack.classList.remove('active');
    if (btnFront) btnFront.classList.add('active');
  } else {
    if (frontView) frontView.style.display = 'none';
    if (backView) backView.style.display = 'block';
    if (btnFront) btnFront.classList.remove('active');
    if (btnBack) btnBack.classList.add('active');
  }
}

window.openBusinessCardModal = openBusinessCardModal;
window.closeBusinessCardModal = closeBusinessCardModal;
window.switchCardPreview = switchCardPreview;

/* ==========================================================================
   PERFUME QUESTIONNAIRE CONTROLLER (Парфюмерная Анкета Владимира Вацика)
   ========================================================================== */
let currentQuizStep = 1;
const quizState = {
  gender: 'Для женщины',
  occasion: 'На каждый день',
  vibe: 'Чувственность & Магнетизм',
  sillage: 'Интеллигентный шлейф (2.0 м)',
  sweetness: 'Умеренная сладость (50%)',
  families: ['Белоцветочные', 'Древесные & Уд'],
  name: '',
  telegram: '',
  tabooCustom: '',
  budget: ''
};

function initQuiz() {
  const quizForm = document.getElementById('quizForm');
  if (!quizForm) return;

  // Setup tactile cards (Steps 1, 2, 3)
  document.querySelectorAll('.quiz-tactile-card').forEach(card => {
    card.addEventListener('click', () => {
      const parentGrid = card.closest('.quiz-tactile-grid');
      if (parentGrid) {
        parentGrid.querySelectorAll('.quiz-tactile-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        const qKey = parentGrid.dataset.question;
        if (qKey && card.dataset.val) {
          quizState[qKey] = card.dataset.val;
        }
      }
      if (typeof playChime === 'function') playChime(520);
    });
  });

  // Setup sillage radar cards (Step 4)
  document.querySelectorAll('.quiz-sillage-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.quiz-sillage-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      if (card.dataset.val) quizState.sillage = card.dataset.val;
      if (typeof playChime === 'function') playChime(580);
    });
  });

  // Setup sweetness meter cards (Step 5)
  document.querySelectorAll('.quiz-sweetness-cards .quiz-meter-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.quiz-sweetness-cards .quiz-meter-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      if (card.dataset.val) quizState.sweetness = card.dataset.val;
      if (typeof playChime === 'function') playChime(500);
    });
  });

  // Setup family cards (Step 6 - Multi-select)
  document.querySelectorAll('.quiz-family-card').forEach(card => {
    card.addEventListener('click', () => {
      card.classList.toggle('selected');
      const selectedFamilies = Array.from(document.querySelectorAll('.quiz-family-card.selected'))
        .map(c => c.dataset.family)
        .filter(Boolean);
      quizState.families = selectedFamilies;
      if (typeof playChime === 'function') playChime(600);
    });
  });

  // Global step navigation methods
  window.quizNextStep = function(fromStep) {
    goToQuizStep(fromStep + 1);
  };

  window.quizPrevStep = function(fromStep) {
    goToQuizStep(fromStep - 1);
  };

  window.finishQuizAndShowResult = function() {
    const nameInput = document.getElementById('quizName');
    const tgInput = document.getElementById('quizTelegram');

    if (nameInput && !nameInput.value.trim()) {
      showToast('Пожалуйста, укажите ваше имя');
      nameInput.focus();
      return;
    }

    if (tgInput && !tgInput.value.trim()) {
      showToast('Пожалуйста, укажите Telegram или телефон для связи');
      tgInput.focus();
      return;
    }

    const quizConsent = document.getElementById('quizConsent');
    if (quizConsent && !quizConsent.checked) {
      showToast('Необходимо подтвердить согласие на обработку персональных данных (152-ФЗ)');
      quizConsent.focus();
      return;
    }

    quizState.name = nameInput ? nameInput.value.trim() : 'Гость';
    quizState.telegram = tgInput ? tgInput.value.trim() : '';
    const tabooInput = document.getElementById('quizTabooCustom');
    quizState.tabooCustom = tabooInput ? tabooInput.value.trim() : '';
    const budgetInput = document.getElementById('quizBudget');
    quizState.budget = budgetInput ? budgetInput.value.trim() : '';

    // Populate result card summary items
    const elGender = document.getElementById('resSummaryGender');
    const elOccasion = document.getElementById('resSummaryOccasion');
    const elVibe = document.getElementById('resSummaryVibe');
    const elSillage = document.getElementById('resSummarySillage');
    const elSweetness = document.getElementById('resSummarySweetness');
    const elFamilies = document.getElementById('resSummaryFamilies');
    const elBudget = document.getElementById('resSummaryBudget');
    const elTitle = document.getElementById('quizSummaryTitle');

    if (elGender) elGender.textContent = quizState.gender;
    if (elOccasion) elOccasion.textContent = quizState.occasion;
    if (elVibe) elVibe.textContent = quizState.vibe;
    if (elSillage) elSillage.textContent = quizState.sillage;
    if (elSweetness) elSweetness.textContent = quizState.sweetness;
    if (elFamilies) elFamilies.textContent = quizState.families.length > 0 ? quizState.families.join(', ') : 'Индивидуально';
    if (elBudget) elBudget.textContent = quizState.budget || 'Любой комфортный';
    if (elTitle) elTitle.textContent = `Карта звучания для ${quizState.name}`;

    goToQuizStep(8);
  };
}

function goToQuizStep(step) {
  if (step < 1 || step > 8) return;
  currentQuizStep = step;

  // Toggle active step
  document.querySelectorAll('.quiz-step').forEach(s => {
    const sNum = parseInt(s.dataset.step, 10);
    s.classList.toggle('active', sNum === step);
  });

  // Step labels and percentages
  const stepLabels = {
    1: 'Вопрос 1 из 7: Кому подбираем аромат?',
    2: 'Вопрос 2 из 7: Главный повод и обстановка',
    3: 'Вопрос 3 из 7: Желаемое впечатление и шлейф',
    4: 'Вопрос 4 из 7: Комфортная дистанция (Sillage)',
    5: 'Вопрос 5 из 7: Уровень сладости в композиции',
    6: 'Вопрос 6 из 7: Любимые семейства нот',
    7: 'Вопрос 7 из 7: Ваши контакты и пожелания',
    8: 'Ваш ольфакторный профиль сформирован'
  };
  const percentages = {
    1: '14%',
    2: '28%',
    3: '42%',
    4: '57%',
    5: '71%',
    6: '85%',
    7: '100%',
    8: '100%'
  };

  const labelEl = document.getElementById('quizStepLabel');
  const percentEl = document.getElementById('quizProgressPercent');
  const fillEl = document.getElementById('quizProgressFill');

  if (labelEl) labelEl.textContent = stepLabels[step] || '';
  if (percentEl) percentEl.textContent = percentages[step] || '100%';
  if (fillEl) fillEl.style.width = percentages[step] || '100%';

  if (typeof playChime === 'function') playChime(460 + step * 35);

  // Smooth scroll quiz card into view
  const wizardCard = document.querySelector('.quiz-wizard-card');
  if (wizardCard) {
    const rect = wizardCard.getBoundingClientRect();
    if (rect.top < 0 || rect.top > 250) {
      wizardCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

function collectQuizData() {
  const genderEl = document.querySelector('.quiz-tactile-grid[data-question="gender"] .quiz-tactile-card.selected');
  const occasionEl = document.querySelector('.quiz-tactile-grid[data-question="occasion"] .quiz-tactile-card.selected');
  const vibeEl = document.querySelector('.quiz-tactile-grid[data-question="vibe"] .quiz-tactile-card.selected');
  const sillageEl = document.querySelector('.quiz-sillage-card.selected');
  const sweetnessEl = document.querySelector('.quiz-sweetness-cards .quiz-meter-card.selected');
  const familyEls = Array.from(document.querySelectorAll('.quiz-family-card.selected')).map(c => c.dataset.family).filter(Boolean);

  const name = document.getElementById('quizName')?.value.trim() || quizState.name || 'Гость';
  const telegram = document.getElementById('quizTelegram')?.value.trim() || quizState.telegram || '';
  const taboo = document.getElementById('quizTabooCustom')?.value.trim() || quizState.tabooCustom || 'Нет табу';
  const budget = document.getElementById('quizBudget')?.value.trim() || quizState.budget || '';

  return {
    name,
    gender: genderEl?.dataset.val || quizState.gender,
    occasion: occasionEl?.dataset.val || quizState.occasion,
    vibe: vibeEl?.dataset.val || quizState.vibe,
    sillage: sillageEl?.dataset.val || quizState.sillage,
    sweetness: sweetnessEl?.dataset.val || quizState.sweetness,
    families: familyEls.length > 0 ? familyEls : quizState.families,
    taboo,
    budget,
    telegram
  };
}

window.submitQuizToTelegram = function() {
  const data = collectQuizData();
  if (!data.telegram) {
    showToast('Пожалуйста, укажите ваш Telegram или телефон');
    goToQuizStep(7);
    const tgInput = document.getElementById('quizTelegram');
    if (tgInput) tgInput.focus();
    return;
  }

  const lines = [
    `✨ *ПАРФЮМЕРНАЯ АНКЕТА VOLODIUM* ✨`,
    ``,
    `👤 *Имя:* ${data.name}`,
    `💎 *Профиль:* ${data.gender}`,
    `🎯 *Главный повод:* ${data.occasion}`,
    `🔥 *Атмосфера / Шлейф:* ${data.vibe}`,
    `💨 *Дистанция шлейфа:* ${data.sillage}`,
    `🍬 *Сладость:* ${data.sweetness}`,
    `🌸 *Любимые семейства нот:* ${data.families.join(', ')}`,
    `🚫 *Ноты-табу (исключить):* ${data.taboo}`,
    `💰 *Бюджет на аромабокс/аромат:* ${data.budget || 'Не указан'}`,
    ``,
    `📱 *Контакт:* ${data.telegram}`
  ];

  const fullText = lines.join('\n');
  const encoded = encodeURIComponent(fullText);
  const tgHandle = encodeURIComponent((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');
  const tgUrl = `https://t.me/${tgHandle}?text=${encoded}`;

  if (typeof playChime === 'function') playChime(660);
  showToast('Ольфакторный паспорт сформирован! Открываем диалог с Владимиром...');

  setTimeout(() => {
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
  }, 400);
};

window.attachQuizToSecretBox = function() {
  const data = collectQuizData();
  try {
    sessionStorage.setItem('vp_quiz_answers', JSON.stringify(data));
  } catch (e) {}

  if (typeof playChime === 'function') playChime(580);
  showToast('Анкета прикреплена к Secret Box! Выберите подходящий объем сета');

  const secretSection = document.getElementById('secret-boxes');
  if (secretSection) {
    secretSection.scrollIntoView({ behavior: 'smooth' });
  }
};

/* ==========================================================================
   GIFT CERTIFICATES STUDIO CONTROLLER (Подарочные сертификаты)
   ========================================================================== */
let certState = {
  format: 'digital', // 'digital' or 'physical'
  recipient: '',
  amount: 10000,
  serviceKey: 'consultation',
  serviceTitle: 'Индивидуальный парфюмерный гардероб',
  greeting: '',
  code: 'VOL-' + Math.floor(1000 + Math.random() * 9000)
};

let certIsFlipped = false;

window.toggleCertFlip = function(e) {
  if (e) {
    e.stopPropagation();
  }
  const card = document.getElementById('certCard3d');
  if (!card) return;

  certIsFlipped = !certIsFlipped;
  card.classList.toggle('flipped', certIsFlipped);

  const baseRotY = certIsFlipped ? 180 : 0;
  card.style.transform = `perspective(1200px) rotateX(0deg) rotateY(${baseRotY}deg) scale3d(1, 1, 1)`;

  const glare = document.getElementById('certFoilGlare');
  if (glare) {
    glare.style.opacity = '0';
  }
};

function initCertificates() {
  const scene = document.getElementById('cert3dScene');
  const card = document.getElementById('certCard3d');
  const glare = document.getElementById('certFoilGlare');

  if (!card) return;

  // 1. 3D Perspective Tilt on Mousemove with Flip Awareness
  if (scene) {
    scene.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = -((y - centerY) / centerY) * 10;
      const tiltY = ((x - centerX) / centerX) * 10;
      const baseRotY = certIsFlipped ? 180 : 0;
      const finalRotY = certIsFlipped ? baseRotY - tiltY : tiltY;

      card.style.transform = `perspective(1200px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${finalRotY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;

      if (glare && !certIsFlipped) {
        const glareX = (x / rect.width) * 100;
        const glareY = (y / rect.height) * 100;
        glare.style.setProperty('--glare-x', `${glareX}%`);
        glare.style.setProperty('--glare-y', `${glareY}%`);
        glare.style.opacity = '1';
      } else if (glare) {
        glare.style.opacity = '0';
      }
    });

    scene.addEventListener('mouseleave', () => {
      const baseRotY = certIsFlipped ? 180 : 0;
      card.style.transform = `perspective(1200px) rotateX(0deg) rotateY(${baseRotY}deg) scale3d(1, 1, 1)`;
      if (glare) {
        glare.style.opacity = '0';
      }
    });
  }

  // 2. Gyroscope support for mobile tilt with Flip Awareness
  if (window.DeviceOrientationEvent && window.innerWidth <= 768) {
    window.addEventListener('deviceorientation', (e) => {
      if (e.beta !== null && e.gamma !== null) {
        const tiltX = Math.min(Math.max((e.beta - 45) * 0.3, -8), 8);
        const tiltY = Math.min(Math.max(e.gamma * 0.3, -8), 8);
        const baseRotY = certIsFlipped ? 180 : 0;
        const finalRotY = certIsFlipped ? baseRotY - tiltY : tiltY;
        card.style.transform = `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${finalRotY.toFixed(2)}deg)`;
      }
    });
  }

  // 3. Recipient Name Live Sync
  const recipientInput = document.getElementById('certRecipientInput');
  if (recipientInput) {
    recipientInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      certState.recipient = val;
      const displayEl = document.getElementById('certLiveRecipient');
      if (displayEl) displayEl.textContent = val || 'Для тебя';
    });
  }

  // 4. Custom Amount Input Live Sync
  const customAmountInput = document.getElementById('certCustomAmount');
  if (customAmountInput) {
    customAmountInput.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (val && val >= 500) {
        document.querySelectorAll('.cert-preset-btn').forEach(btn => btn.classList.remove('active'));
        updateCertPrice(val);
      }
    });
  }

  // 5. Service Radio Options
  document.querySelectorAll('.cert-service-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      document.querySelectorAll('.cert-service-opt').forEach(o => o.classList.remove('active'));
      opt.classList.add('active');
      const radio = opt.querySelector('input[type="radio"]');
      if (radio) {
        radio.checked = true;
        window.setCertService(radio.value);
      }
    });
  });

  // Global methods
  window.setCertFormat = function(fmt) {
    certState.format = fmt;
    document.querySelectorAll('.cert-format-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.format === fmt);
    });
    playChime(500);
  };

  window.setCertAmount = function(amount) {
    certState.amount = amount;
    document.querySelectorAll('.cert-preset-btn').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.amount, 10) === amount);
    });
    const customInput = document.getElementById('certCustomAmount');
    if (customInput) customInput.value = '';
    updateCertPrice(amount);
    playChime(560);
  };

  window.setCertService = function(serviceKey) {
    certState.serviceKey = serviceKey;
    const services = {
      consultation: 'Индивидуальный парфюмерный гардероб',
      deposit: 'Депозит на коллекцию магазина',
      secret_box: 'Персональный Secret Box Владимира Вацика'
    };
    certState.serviceTitle = services[serviceKey] || services.consultation;
    const displayEl = document.getElementById('certLiveService');
    if (displayEl) displayEl.textContent = certState.serviceTitle;
    playChime(520);
  };

  window.addCertificateToCart = function() {
    const greeting = document.getElementById('certGreetingInput')?.value.trim() || '';
    const certItem = {
      id: `cert-${Date.now()}`,
      name: certState.recipient ? `Подарочный сертификат «${certState.recipient}»` : 'Подарочный сертификат Volodium',
      brand: 'VOLODIUM PARFUM',
      category: 'certificate',
      price: certState.amount,
      prices: { standard: certState.amount },
      image: 'assets/img/certificates/cert_vladimir_official.jpg',
      format: certState.format === 'digital' ? 'Электронный' : 'Фирменный тубус с сургучом',
      recipient: certState.recipient || 'Для близкого человека',
      service: certState.serviceTitle,
      greeting: greeting,
      code: certState.code
    };

    addItemToCart(certItem, certState.format === 'digital' ? 'электронный' : 'тубус с сургучом');
    openCart();
    playChime(660);
  };

  window.orderCertInTelegram = function() {
    const greeting = document.getElementById('certGreetingInput')?.value.trim();
    const fmtLabel = certState.format === 'digital' ? 'Электронный (Telegram / PDF)' : 'Фирменный конверт/тубус с сургучной печатью';

    const text = [
      `🎁 *ЗАКАЗ ПОДАРОЧНОГО СЕРТИФИКАТА VOLODIUM* 🎁`,
      ``,
      `👤 *Кому:* ${certState.recipient || 'Для близкого человека'}`,
      `💰 *Сумма депозита:* ${formatPrice(certState.amount)}`,
      `📦 *Формат:* ${fmtLabel}`,
      `🎯 *На услугу:* ${certState.serviceTitle}`,
      greeting ? `💌 *Пожелание на вкладыше:* ${greeting}` : '',
      `🔑 *Код активации:* ${certState.code}`
    ].filter(Boolean).join('\n');

    const tgHandle = encodeURIComponent((ACTIVE_CONTACTS && ACTIVE_CONTACTS.telegramHandle) || 'volodiumparfum');
    const tgUrl = `https://t.me/${tgHandle}?text=${encodeURIComponent(text)}`;
    playChime(660);
    showToast('Переходим в Telegram для оформления сертификата...');
    setTimeout(() => {
      window.open(tgUrl, '_blank', 'noopener,noreferrer');
    }, 400);
  };
}

function updateCertPrice(amount) {
  certState.amount = amount;
  const depositLiveEl = document.getElementById('certLiveDeposit');
  const sumDisplayEl = document.getElementById('certSumDisplay');

  if (depositLiveEl) {
    depositLiveEl.textContent = `${amount.toLocaleString('ru-RU')} ₽`;
  }
  if (sumDisplayEl) {
    sumDisplayEl.textContent = formatPrice(amount);
  }
}

/* ==========================================================================
   Quick Search & Wishlist Controller (2026 Refined Storefront)
   ========================================================================== */
function openQuickSearch() {
  const overlay = document.getElementById('quickSearchOverlay');
  const input = document.getElementById('quickSearchInput');
  if (overlay) {
    overlay.classList.add('active');
    overlay.setAttribute('aria-hidden', 'false');
    setTimeout(() => {
      if (input) {
        input.focus();
        input.select();
      }
    }, 100);
  }
}

function closeQuickSearch() {
  const overlay = document.getElementById('quickSearchOverlay');
  if (overlay) {
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeQuickSearch();
  }
});

// Quick Search Input Listener
document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('quickSearchInput');
  const resultsContainer = document.getElementById('quickSearchResults');
  if (searchInput && resultsContainer) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      if (!q) {
        resultsContainer.innerHTML = `
          <div style="padding: 1.5rem; text-align: center; color: #888; font-size: 0.9rem;">
            Начните вводить название аромата или бренд...
          </div>
        `;
        return;
      }

      if (typeof PERFUMES_DATA === 'undefined' || !Array.isArray(PERFUMES_DATA)) return;

      const matches = PERFUMES_DATA.filter(p => {
        const title = (p.fullTitle || (p.brand + ' ' + p.name)).toLowerCase();
        const brand = (p.brand || '').toLowerCase();
        const desc = (p.description || '').toLowerCase();
        return title.includes(q) || brand.includes(q) || desc.includes(q);
      }).slice(0, 8);

      if (matches.length === 0) {
        resultsContainer.innerHTML = `
          <div style="padding: 1.5rem; text-align: center; color: #888; font-size: 0.9rem;">
            Ничего не найдено по запросу «${escapeHtml(q)}»
          </div>
        `;
        return;
      }

      resultsContainer.innerHTML = matches.map(p => {
        const title = p.fullTitle || (p.brand + ' ' + p.name);
        const price = (p.prices && p.prices['3ml']) ? `от ${p.prices['3ml']} ₽` : '';
        const img = p.image || 'assets/images/perfumes/ganymede.jpg';
        return `
          <a href="catalog.html?search=${encodeURIComponent(p.name || p.brand)}" class="qsd-item" onclick="closeQuickSearch()">
            <img src="${img}" alt="${escapeHtml(title)}" class="qsd-thumb" loading="lazy">
            <div class="qsd-info">
              <div class="qsd-title">${escapeHtml(title)}</div>
              <div class="qsd-meta">${escapeHtml(p.brand || '')}</div>
            </div>
            ${price ? `<div class="qsd-price">${price}</div>` : ''}
          </a>
        `;
      }).join('');
    });
  }

  updateWishlistBadges();
});

// Wishlist System
function getWishlist() {
  try {
    return JSON.parse(localStorage.getItem('vp_favorites') || '[]');
  } catch (e) {
    return [];
  }
}

function setWishlist(list) {
  try {
    localStorage.setItem('vp_favorites', JSON.stringify(list));
  } catch (e) {}
}

function toggleWishlist(perfumeId, e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  let list = getWishlist();
  const idx = list.indexOf(perfumeId);
  if (idx > -1) {
    list.splice(idx, 1);
    if (typeof showToast === 'function') showToast('Удалено из избранного');
  } else {
    list.push(perfumeId);
    if (typeof showToast === 'function') showToast('Добавлено в избранное ❤️');
  }
  setWishlist(list);
  updateWishlistBadges();

  if (typeof currentCategory !== 'undefined' && currentCategory === 'favorites' && typeof renderCatalog === 'function') {
    renderCatalog(false);
  }
}

function updateWishlistBadges() {
  const list = getWishlist();
  const count = list.length;
  const badge = document.getElementById('wishlistCountBadge');
  if (badge) {
    if (count > 0) {
      badge.textContent = count;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  }

  const tabFavCount = document.getElementById('tabFavCount');
  if (tabFavCount) {
    if (count > 0) {
      tabFavCount.textContent = count;
      tabFavCount.style.display = 'inline-flex';
    } else {
      tabFavCount.style.display = 'none';
    }
  }

  document.querySelectorAll('.perfume-card').forEach(card => {
    const pid = card.dataset.perfumeId || card.id.replace(/^card-/, '');
    const btn = card.querySelector('.perfume-fav-btn');
    if (btn && pid) {
      const isFav = list.includes(pid);
      btn.classList.toggle('active', isFav);
      btn.setAttribute('aria-label', isFav ? 'Удалить из избранного' : 'Добавить в избранное');
      btn.setAttribute('title', isFav ? 'Удалить из избранного' : 'В избранное');
      const svg = btn.querySelector('svg');
      if (svg) {
        svg.setAttribute('fill', isFav ? '#812020' : 'none');
        svg.setAttribute('stroke', isFav ? '#812020' : '#4A4543');
      }
    }
  });

  const modalFavBtn = document.getElementById('modalFavBtn');
  if (modalFavBtn) {
    const pid = modalFavBtn.dataset.perfumeId;
    if (pid) {
      const isFav = list.includes(pid);
      modalFavBtn.classList.toggle('active', isFav);
      const svg = modalFavBtn.querySelector('svg');
      if (svg) {
        svg.setAttribute('fill', isFav ? '#812020' : 'none');
        svg.setAttribute('stroke', isFav ? '#812020' : '#4A4543');
      }
    }
  }

  document.querySelectorAll('.bestseller-card').forEach(card => {
    const pid = card.dataset.perfumeId;
    const btn = card.querySelector('.bestseller-fav-btn');
    if (btn && pid) {
      const isFav = list.includes(pid);
      btn.classList.toggle('active', isFav);
      const svg = btn.querySelector('svg');
      if (svg) {
        svg.style.fill = isFav ? '#6B1123' : 'none';
        svg.style.stroke = isFav ? '#6B1123' : 'currentColor';
      }
    }
  });

  document.querySelectorAll('.aroma-box-card').forEach(card => {
    const pid = card.dataset.boxId;
    const btn = card.querySelector('.aroma-card-fav-btn');
    if (btn && pid) {
      const isFav = list.includes(pid);
      btn.classList.toggle('active', isFav);
      const svg = btn.querySelector('svg');
      if (svg) {
        svg.setAttribute('fill', isFav ? '#812020' : 'none');
        svg.setAttribute('stroke', isFav ? '#812020' : '#4A4543');
      }
    }
  });
}





