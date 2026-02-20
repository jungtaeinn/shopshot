/**
 * ShopShot Detection - High-resolution URL transformation
 *
 * Converts thumbnail/low-res image URLs to their high-resolution equivalents.
 * Includes site-specific patterns and generic URL parameter transformations.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.detection = window.ShopShot.detection || {};

(function (ns) {

  // Site-specific transform rules. Each rule has a `match` function and a `transform` function.
  // New sites can be added here without touching other code.
  const SITE_RULES = [
    {
      name: 'amazon',
      match: url => url.includes('amazon.com') || url.includes('media-amazon.com'),
      transform: url => url.replace(/\._[A-Za-z0-9,_]+_\./, '.').replace(/\._[A-Za-z0-9,_]+_$/, '')
    },
    {
      name: 'shopify',
      match: url => url.includes('/cdn/shop/') || url.includes('shopify'),
      transform: url => {
        if (url.includes('width=')) return url.replace(/width=\d+/, 'width=1200');
        return url.includes('?') ? url + '&width=1200' : url + '?width=1200';
      }
    },
    {
      name: 'lazada',
      match: url => url.includes('lazada'),
      transform: url => url.replace(/_80x80\./g, '.').replace(/_120x120\./g, '.')
    },
    {
      name: 'naver',
      match: url => url.includes('pstatic.net') || url.includes('naver.net') || url.includes('phinf.'),
      transform: url => {
        let t = url.replace(/\.webp(\?|$)/i, '.jpg$1');
        t = t.replace(/[?&]type=\w+\d*/i, '').replace(/\?&/, '?').replace(/\?$/, '');
        t = t.replace(/\/\d{2,4}x\d{2,4}\//g, '/').replace(/_\d{2,4}x\d{2,4}\./g, '.')
             .replace(/\/w\d+_h\d+\//g, '/').replace(/\/s\d+x\d+\//g, '/');
        return t;
      }
    },
    {
      name: 'nykaa-tira',
      match: url => url.includes('nykaa.com') || url.includes('tirabeauty.com'),
      transform: url => {
        let t = url.replace(/\.webp(\?|$)/i, '.jpg$1');
        t = t.replace(/\/resize-w:\d+\//g, '/resize-w:1000/').replace(/\/resize-h:\d+\//g, '/resize-h:1000/');
        t = t.replace(/\/tr:w-\d+,h-\d+[^/]*\//g, '/tr:w-1000,h-1000,q-100/')
             .replace(/\/tr:w-\d+[^/]*\//g, '/tr:w-1000,q-100/')
             .replace(/\/w_\d+,h_\d+[^/]*\//g, '/w_1000,h_1000,q_100/')
             .replace(/\/w_\d+[^/]*\//g, '/w_1000,q_100/')
             .replace(/[?&]w=\d+/g, '?w=1000').replace(/[?&]h=\d+/g, '&h=1000')
             .replace(/\/\d{2,3}x\d{2,3}\//g, '/');
        return t;
      }
    },
    {
      name: 'sephora',
      match: url => url.includes('sephora.com') || url.includes('sephora-'),
      transform: url => url.replace(/\/\d+x\d+\//g, '/').replace(/_\d+x\d+\./g, '.').replace(/\?.*$/, '')
    }
  ];

  /**
   * Apply generic URL parameter up-scaling for width/height/quality params.
   */
  function applyGenericParamUpscale(url) {
    try {
      const urlObj = new URL(url);
      const params = urlObj.searchParams;
      let modified = false;

      for (const p of ['w', 'width', 'W', 'WIDTH', 'sz', 'size']) {
        if (params.has(p) && parseInt(params.get(p), 10) < 800) {
          params.set(p, '1200');
          modified = true;
        }
      }
      for (const p of ['h', 'height', 'H', 'HEIGHT']) {
        if (params.has(p) && parseInt(params.get(p), 10) < 800) {
          params.set(p, '1200');
          modified = true;
        }
      }
      for (const p of ['q', 'quality', 'Q', 'QUALITY']) {
        if (params.has(p)) {
          params.set(p, '100');
          modified = true;
        }
      }

      return modified ? urlObj.toString() : url;
    } catch {
      return url;
    }
  }

  /**
   * Strip common thumbnail suffixes from the URL path.
   */
  function stripThumbnailSuffixes(url) {
    return url
      .replace(/(_thumb|_thumbnail|_small|_s|_t|_mini|_xs|_sm|_md)(\.(jpg|jpeg|png|gif|webp))/gi, '$2')
      .replace(/(-thumb|-thumbnail|-small|-mini)(\.(jpg|jpeg|png|gif|webp))/gi, '$2')
      .replace(/\/(\d{2,3})x(\d{2,3})\//g, '/')
      .replace(/_(\d{2,3})x(\d{2,3})\./g, '.')
      .replace(/-(\d{2,3})x(\d{2,3})\./g, '.');
  }

  /**
   * Transform an image URL to the highest resolution version available.
   */
  ns.transformToHighRes = function (url) {
    if (!url || !url.startsWith('http')) return url;

    // Try site-specific rules first
    for (const rule of SITE_RULES) {
      if (rule.match(url)) return rule.transform(url);
    }

    // Generic transformations
    let result = applyGenericParamUpscale(url);
    result = stripThumbnailSuffixes(result);
    return result;
  };

})(window.ShopShot.detection);
