/**
 * ShopShot Detection Strategy - Naver Brand Store
 *
 * Detects Naver brand store galleries based on ul > li > img structure
 * with characteristic alt-text patterns and CDN domains.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.strategies = window.ShopShot.strategies || [];

(function (strategies, d) {

  strategies.push({
    name: 'naver-gallery',
    priority: 100,

    detect(allImages) {
      let galleryUl = null;

      for (const img of allImages) {
        const alt = img.alt || '';
        const src = img.src || img.dataset?.src || '';

        const isNaverAlt = alt.includes('추가이미지') || alt.includes('상품이미지') || alt.includes('대표이미지');
        const isNaverCdn = src.includes('shop-phinf.pstatic.net') || src.includes('phinf.pstatic.net');

        if ((isNaverAlt || isNaverCdn) && src) {
          let parent = img.parentElement;
          for (let i = 0; i < 5 && parent; i++) {
            if (parent.tagName === 'UL') { galleryUl = parent; break; }
            parent = parent.parentElement;
          }
          if (galleryUl) break;
        }
      }

      if (!galleryUl) return null;

      const images = [];
      for (const li of galleryUl.querySelectorAll(':scope > li')) {
        const img = li.querySelector('img');
        if (!img) continue;
        const src = img.src || img.dataset?.src || '';
        if (src && src.startsWith('http') && !src.includes('icon') && !src.includes('logo')) {
          images.push(src);
        }
      }

      const unique = [...new Set(images)];
      if (unique.length < 2) return null;

      return { images: unique, method: 'naver-gallery-ul', pattern: 'ul > li > img' };
    }
  });

})(window.ShopShot.strategies, window.ShopShot.detection);
