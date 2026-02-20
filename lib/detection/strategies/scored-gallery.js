/**
 * ShopShot Detection Strategy - Score-based Gallery
 *
 * Finds gallery containers near product info areas using a multi-factor
 * scoring model: viewport position, proximity to price/buy elements,
 * gallery keyword matches, container size, image size consistency,
 * and URL pattern similarity.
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

  const CONTAINER_SELECTORS = [
    '[class*="gallery"]', '[class*="Gallery"]',
    '[class*="slider"]', '[class*="Slider"]',
    '[class*="carousel"]', '[class*="Carousel"]',
    '[class*="swiper"]', '[class*="Swiper"]',
    '[class*="product-image"]', '[class*="productImage"]',
    '[class*="pdp-image"]', '[class*="pdpImage"]',
    '[class*="image-block"]', '[class*="imageBlock"]',
    '[class*="altImage"]', '[class*="alt-image"]',
    '[class*="media-group"]', '[class*="mediaGroup"]',
    '[role="list"]', '[role="listbox"]',
    '[class*="thumb"]', '[class*="Thumb"]'
  ];

  function findProductInfoRect() {
    for (const sel of PRODUCT_INFO_SELECTORS) {
      const el = document.querySelector(sel);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 50 && rect.height > 20) return rect;
      }
    }
    return null;
  }

  /**
   * Measure how consistent the image dimensions are within a set.
   * Returns a score 0-10: higher = more consistent = more likely a gallery.
   */
  function imageSizeConsistencyScore(imgs) {
    if (imgs.length < 2) return 0;
    const rects = [];
    for (const img of imgs) {
      const r = img.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rects.push(r);
    }
    if (rects.length < 2) return 0;

    const widths = rects.map(r => r.width);
    const mean = widths.reduce((a, b) => a + b, 0) / widths.length;
    if (mean === 0) return 0;
    const variance = widths.reduce((a, w) => a + Math.pow(w - mean, 2), 0) / widths.length;
    const cv = Math.sqrt(variance) / mean;

    // Coefficient of variation < 0.1 means very consistent sizes
    if (cv < 0.1) return 10;
    if (cv < 0.3) return 6;
    if (cv < 0.5) return 3;
    return 0;
  }

  /**
   * Check how similar the image URLs are (same CDN path pattern).
   * Returns a score 0-5.
   */
  function urlPatternSimilarityScore(urls) {
    if (urls.length < 2) return 0;
    try {
      const origins = urls.map(u => new URL(u).origin);
      const sameOrigin = origins.filter(o => o === origins[0]).length;
      const ratio = sameOrigin / origins.length;
      if (ratio >= 0.9) return 5;
      if (ratio >= 0.7) return 3;
      return 1;
    } catch {
      return 0;
    }
  }

  strategies.push({
    name: 'scored-gallery',
    priority: 70,

    detect() {
      const productInfoRect = findProductInfoRect();
      const candidates = [];
      const seen = new Set();

      for (const sel of CONTAINER_SELECTORS) {
        for (const container of document.querySelectorAll(sel)) {
          if (seen.has(container) || d.isInExcludedArea(container)) continue;
          seen.add(container);

          const imgEls = container.querySelectorAll('img');
          const images = [];
          for (const img of imgEls) {
            if (d.isInExcludedArea(img)) continue;
            const url = d.getImageUrl(img);
            if (d.isValidProductImageUrl(url)) images.push(url);
          }

          const unique = [...new Set(images)];
          if (unique.length < 2 || unique.length > 25) continue;

          const rect = container.getBoundingClientRect();
          let score = unique.length;

          // Viewport position scoring
          if (rect.top < window.innerHeight) score += 10;
          if (rect.top < window.innerHeight * 0.5) score += 5;
          if (rect.top < 0) score -= 5; // penalize above viewport (hidden)

          // Proximity to product info
          if (productInfoRect) {
            const hDist = Math.abs(rect.left - productInfoRect.left);
            const vDist = Math.abs(rect.top - productInfoRect.top);
            if (vDist < 500 && hDist < 800) score += 15;
            if (vDist < 200) score += 5;
          }

          // Gallery keyword match
          if (d.isGalleryElement(container)) score += 10;

          // Large container bonus
          if (rect.width > 300 && rect.height > 300) score += 5;

          // Image size consistency
          score += imageSizeConsistencyScore(imgEls);

          // URL pattern similarity
          score += urlPatternSimilarityScore(unique);

          candidates.push({
            images: unique,
            score,
            containerInfo: container.className || container.id || container.tagName
          });
        }
      }

      seen.clear();

      if (candidates.length === 0) return null;

      candidates.sort((a, b) => b.score - a.score);
      const best = candidates[0];

      return {
        images: best.images,
        method: 'score-based-gallery',
        containerInfo: best.containerInfo,
        score: best.score
      };
    }
  });

})(window.ShopShot.strategies, window.ShopShot.detection);
