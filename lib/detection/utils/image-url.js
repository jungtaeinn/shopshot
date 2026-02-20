/**
 * ShopShot Detection - Image URL utilities
 *
 * Extracts image URLs from <img> elements, prioritizing high-resolution attributes.
 * Validates URLs to exclude non-product images (icons, logos, buttons, etc.).
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.detection = window.ShopShot.detection || {};

(function (ns) {
  const HIGH_RES_ATTRS = [
    'data-zoom-image', 'data-large', 'data-high-res',
    'data-zoom', 'data-full', 'data-original',
    'data-old-hires', 'data-src-large', 'data-image'
  ];

  const EXCLUDE_PATTERNS = [
    'icon', 'logo', 'sprite', 'badge', 'rating', 'star',
    'play.png', 'loading', 'placeholder', 'avatar',
    '1x1', 'pixel', 'tracking', 'spacer', 'blank',
    'video', 'play-button', '360_icon', 'mini-player',
    'shuttle', 'FMpng', 'btn', 'button', 'arrow',
    'social', 'share', 'facebook', 'twitter', 'instagram',
    'cart', 'checkout', 'payment', 'visa', 'mastercard'
  ];

  /**
   * Parse data-a-dynamic-image JSON attribute (Amazon-style).
   * Returns the URL with the largest dimensions, or empty string.
   */
  function parseDynamicImageAttr(img) {
    const raw = img.getAttribute('data-a-dynamic-image');
    if (!raw) return '';
    try {
      const map = JSON.parse(raw);
      let bestUrl = '';
      let bestArea = 0;
      for (const [url, dims] of Object.entries(map)) {
        if (!url.startsWith('http')) continue;
        const area = Array.isArray(dims) ? dims[0] * dims[1] : 0;
        if (area > bestArea) { bestArea = area; bestUrl = url; }
      }
      return bestUrl;
    } catch {
      return '';
    }
  }

  /**
   * Extract the best-quality URL from an <img> element.
   * Checks high-res data attributes, dynamic-image JSON, srcset,
   * then falls back to src / data-src / data-lazy-src.
   */
  ns.getImageUrl = function (img) {
    // data-a-dynamic-image (Amazon JSON map of url -> [w, h])
    const dynamicUrl = parseDynamicImageAttr(img);
    if (dynamicUrl) return dynamicUrl;

    for (const attr of HIGH_RES_ATTRS) {
      const val = img.getAttribute(attr);
      if (val && val.startsWith('http')) return val;
    }

    const srcset = img.getAttribute('srcset');
    if (srcset) {
      const sources = srcset.split(',').map(s => {
        const parts = s.trim().split(/\s+/);
        return { url: parts[0], size: parts[1] ? parseInt(parts[1]) : 0 };
      });
      sources.sort((a, b) => b.size - a.size);
      if (sources[0]?.url?.startsWith('http')) return sources[0].url;
    }

    return img.src || img.dataset.src || img.dataset.lazySrc ||
           img.dataset.lazyload || img.dataset.srcset || '';
  };

  /**
   * Check if a URL looks like a valid product image (not an icon/logo/button/etc).
   */
  ns.isValidProductImageUrl = function (url) {
    if (!url || !url.startsWith('http')) return false;
    const lower = url.toLowerCase();
    return !EXCLUDE_PATTERNS.some(p => lower.includes(p));
  };

})(window.ShopShot.detection);
