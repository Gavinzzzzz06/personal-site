/* =========================================================
   周鼎琨 · 个人网站 — Shared JS
   L1/L2 基线（IO reveal + nav highlight）保证无依赖可用，
   L3（Lenis 平滑滚动 + GSAP 视差/数字计数）为渐进增强。
   ========================================================= */

const PREFERS_REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- 页面淡入（立即触发，不依赖 CDN，避免卡在透明） ---- */
requestAnimationFrame(() => document.body.classList.add('is-ready'));

/* ---- Hero 入场：尽早设初始隐藏态，避免动画播放前的闪现 ----
   仅在非 reduce 且存在 hero 时；若 GSAP 最终没加载成功，
   initHeroIntro 的兜底会移除 .js-hero 把内容显示出来。 */
if (!PREFERS_REDUCED && document.querySelector('[data-hero]')) {
  document.documentElement.classList.add('js-hero-pending');
  const he = document.createElement('style');
  he.textContent = '.js-hero-pending [data-hero-line]{transform:translateY(110%)}.js-hero-pending [data-hero-el]{opacity:0;transform:translateY(20px)}.js-hero-pending [data-hero-photo]{opacity:0;transform:scale(1.04)}';
  document.head.appendChild(he);
}

/* ---- Hero 背景视频：reduce-motion 暂停（无障碍 + 省电） ---- */
(function heroVideo() {
  const v = document.querySelector('.hero-video');
  if (!v) return;
  if (PREFERS_REDUCED) { try { v.pause(); v.removeAttribute('autoplay'); } catch (e) {} return; }
  // 自动播放被浏览器拦截时静默忽略（已是 muted，多数浏览器允许）
  v.play && v.play().catch(() => {});
})();

/* ---- L2: Scroll reveal（IntersectionObserver，无依赖） ---- */
(function initReveal() {
  const els = document.querySelectorAll('.reveal');
  if (PREFERS_REDUCED || !('IntersectionObserver' in window)) {
    els.forEach(el => el.classList.add('is-visible'));
    return;
  }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        obs.unobserve(e.target);
      }
    });
  }, { threshold: 0.08 });
  els.forEach(el => obs.observe(el));
})();

/* ---- 当前页导航高亮 ---- */
(function markNav() {
  const file = (window.location.pathname.split('/').pop()) || 'index.html';
  document.querySelectorAll('.topnav-link').forEach(link => {
    const linkFile = (link.getAttribute('href') || '').split('/').pop();
    if (linkFile === file || (file === '' && linkFile === 'index.html')) {
      link.classList.add('is-active');
    }
  });
})();

/* ---- L3: 渐进增强（Lenis + GSAP） ----
   关键：CDN 脚本带 defer，可能在本文件之后才执行，所以不能立即读 window.Lenis。
   统一等 window load（此时所有 defer 脚本都已就绪）再初始化；失败/降级则静默跳过。 */
function initL3() {
  if (PREFERS_REDUCED) return;

  // 触屏设备用原生惯性滚动更跟手，不启用 Lenis（避免移动端"涩/飘"）
  const isTouch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;

  let lenis = null;
  const hasGsap = window.gsap && window.ScrollTrigger;
  if (window.Lenis && !isTouch) {
    lenis = new Lenis({
      duration: 1.05,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    });
    // 仅当没有 GSAP 时用自己的 rAF 驱动；有 GSAP 时交给 gsap.ticker（见下），避免双重驱动导致顿挫
    if (!hasGsap) {
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    // 锚点链接走 Lenis，避免与平滑滚动打架
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      const id = a.getAttribute('href');
      if (id && id.length > 1) {
        a.addEventListener('click', e => { e.preventDefault(); lenis.scrollTo(id, { offset: -90 }); });
      }
    });
  }

  // 兜底：GSAP 没加载成功（CDN 挂了）也要把 hero 内容显示出来
  if (!window.gsap) { document.documentElement.classList.remove('js-hero-pending'); }

  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(time => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }

    // Hero 入场时间线（标题逐行揭起 → 元素错峰浮入 + 照片缩放淡入）
    const heroRoot = document.querySelector('[data-hero]');
    if (heroRoot) {
      const lines = heroRoot.querySelectorAll('[data-hero-line]');
      const els = heroRoot.querySelectorAll('[data-hero-el]');
      const photo = heroRoot.querySelector('[data-hero-photo]');
      // GSAP 接管 from/to 两端，避免与 CSS 百分比变换不一致；先清掉 CSS 兜底隐藏
      document.documentElement.classList.remove('js-hero-pending');
      gsap.set(lines, { yPercent: 110 });
      gsap.set(els, { opacity: 0, y: 20 });
      if (photo) gsap.set(photo, { opacity: 0, scale: 1.04 });
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.15 });
      tl.to(lines, { yPercent: 0, duration: 1.1, stagger: 0.12 })
        .to(photo, { opacity: 1, scale: 1, duration: 1.3, ease: 'power3.out' }, 0.1)
        .to(els, { opacity: 1, y: 0, duration: 0.8, stagger: 0.09 }, '-=0.7');
    }

    // Hero 轻视差（幅度克制）
    const heroText = document.querySelector('[data-parallax="text"]');
    const heroGlow = document.querySelector('.hero-glow');
    if (heroText) {
      gsap.to(heroText, { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
    if (heroGlow) {
      gsap.to(heroGlow, { y: 80, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }

    // 数字亮点滚动计数
    document.querySelectorAll('[data-count]').forEach(el => {
      const target = parseFloat(el.getAttribute('data-count'));
      const suffix = el.getAttribute('data-suffix') || '';
      const obj = { v: 0 };
      gsap.to(obj, {
        v: target, duration: 1.6, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
        onUpdate: () => { el.textContent = (Number.isInteger(target) ? Math.round(obj.v) : obj.v.toFixed(1)) + suffix; }
      });
    });

    ScrollTrigger.refresh();
  }
}

// 等所有 defer 脚本（含 Lenis/GSAP CDN）执行完再初始化 L3
if (document.readyState === 'complete') initL3();
else window.addEventListener('load', initL3);
