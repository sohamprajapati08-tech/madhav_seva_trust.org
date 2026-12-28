(() => {
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== '') node.textContent = text;
    return node;
  };

  const safeUrl = (value, allowContact = false) => {
    if (!value) return '';
    if (value.startsWith('#')) return value;
    try {
      const url = new URL(value, window.location.href);
      if (['http:', 'https:'].includes(url.protocol)) return url.href;
      if (allowContact && ['mailto:', 'tel:'].includes(url.protocol)) return url.href;
      return '';
    } catch {
      return '';
    }
  };

  const isGoogleFormUrl = value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' &&
        (url.hostname === 'forms.gle' ||
          (url.hostname === 'docs.google.com' && url.pathname.startsWith('/forms/')));
    } catch {
      return false;
    }
  };

  const REGISTRATION_CONTENT_KEY = 'home.hero.register_url';
  let registrationFormUrl = '';

  const applyContent = rows => {
    const keyElements = [...document.querySelectorAll('[data-cms-key]')];
    const hrefElements = [...document.querySelectorAll('[data-cms-href]')];
    const registrationRow = rows.find(row =>
      `${row.page}.${row.content_key}` === REGISTRATION_CONTENT_KEY);
    registrationFormUrl = registrationRow?.active && isGoogleFormUrl(registrationRow.value)
      ? safeUrl(registrationRow.value)
      : '';

    rows.forEach(row => {
      const fullKey = `${row.page}.${row.content_key}`;

      // Update href-only bindings (preserves inner spans/icons/text)
      hrefElements
        .filter(node => node.dataset.cmsHref === fullKey)
        .forEach(node => {
          if (fullKey === REGISTRATION_CONTENT_KEY) {
            node.hidden = !registrationFormUrl;
            if (registrationFormUrl && node instanceof HTMLAnchorElement) {
              node.href = registrationFormUrl;
              node.target = '_blank';
              node.rel = 'noopener noreferrer';
            }
            return;
          }
          node.hidden = !row.active;
          if (!row.active) return;
          const href = safeUrl(row.value, true);
          if (href && node instanceof HTMLAnchorElement) {
            node.href = href;
          }
        });

      // Update content bindings
      keyElements
        .filter(node => node.dataset.cmsKey === fullKey)
        .forEach(node => {
          node.hidden = !row.active;
          if (!row.active) return;
          if (row.content_type === 'image' && node instanceof HTMLImageElement) {
            const src = safeUrl(row.value);
            if (src) node.src = src;
          } else if (row.content_type === 'video' && node instanceof HTMLVideoElement) {
            const src = safeUrl(row.value);
            if (src) {
              const source = node.querySelector('source');
              if (source) {
                source.src = src;
              } else {
                node.src = src;
              }
              node.load();
            }
          } else if (row.content_type === 'url' && node instanceof HTMLAnchorElement) {
            const href = safeUrl(row.value, true);
            if (href) node.href = href;
          } else {
            node.textContent = row.value;
          }
        });
    });

    const heroVideoRow = rows.find(row => row.page === 'home' && row.content_key === 'hero.video');
    const heroVideo = document.querySelector('[data-cms-key="home.hero.video"]');
    if (heroVideo && (!heroVideoRow || !heroVideoRow.active || !String(heroVideoRow.value || '').trim())) {
      heroVideo.hidden = true;
    }

    const popupSetting = rows.find(row => row.page === 'home' && row.content_key === 'popup.enabled');
    const popup = document.querySelector('.event-popup');
    if (popup) {
      const enabled = Boolean(popupSetting && popupSetting.active && String(popupSetting.value).toLowerCase() !== 'false');
      popup.hidden = !enabled;
      if (!enabled) {
        popup.classList.remove('open');
        popup.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('menu-open');
      }
    }
  };

  const applyEventPopup = (entries, collections) => {
    const managed = collections.some(item => item.collection === 'event-popups');
    if (!managed) return;
    const existing = document.querySelector('.event-popup');
    if (!existing) return;
    const template = existing.cloneNode(true);
    existing.remove();
    document.body.classList.remove('menu-open');
    const popupRow = entries
      .filter(row => row.collection === 'event-popups' && row.published)
      .sort((left, right) => Number(left.sort_order) - Number(right.sort_order))[0];
    if (!popupRow) return;

    const popup = template;
    popup.hidden = false;
    popup.classList.remove('open');
    delete popup.dataset.autoOpened;
    popup.setAttribute('aria-hidden', 'true');
    popup.setAttribute('aria-labelledby', 'managed-event-popup-title');
    popup.querySelector('#event-popup-title')?.setAttribute('id', 'managed-event-popup-title');
    const data = popupRow.data || {};
    const setText = (key, value) => {
      const node = popup.querySelector(`[data-cms-key="home.popup.${key}"]`);
      if (node) node.textContent = value || '';
    };
    setText('badge', data.badge);
    setText('date', data.date);
    setText('title', popupRow.title);
    setText('year', data.year);
    setText('description', popupRow.description);
    setText('meta1_value', data.meta1_value);
    setText('meta1_label', data.meta1_label);
    setText('meta2_value', data.meta2_value);
    setText('meta2_label', data.meta2_label);
    setText('meta3_value', data.meta3_value);
    setText('meta3_label', data.meta3_label);
    setText('cta', data.cta);

    const image = popup.querySelector('[data-cms-key="home.popup.image"]');
    const imageUrl = safeUrl(popupRow.image_url);
    if (image && imageUrl) {
      image.src = imageUrl;
      image.alt = popupRow.title || '';
    } else {
      popup.querySelector('.event-popup-image')?.setAttribute('hidden', '');
    }
    document.body.prepend(popup);
  };

  const applyRegistrationForms = (entries, collections) => {
    const managed = collections.some(item => item.collection === 'google-forms');
    const targetUrls = new Map();
    entries
      .filter(row => row.collection === 'google-forms' && row.published && isGoogleFormUrl(row.link_url))
      .forEach(row => {
        (Array.isArray(row.data?.targets) ? row.data.targets : []).forEach(target => {
          if (!targetUrls.has(target)) targetUrls.set(target, safeUrl(row.link_url));
        });
      });

    const urlForSlot = slot => targetUrls.get(slot) || (managed ? '' : registrationFormUrl);
    const anchors = [...document.querySelectorAll('[data-cms-href="home.hero.register_url"], [data-registration-form-slot]')];
    anchors.forEach(anchor => {
      let slot = anchor.dataset.registrationFormSlot;
      if (!slot && anchor.dataset.i18n === 'nav_register') slot = 'nav';
      if (!slot && window.location.pathname.endsWith('/contact.html') &&
          anchor.closest('main') && anchor.classList.contains('btn-dark')) slot = 'contact';
      if (!slot) return;
      const url = urlForSlot(slot);
      anchor.hidden = !url;
      if (url && anchor instanceof HTMLAnchorElement) {
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
      }
    });

    document.querySelectorAll('[data-registration-hint][data-registration-form-slot]').forEach(node => {
      node.hidden = Boolean(urlForSlot(node.dataset.registrationFormSlot));
    });
  };

  const renderMedia = (row, host) => {
    const metadata = row.data || {};
    const media = Array.isArray(metadata.media)
      ? metadata.media.filter(item => item && typeof item === 'object' && typeof item.url === 'string')
      : [];
    if (row.image_url && !media.some(item => item.url === row.image_url)) {
      media.push({ type: 'image', url: row.image_url, caption: row.title });
    }
    if (row.video_url && !media.some(item => item.url === row.video_url)) {
      media.push({ type: 'video', url: row.video_url, caption: row.title });
    }
    if (!media.length) return;

    const mediaGrid = element('div', 'program-media-grid');
    media.forEach(item => {
      const src = safeUrl(item.url);
      if (!src) return;
      const figure = element('figure', `program-media-card${item.type === 'video' ? ' program-video-card' : ''}`);
      let mediaElement;
      if (item.type === 'video') {
        mediaElement = element('video');
        mediaElement.controls = true;
        mediaElement.preload = 'metadata';
        mediaElement.playsInline = true;
        const source = element('source');
        source.src = src;
        mediaElement.append(source);
      } else {
        mediaElement = element('img');
        mediaElement.src = src;
        mediaElement.alt = item.alt || item.caption || row.title;
      }
      figure.append(mediaElement, element('figcaption', '', item.caption || row.title));
      mediaGrid.append(figure);
    });
    if (mediaGrid.childElementCount) host.append(mediaGrid);
  };

  const daysUntil = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const target = new Date(Date.UTC(year, month - 1, day));
    if (target.getUTCFullYear() !== year ||
        target.getUTCMonth() !== month - 1 ||
        target.getUTCDate() !== day) return null;
    const today = new Date();
    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.max(0, (target.getTime() - todayUtc) / 86_400_000);
  };

  const renderEntry = (collection, row, index) => {
    const metadata = row.data || {};
    if (collection === 'hero-stats') {
      const wrap = element('div');
      const strong = element('strong', '', row.title);
      const countdown = daysUntil(metadata.countdown_date);
      const countVal = countdown ?? Number(metadata.count ?? row.title);
      if (!Number.isNaN(countVal) && String(countVal).trim() !== '') {
        strong.dataset.count = String(countVal);
        strong.textContent = '0';
      }
      wrap.append(strong, element('span', '', row.description));
      return wrap;
    }
    if (collection === 'announcements') {
      const frag = document.createDocumentFragment();
      const link = element('a', '', `${row.title} `);
      const isRegistrationAnnouncement = metadata.registration_form === true ||
        (row.link_url === 'services.html#samuhlagna' && String(row.title || '').includes('નોંધણી'));
      const href = isRegistrationAnnouncement
        ? registrationFormUrl
        : safeUrl(row.link_url || 'services.html#samuhlagna', true);
      link.href = href || '#';
      if (isRegistrationAnnouncement) {
        link.dataset.registrationFormSlot = 'announcement';
        link.hidden = !href;
        if (href) {
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
      }
      link.append(element('span', '', '↗'));
      const sep = element('span', '', '✦');
      sep.setAttribute('aria-hidden', 'true');
      frag.append(link, sep);
      return frag;
    }
    if (collection === 'home-impact-points' || collection === 'services-event-points') {
      const li = element('li');
      li.append(element('span', '', metadata.icon || '✓'), document.createTextNode(row.title));
      return li;
    }
    if (collection === 'donation-pills') {
      const wrap = element('div');
      wrap.append(element('strong', '', row.title), element('span', '', row.description));
      return wrap;
    }
    if (collection === 'donation-amounts') {
      const btn = element('button', '', row.title || `₹${metadata.amount || 0}`);
      btn.type = 'button';
      const numeric = Number(metadata.amount ?? String(row.title).replace(/[^0-9.]/g, ''));
      if (!Number.isNaN(numeric) && numeric > 0) {
        btn.dataset.amount = String(numeric);
      }
      return btn;
    }
    if (collection === 'gallery') {
      const sizeClass = metadata.featured ? ' large' : metadata.wide ? ' wide' : '';
      const card = element('figure', `gallery-item${sizeClass}`);
      card.dataset.category = metadata.category || 'community';
      const src = safeUrl(row.image_url);
      const videoUrl = safeUrl(row.video_url);
      if (videoUrl) {
        const video = element('video');
        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        if (src) video.poster = src;
        const source = element('source');
        source.src = videoUrl;
        video.append(source);
        card.append(video);
      } else if (src) {
        const image = element('img');
        image.src = src;
        image.alt = metadata.alt || row.title;
        card.append(image);
      }
      const caption = element('figcaption');
      caption.append(element('span', '', row.title), element('small', '', row.description));
      card.append(caption);
      return card;
    }
    if (collection === 'programs') {
      const details = element('details', 'program-event');
      const summary = element('summary', 'program-event-summary');
      const heading = element('span', 'program-event-heading');
      heading.append(
        element('small', '', metadata.date || ''),
        element('strong', '', row.title),
        element('span', '', row.description)
      );
      summary.append(
        element('span', 'program-year', metadata.year || ''),
        heading,
        element('span', 'program-event-toggle')
      );
      const media = element('div', 'program-event-media');
      renderMedia(row, media);
      details.append(summary, media);
      return details;
    }
    if (collection === 'home-timeline' || collection === 'about-timeline') {
      const item = element('div', 'timeline-item');
      item.append(element('strong', '', metadata.date || metadata.year || ''));
      const copy = element('div');
      copy.append(element('h3', '', row.title), element('p', '', row.description));
      item.append(copy);
      return item;
    }
    if (collection === 'services') {
      const item = element('article', 'service-row');
      item.append(element('span', '', String(index + 1).padStart(2, '0')));
      item.append(element('div', 'service-symbol', metadata.icon || '✦'));
      const copy = element('div');
      copy.append(element('h3', '', row.title), element('p', '', row.description));
      item.append(copy);
      const href = safeUrl(row.link_url, true);
      if (href) {
        const link = element('a', '', metadata.link_label || 'વધુ જાણો →');
        link.href = href;
        item.append(link);
      }
      return item;
    }
    if (collection === 'home-features') {
      const card = element('article', 'feature-card');
      card.append(element('span', '', String(index + 1).padStart(2, '0')));
      card.append(element('div', 'feature-icon', metadata.icon || '✦'));
      card.append(element('h3', '', row.title), element('p', '', row.description));
      return card;
    }
    if (collection === 'process-steps') {
      const card = element('article', 'process-card');
      card.append(element('b', '', String(index + 1)));
      card.append(element('h3', '', row.title), element('p', '', row.description));
      return card;
    }
    if (collection === 'roles') {
      const card = element('article', 'value-card');
      card.append(element('span', '', String(index + 1).padStart(2, '0')));
      card.append(element('h3', '', row.title), element('p', '', row.description));
      return card;
    }
    if (collection === 'donation-uses') {
      const card = element('article', 'glass-card');
      card.append(element('span', '', String(index + 1).padStart(2, '0')));
      card.append(element('h3', '', row.title), element('p', '', row.description));
      return card;
    }
    if (collection === 'faqs') {
      const details = element('details');
      if (index === 0) details.open = true;
      const summary = element('summary');
      summary.append(document.createTextNode(row.title), element('span', '', '+'));
      details.append(summary, element('p', '', row.description));
      return details;
    }
    const card = element('article', 'glass-card');
    if (row.image_url) {
      const src = safeUrl(row.image_url);
      if (src) {
        const image = element('img');
        image.src = src;
        image.alt = metadata.alt || row.title;
        card.append(image);
      }
    }
    card.append(element('h3', '', row.title), element('p', '', row.description));
    return card;
  };

  const applyEntries = (entries, collections) => {
    const hosts = [...document.querySelectorAll('[data-cms-collection]')];
    collections.forEach(collection => {
      const host = hosts.find(node => node.dataset.cmsCollection === collection.collection);
      if (!host) return;
      const rows = entries.filter(row => row.collection === collection.collection);
      if (collection.mode === 'replace') host.replaceChildren();
      rows.forEach((row, index) => host.append(renderEntry(collection.collection, row, index)));
    });
  };

  fetch('/api/site-cms')
    .then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `CMS request failed (HTTP ${response.status}).`);
      return data;
    })
    .then(data => {
    applyContent(data.content || []);
    applyEntries(data.entries || [], data.collections || []);
    applyEventPopup(data.entries || [], data.collections || []);
    applyRegistrationForms(data.entries || [], data.collections || []);
    window.dispatchEvent(new CustomEvent('cms:updated'));
  }).catch(error => {
    console.error('CMS content could not be loaded:', error);
  }).finally(() => {
    // Also fetch live Google Form registration links directly from Supabase
    const cfg = window.MST_CMS_CONFIG || {};
    const supaUrl = String(cfg.supabaseUrl || 'https://vmpahxnzobtkuiarklwg.supabase.co').replace(/\/+$/, '');
    const anonKey = String(cfg.supabaseAnonKey || 'sb_publishable_LJ68LcCSJ80eniH2DZZwww_Ngz-sz0W').trim();
    if (!supaUrl || !anonKey) return;
    fetch(`${supaUrl}/rest/v1/registrations?registration_type=eq.google_form_link&is_public_link=eq.true&select=form_url,target_slots&order=created_at.desc`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
      cache: 'no-store'
    })
      .then(res => (res.ok ? res.json() : []))
      .then(rows => {
        if (!Array.isArray(rows) || !rows.length) return;
        const supaEntries = rows
          .filter(r => isGoogleFormUrl(r.form_url))
          .map(r => ({
            collection: 'google-forms',
            published: true,
            link_url: r.form_url,
            data: { targets: Array.isArray(r.target_slots) ? r.target_slots : [] }
          }));
        if (supaEntries.length) {
          applyRegistrationForms(supaEntries, [{ collection: 'google-forms', mode: 'replace' }]);
          window.dispatchEvent(new CustomEvent('cms:updated'));
        }
      })
      .catch(() => {});
  });
})();
