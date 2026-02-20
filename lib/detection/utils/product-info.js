/**
 * ShopShot Detection - Product info extraction
 *
 * Extracts brand name and product name from the current page using
 * structured data (JSON-LD, Open Graph), DOM selectors, and heuristics.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.detection = window.ShopShot.detection || {};

(function (ns) {

  const INVALID_BRAND_PATTERNS = [
    '웰컴쿠폰', '대상자', '멤버십', '할인', '무료배송', '적립', '포인트',
    '이벤트', '프로모션', '쿠폰', '혜택', '특가', '세일'
  ];

  function tryJsonLd() {
    let brand = '', product = '';
    try {
      const scripts = document.querySelectorAll('script[type="application/ld+json"]');
      for (const script of scripts) {
        const data = JSON.parse(script.textContent);
        const items = Array.isArray(data) ? data : [data];
        for (const item of items) {
          if (item['@type'] === 'Product' || item['@type']?.includes('Product')) {
            if (item.brand) {
              brand = typeof item.brand === 'string'
                ? item.brand
                : (item.brand.name || item.brand['@id'] || '');
            }
            if (item.name) product = item.name;
            if (brand || product) return { brand, product };
          }
          if (item['@type'] === 'BreadcrumbList' && item.itemListElement) {
            const b = item.itemListElement.find(i => i.name && (i.position === 2 || i.position === 3));
            if (b && !brand) brand = b.name;
          }
        }
      }
    } catch {}
    return { brand, product };
  }

  function tryMetaTags(brand, product) {
    if (!brand) {
      const el = document.querySelector('meta[property="product:brand"], meta[property="og:brand"], meta[name="brand"]');
      if (el) brand = el.content;
    }
    if (!product) {
      const el = document.querySelector('meta[property="og:title"], meta[name="title"]');
      if (el) product = el.content;
    }
    return { brand, product };
  }

  function tryBrandSelectors(brand) {
    if (brand) return brand;

    const imgSelectors = [
      '#brandteaser img[title]', '#brand img[title]',
      '[id*="brand"] img[title]', '[class*="brand"] img[title]',
      '[data-feature-name="brandBar"] img[title]', 'a[id*="brand"] img[title]'
    ];
    for (const sel of imgSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const title = el.getAttribute('title') || el.getAttribute('alt');
        if (title && title.length > 1 && title.length < 100) return title;
      }
    }

    const textSelectors = [
      '[itemprop="brand"]', '#brand', '[id*="brand"] a', '[data-brand]',
      '.brand-name', '.product-brand', '.pdp-brand',
      'a[class*="brand"]', 'span[class*="brand"]', '.manufacturer'
    ];
    for (const sel of textSelectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = (el.textContent || el.getAttribute('content') || el.getAttribute('data-brand') || '').trim();
        if (text && text.length > 1 && text.length < 100) return text;
      }
    }

    return '';
  }

  function tryProductNameSelectors(name) {
    if (name) return name;

    const selectors = [
      '#productTitle', '#title', '[id*="productTitle"]', '[id*="product-title"]',
      '[id*="productName"]', '[id*="product-name"]', '[itemprop="name"]',
      'h1.product-title', 'h1.pdp-title', '.product-name h1', '.product-title',
      'h1[class*="product"]', 'h1[class*="title"]', 'h1'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = (el.textContent || '').trim();
        if (text && text.length > 3 && text.length < 300) return text;
      }
    }

    return document.title.replace(/\s*[-|–]\s*.+$/, '').replace(/\s*\|.+$/, '').trim();
  }

  function cleanBrand(brand) {
    brand = brand.replace(/^by\s+/i, '').replace(/\s+브랜드$/, '').trim();
    if (INVALID_BRAND_PATTERNS.some(p => brand.includes(p))) return '';
    return brand;
  }

  function cleanProductName(name) {
    return name
      .replace(/^Amazon\.com:\s*/i, '')
      .replace(/^Buy\s+/i, '')
      .replace(/\s+Online\s+at.*/i, '')
      .replace(/\s*[-|–]\s*Amazon.*$/i, '')
      .replace(/\s*[-|–]\s*네이버.*$/i, '')
      .trim();
  }

  /**
   * Extract brand name and product name from the current page.
   */
  ns.extractProductInfo = function () {
    let { brand, product } = tryJsonLd();
    ({ brand, product } = tryMetaTags(brand, product));
    brand = tryBrandSelectors(brand);
    product = tryProductNameSelectors(product);
    brand = cleanBrand(brand);
    product = cleanProductName(product);

    // Naver pattern: "ProductName : BrandName"
    if (!brand && product.includes(' : ')) {
      const parts = product.split(' : ');
      if (parts.length >= 2) {
        brand = parts[parts.length - 1].trim();
        product = parts.slice(0, -1).join(' : ').trim();
      }
    }

    return { brandName: brand, productName: product };
  };

})(window.ShopShot.detection);
