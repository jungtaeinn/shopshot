/**
 * ShopShot Detection Strategy - Structural Gallery
 *
 * Finds product image galleries using DOM structural analysis rather than
 * CSS class name matching. Identifies "thumbnail strip" patterns: a parent
 * element whose direct children each contain an <img>, with uniform sizing
 * and above-the-fold positioning.
 *
 * Works on sites like Amazon, eBay, Walmart, etc. that use custom class
 * names not covered by keyword-based strategies.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.strategies = window.ShopShot.strategies || [];

(function (strategies, d) {

  const PRODUCT_INFO_SELECTORS = [
    '[class*="price"]', '[class*="Price"]', '#priceblock_ourprice', '#corePrice',
    '[class*="buy"]', '[class*="Buy"]', '#buy-now-button',
    '[class*="cart"]', '[class*="Cart"]', '#add-to-cart-button',
    '[class*="add-to"]', '[class*="addTo"]',
    'button[class*="purchase"]',
    '.product-info', '.pdp-info', '#productTitle', '#title'
  ];

  function findProductInfoRect() {
    for (const sel of PRODUCT_INFO_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 50 && rect.height > 10) return rect;
      }
    }
    return null;
  }

  /**
   * Check if a container has a "thumbnail strip" structure:
   * direct children that each contain at least one <img>.
   * Returns the list of img elements found, or null if not a strip.
   */
  function extractStripImages(container) {
    const children = container.children;
    if (children.length < 2 || children.length > 30) return null;

    const imgElements = [];
    let childrenWithImg = 0;

    for (const child of children) {
      const img = child.querySelector('img') || (child.tagName === 'IMG' ? child : null);
      if (img) {
        childrenWithImg++;
        imgElements.push(img);
      }
    }

    // At least 60% of children should contain images for this to be a strip
    if (childrenWithImg < 2 || childrenWithImg / children.length < 0.5) return null;

    return imgElements;
  }

  /**
   * Coefficient of variation for image widths. Lower = more uniform.
   */
  function sizeUniformityCV(imgElements) {
    const widths = [];
    for (const img of imgElements) {
      const r = img.getBoundingClientRect();
      if (r.width > 0) widths.push(r.width);
    }
    if (widths.length < 2) return Infinity;

    const mean = widths.reduce((a, b) => a + b, 0) / widths.length;
    if (mean === 0) return Infinity;
    const variance = widths.reduce((a, w) => a + Math.pow(w - mean, 2), 0) / widths.length;
    return Math.sqrt(variance) / mean;
  }

  /**
   * Score how similar image URLs are (same CDN origin).
   */
  function urlOriginSimilarity(urls) {
    if (urls.length < 2) return 0;
    try {
      const origins = urls.map(u => new URL(u).origin);
      const same = origins.filter(o => o === origins[0]).length;
      return same / origins.length;
    } catch {
      return 0;
    }
  }

  /**
   * Check if there is a larger "hero" image near the given container.
   */
  function hasNearbyHeroImage(container, stripImgs) {
    const containerRect = container.getBoundingClientRect();
    const stripAvgWidth = stripImgs.reduce((s, img) => {
      return s + img.getBoundingClientRect().width;
    }, 0) / stripImgs.length;

    const allImgs = document.querySelectorAll('img');
    for (const img of allImgs) {
      if (stripImgs.includes(img)) continue;
      const r = img.getBoundingClientRect();
      if (r.width < stripAvgWidth * 1.5 || r.width < 200) continue;
      if (r.height < 200) continue;

      const vDist = Math.abs(r.top - containerRect.top);
      const hDist = Math.abs(r.left - containerRect.left);
      if (vDist < 600 && hDist < 800) return true;
    }
    return false;
  }

  strategies.push({
    name: 'structural-gallery',
    priority: 80,

    detect() {
      const productInfoRect = findProductInfoRect();
      const candidates = [];

      const potentialContainers = document.querySelectorAll('ul, ol, div, nav, section');

      for (const container of potentialContainers) {
        const containerRect = container.getBoundingClientRect();

        // Must be above 1.5x viewport
        if (containerRect.top > window.innerHeight * 1.5) continue;
        // Must have some visible size
        if (containerRect.width < 30 || containerRect.height < 30) continue;

        // Skip fixed/sticky positioned elements
        try {
          const pos = window.getComputedStyle(container).position;
          if (pos === 'fixed' || pos === 'sticky') continue;
        } catch { /* ignore */ }

        const stripImgs = extractStripImages(container);
        if (!stripImgs) continue;

        // Size uniformity check (CV < 0.5)
        const cv = sizeUniformityCV(stripImgs);
        if (cv > 0.5) continue;

        // Collect valid URLs
        const urls = [];
        for (const img of stripImgs) {
          const url = d.getImageUrl(img);
          if (d.isValidProductImageUrl(url)) urls.push(url);
        }
        const unique = [...new Set(urls)];
        if (unique.length < 2 || unique.length > 25) continue;

        // --- Scoring ---
        let score = 0;

        // Image count bonus (sweet spot 4-10)
        score += Math.min(unique.length, 10);
        if (unique.length >= 3 && unique.length <= 15) score += 5;

        // Viewport position
        if (containerRect.top >= 0 && containerRect.top < window.innerHeight) score += 15;
        if (containerRect.top < window.innerHeight * 0.5) score += 5;
        if (containerRect.top < 0) score -= 10;

        // Size uniformity bonus
        if (cv < 0.05) score += 12;
        else if (cv < 0.1) score += 10;
        else if (cv < 0.2) score += 6;
        else if (cv < 0.35) score += 3;

        // URL origin similarity
        const originRatio = urlOriginSimilarity(unique);
        if (originRatio >= 0.9) score += 8;
        else if (originRatio >= 0.7) score += 4;

        // Proximity to product info (title, price, buy button)
        if (productInfoRect) {
          const hDist = Math.abs(containerRect.left - productInfoRect.left);
          const vDist = Math.abs(containerRect.top - productInfoRect.top);
          if (vDist < 500 && hDist < 800) score += 15;
          if (vDist < 200) score += 5;
        }

        // Gallery keyword match on this container or parent
        if (d.isGalleryElement(container)) score += 8;
        if (container.parentElement && d.isGalleryElement(container.parentElement)) score += 5;

        // Hero image nearby bonus
        if (hasNearbyHeroImage(container, stripImgs)) score += 10;

        // Penalize containers that look like variant selectors or navigation
        const text = ((container.className || '') + ' ' + (container.id || '') +
          ' ' + (container.parentElement?.className || '') +
          ' ' + (container.parentElement?.id || '')).toLowerCase();
        const PENALTY_KEYWORDS = ['swatch', 'variant', 'option', 'color', 'size-select',
          'nav', 'menu', 'breadcrumb', 'recommend', 'related', 'similar',
          'review', 'rating', 'footer', 'cookie'];
        for (const kw of PENALTY_KEYWORDS) {
          if (text.includes(kw)) { score -= 15; break; }
        }

        // Bonus if container or parent has role="list" / role="listbox"
        const role = container.getAttribute('role') || '';
        if (role === 'list' || role === 'listbox') score += 5;

        candidates.push({
          container,
          images: unique,
          score,
          cv,
          containerInfo: container.className || container.id || container.tagName
        });
      }

      if (candidates.length === 0) return null;

      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];

      if (best.score < 10) return null;

      return {
        images: best.images,
        method: 'structural-gallery',
        containerInfo: best.containerInfo,
        score: best.score
      };
    }
  });

})(window.ShopShot.strategies, window.ShopShot.detection);
