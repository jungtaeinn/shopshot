/**
 * ShopShot Detection - DOM helper utilities
 *
 * Keyword-based classification of DOM elements as gallery containers
 * or excluded areas (banners, nav, promotions, etc.).
 * Includes getComputedStyle caching for performance.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.detection = window.ShopShot.detection || {};

(function (ns) {

  const GALLERY_KEYWORDS = [
    'swiper', 'slider', 'carousel', 'gallery', 'slide',
    'slick', 'owl', 'glide', 'flickity', 'splide',
    'product-image', 'product-photo', 'product-media',
    'pdp-image', 'pdp-gallery', 'main-image',
    'thumb', 'thumbnail'
  ];

  const HARD_EXCLUDE_KEYWORDS = [
    'banner', 'promo', 'promotion', 'hero', 'announcement',
    'nav', 'menu', 'header', 'footer', 'cookie', 'popup',
    'recommendation', 'recommend', 'related', 'similar',
    'review', 'rating', 'comment', 'feedback',
    'advertisement', 'ad-', 'ads-', 'sponsor',
    'sticky', 'fixed', 'modal', 'overlay',
    'breadcrumb', 'pagination', 'paging'
  ];

  // Soft excludes yield to gallery signals (multiple images in the element)
  const SOFT_EXCLUDE_KEYWORDS = [
    'twister', 'buybox', 'swatch', 'option', 'variant'
  ];

  const EXCLUDE_KEYWORDS = [...HARD_EXCLUDE_KEYWORDS, ...SOFT_EXCLUDE_KEYWORDS];

  // WeakMap cache for getComputedStyle results (position property)
  let styleCache = new WeakMap();

  ns.clearStyleCache = function () {
    styleCache = new WeakMap();
  };

  function getElementText(el) {
    return ((el.className || '') + ' ' + (el.id || '')).toLowerCase();
  }

  ns.isGalleryElement = function (el) {
    if (!el) return false;
    const text = getElementText(el);
    return GALLERY_KEYWORDS.some(kw => text.includes(kw));
  };

  ns.isExcludedElement = function (el) {
    if (!el) return false;
    const text = getElementText(el);
    if (HARD_EXCLUDE_KEYWORDS.some(kw => text.includes(kw))) return true;
    if (SOFT_EXCLUDE_KEYWORDS.some(kw => text.includes(kw))) {
      return !hasGalleryStructure(el);
    }
    return false;
  };

  /**
   * Quick structural check: does this element contain 3+ images that
   * look like a gallery (uniform children with imgs)?
   */
  function hasGalleryStructure(el) {
    const imgs = el.querySelectorAll('img');
    if (imgs.length < 3) return false;
    if (ns.isGalleryElement(el)) return true;

    const children = el.children;
    if (children.length < 3) return false;
    let withImg = 0;
    for (const child of children) {
      if (child.querySelector('img') || child.tagName === 'IMG') withImg++;
    }
    return withImg >= 3 && withImg / children.length >= 0.5;
  }

  function getCachedPosition(el) {
    if (styleCache.has(el)) return styleCache.get(el);
    try {
      const pos = window.getComputedStyle(el).position;
      styleCache.set(el, pos);
      return pos;
    } catch {
      return '';
    }
  }

  /**
   * Check if an element sits inside an excluded area (banner, nav, etc.)
   * by walking up the DOM tree up to `maxDepth` levels.
   */
  ns.isInExcludedArea = function (el, maxDepth = 5) {
    let current = el;
    for (let i = 0; i < maxDepth && current; i++) {
      if (ns.isExcludedElement(current)) return true;
      const pos = getCachedPosition(current);
      if (pos === 'fixed' || pos === 'sticky') return true;
      current = current.parentElement;
    }
    return false;
  };

  ns.extractDomain = function (url) {
    try { return new URL(url).hostname.replace('www.', ''); } catch { return url; }
  };

})(window.ShopShot.detection);
