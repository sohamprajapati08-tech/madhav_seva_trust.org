/**
 * Madhav Seva Trust — Festival Theme Runtime
 * - Timezone: Asia/Kolkata
 * - Priority-based single active theme
 * - Sound is ALWAYS OFF by default (plays only on explicit user click)
 * - Strictly respects prefers-reduced-motion
 */
(() => {
  const getTodayIst = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  };

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const safeUrl = (url) => {
    if (!url) return '';
    try {
      const parsed = new URL(url, window.location.href);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
    } catch {
      return '';
    }
  };

  const removeFestivalUI = () => {
    document.getElementById('mst-festival-banner')?.remove();
    document.documentElement.removeAttribute('data-festival-theme');
    document.documentElement.style.removeProperty('--festival-primary');
    document.documentElement.style.removeProperty('--festival-secondary');
    document.documentElement.style.removeProperty('--festival-accent');
  };

  const applyFestivalTheme = (festival) => {
    if (!festival) {
      removeFestivalUI();
      return;
    }

    const todayIst = getTodayIst();
    if (festival.starts_on && festival.ends_on && (todayIst < festival.starts_on || todayIst > festival.ends_on)) {
      removeFestivalUI();
      return;
    }

    const root = document.documentElement;
    root.setAttribute('data-festival-theme', festival.slug || 'active');
    if (festival.primary_color) root.style.setProperty('--festival-primary', festival.primary_color);
    if (festival.secondary_color) root.style.setProperty('--festival-secondary', festival.secondary_color);
    if (festival.accent_color) root.style.setProperty('--festival-accent', festival.accent_color);

    const allowMotion = festival.respect_reduced_motion !== false ? !prefersReducedMotion() : true;
    const banner = document.createElement('div');
    banner.id = 'mst-festival-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', festival.name || 'Festival Announcement');
    banner.style.cssText = `
      position: fixed; bottom: 16px; left: 16px; z-index: 950;
      max-width: min(360px, calc(100vw - 88px));
      padding: 12px 16px; border-radius: 14px;
      background: ${festival.secondary_color || '#172321'};
      color: #fffdf8; border: 1px solid ${festival.primary_color || '#b88a3b'};
      box-shadow: 0 12px 32px rgba(0,0,0,0.22);
      display: flex; align-items: center; gap: 12px;
      font-family: "Noto Sans Gujarati", "DM Sans", sans-serif;
      ${allowMotion ? 'animation: fadeInUp .45s ease both;' : ''}
    `;

    const textWrap = document.createElement('div');
    textWrap.style.flex = '1';
    const title = document.createElement('strong');
    title.style.cssText = `display:block; font-size:.86rem; color:${festival.primary_color || '#f4d58d'};`;
    title.textContent = festival.name || '';
    textWrap.appendChild(title);

    if (festival.greeting_text) {
      const greeting = document.createElement('span');
      greeting.style.cssText = 'display:block; font-size:.76rem; opacity:.92; margin-top:2px;';
      greeting.textContent = festival.greeting_text;
      textWrap.appendChild(greeting);
    }

    banner.appendChild(textWrap);

    // Optional sound: STRICTLY OFF by default, plays only on explicit click
    const audioUrl = safeUrl(festival.audio_url);
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audio.loop = true;
      audio.preload = 'none';
      const soundBtn = document.createElement('button');
      soundBtn.type = 'button';
      soundBtn.textContent = '🔇';
      soundBtn.setAttribute('aria-label', 'Toggle festival music');
      soundBtn.style.cssText = 'background:rgba(255,255,255,.12);color:#fff;border:0;border-radius:50%;width:30px;height:30px;cursor:pointer;';
      let playing = false;
      soundBtn.addEventListener('click', () => {
        if (playing) {
          audio.pause();
          playing = false;
          soundBtn.textContent = '🔇';
        } else {
          audio.play().then(() => {
            playing = true;
            soundBtn.textContent = '🔊';
          }).catch(() => {});
        }
      });
      banner.appendChild(soundBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Close festival banner');
    closeBtn.style.cssText = 'background:transparent;color:#fff;border:0;font-size:1.1rem;cursor:pointer;padding:0 4px;';
    closeBtn.addEventListener('click', () => banner.remove());
    banner.appendChild(closeBtn);

    document.body.appendChild(banner);
  };

  // Expose helper globally for live CMS previews & Admin panel testing
  window.MadhavFestivalTheme = { apply: applyFestivalTheme, clear: removeFestivalUI, getTodayIst };
})();
