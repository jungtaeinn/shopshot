/**
 * ShopShot Detection - Main Orchestrator
 *
 * Runs detection strategies in priority order and returns the first
 * successful result. Handles high-res transformation and product info.
 *
 * Strategy interface:
 *   { name: string, priority: number, detect(allImages): result | null }
 *
 * To add a new strategy, create a file that pushes to window.ShopShot.strategies
 * and include it in manifest.json content_scripts before this file.
 */

window.ShopShot = window.ShopShot || {};

(function (ns) {
  const d = ns.detection;
  const strategies = ns.strategies || [];

  // Sort strategies by priority (highest first)
  strategies.sort((a, b) => b.priority - a.priority);

  /**
   * Run all detection strategies and return extracted thumbnails.
   */
  ns.extractThumbnails = function () {
    const allImages = Array.from(document.querySelectorAll('img'));

    for (const strategy of strategies) {
      try {
        const result = strategy.detect(allImages);
        if (result && result.images && result.images.length >= 2) {
          return result;
        }
      } catch (err) {
        console.warn(`⚠️ ShopShot 감지 전략 "${strategy.name}" 실패:`, err);
      }
    }

    // If no strategy found 2+ images, try ancestor-traversal for single image fallback
    const fallback = strategies.find(s => s.name === 'ancestor-traversal');
    if (fallback) {
      try {
        const result = fallback.detect(allImages);
        if (result) return result;
      } catch {}
    }

    return { images: [], method: 'no-main-image-found' };
  };

  /**
   * Full extraction pipeline: detect images, transform to high-res,
   * extract product info, and build the response object.
   */
  ns.extractAll = function () {
    // Clear style cache from previous runs
    d.clearStyleCache();

    const result = ns.extractThumbnails();
    const { brandName, productName } = d.extractProductInfo();

    // Transform to high-res and deduplicate
    let imageUrls = result.images
      .map(url => d.transformToHighRes(url))
      .filter(url => url && url.startsWith('http'));
    imageUrls = [...new Set(imageUrls)].slice(0, 20);

    // Build display name
    let displayName = '';
    if (brandName && productName) displayName = `${brandName} / ${productName}`;
    else if (brandName) displayName = brandName;
    else if (productName) displayName = productName;
    else displayName = d.extractDomain(window.location.href);

    if (displayName.length > 80) displayName = displayName.substring(0, 77) + '...';

    // Clear style cache after run
    d.clearStyleCache();

    return {
      siteName: d.extractDomain(window.location.href),
      displayName,
      brandName,
      productName,
      url: window.location.href,
      title: document.title,
      images: imageUrls,
      method: result.method,
      containerInfo: result.containerInfo || null,
      depth: result.depth
    };
  };

})(window.ShopShot);
