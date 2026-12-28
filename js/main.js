document.addEventListener('DOMContentLoaded', () => {
  const loader = document.querySelector('.page-loader');
  if (loader) setTimeout(() => loader.classList.add('hide'), 450);

  const header = document.querySelector('.site-header');
  const updateHeader = () => header?.classList.toggle('scrolled', window.scrollY > 30);
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.nav-links');
  const closeNav = () => {
    const wasOpen = nav?.classList.contains('open');
    nav?.classList.remove('open');
    toggle?.setAttribute('aria-expanded', 'false');
    if (wasOpen && !document.querySelector('.event-popup.open')) {
      document.body.classList.remove('menu-open');
    }
  };
  toggle?.addEventListener('click', () => {
    if (!nav) return;
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('menu-open', open);
  });
  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNav));
  document.addEventListener('pointerdown', event => {
    if (nav?.contains(event.target) || toggle?.contains(event.target)) return;
    closeNav();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeNav();
  });

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

  const animateCounter = el => {
    if (el.dataset.counted === 'true') return;
    const target = Number(el.dataset.count);
    if (Number.isNaN(target)) return;
    el.dataset.counted = 'true';
    const duration = 1400;
    const start = performance.now();
    const tick = now => {
      const progress = Math.min((now - start) / duration, 1);
      el.textContent = Math.floor(target * (1 - Math.pow(1 - progress, 3))).toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const counterObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      animateCounter(entry.target);
      counterObserver.unobserve(entry.target);
    });
  }, { threshold: .5 });

  const observeCounters = () => {
    document.querySelectorAll('[data-count]').forEach(el => {
      if (el.dataset.counted === 'true') return;
      counterObserver.observe(el);
    });
  };
  observeCounters();
  window.addEventListener('cms:updated', () => {
    observeCounters();
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
  });

  const testimonials = [...document.querySelectorAll('.testimonial')];
  let testimonialIndex = 0;
  const showTestimonial = index => {
    testimonials.forEach((item, i) => item.classList.toggle('active', i === index));
  };
  document.querySelector('.slider-next')?.addEventListener('click', () => {
    testimonialIndex = (testimonialIndex + 1) % testimonials.length;
    showTestimonial(testimonialIndex);
  });
  document.querySelector('.slider-prev')?.addEventListener('click', () => {
    testimonialIndex = (testimonialIndex - 1 + testimonials.length) % testimonials.length;
    showTestimonial(testimonialIndex);
  });

  document.querySelectorAll('.filter-buttons button').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.filter-buttons button').forEach(b => b.classList.remove('active'));
      button.classList.add('active');
      const filter = button.dataset.filter;
      document.querySelectorAll('.gallery-item').forEach(item => {
        item.classList.toggle('hidden', filter !== 'all' && item.dataset.category !== filter);
      });
    });
  });

  document.querySelectorAll('.year').forEach(el => el.textContent = new Date().getFullYear());

  let eventPopupTimer;
  const closePopup = popup => {
    popup?.classList.remove('open');
    popup?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('menu-open');
  };
  const scheduleEventPopup = () => {
    clearTimeout(eventPopupTimer);
    const popup = document.querySelector('.event-popup:not([hidden])');
    if (!popup || popup.dataset.autoOpened === 'true') return;
    eventPopupTimer = setTimeout(() => {
      if (!popup.isConnected || popup.hidden) return;
      popup.classList.add('open');
      popup.setAttribute('aria-hidden', 'false');
      popup.dataset.autoOpened = 'true';
      document.body.classList.add('menu-open');
    }, 900);
  };
  document.addEventListener('click', event => {
    const closeControl = event.target.closest('.event-popup-close, .event-popup-backdrop, .event-popup-register');
    if (closeControl) closePopup(closeControl.closest('.event-popup'));
  });
  window.addEventListener('cms:updated', scheduleEventPopup);
  scheduleEventPopup();
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closePopup(document.querySelector('.event-popup.open'));
  });

  const languageSelect = document.querySelector('#language-select');
  const savedLanguage = localStorage.getItem('madhav-language') || 'gu';
  const setTranslateCookie = language => {
    document.cookie = `googtrans=/gu/${language}; path=/`;
  };
  const clearTranslateCookie = () => {
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/';
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname}`;
  };

  const applyLanguage = (language, shouldReload = false) => {
    document.documentElement.lang = language;
    localStorage.setItem('madhav-language', language);
    if (language === 'gu') {
      clearTranslateCookie();
    } else {
      setTranslateCookie(language);
    }
    const combo = document.querySelector('.goog-te-combo');
    if (combo && combo.value !== language) {
      combo.value = language;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (shouldReload) {
      setTimeout(() => window.location.reload(), 80);
    }
  };

  if (savedLanguage !== 'gu') {
    const translateContainer = document.createElement('div');
    translateContainer.id = 'google_translate_element';
    translateContainer.hidden = true;
    document.body.appendChild(translateContainer);
    window.googleTranslateElementInit = () => {
      if (!window.google?.translate?.TranslateElement) return;
      new window.google.translate.TranslateElement({
        pageLanguage: 'gu',
        includedLanguages: 'hi,en',
        autoDisplay: false
      }, 'google_translate_element');
      setTimeout(() => {
        const combo = document.querySelector('.goog-te-combo');
        if (combo) {
          combo.value = savedLanguage;
          combo.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, 350);
    };
    const translateScript = document.createElement('script');
    translateScript.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
    document.head.appendChild(translateScript);
  } else {
    clearTranslateCookie();
  }

  if (languageSelect) {
    languageSelect.value = savedLanguage;
    languageSelect.addEventListener('change', event => applyLanguage(event.target.value, true));
  }
  if (savedLanguage !== 'gu') applyLanguage(savedLanguage);

});
