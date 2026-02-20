/**
 * ShopShot Detection Strategy - Direct CSS-pattern Gallery
 *
 * Matches known gallery CSS patterns (swiper-thumbs, product-thumbnails, etc.)
 * to find product image galleries directly.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.strategies = window.ShopShot.strategies || [];

(function (strategies, d) {

  const GALLERY_PATTERNS = [
    '.swiper-thumbs img, .thumbs-swiper img, [class*="thumb-swiper"] img',
    '.product-thumbnails img, .product-thumbs img, .pdp-thumbnails img',
    '.thumbnail-list img, .thumb-list img',
    'ul.thumbnails img, ul.thumbs img',
    '.product-gallery .swiper-slide img',
    '.product-images .swiper-slide img',
    '.pdp-gallery .swiper-slide img',
    '.vertical-thumbnails img, .side-thumbnails img',
    '[class*="image-list"] img',
    '[class*="imageList"] img'
  ];

  strategies.push({
    name: 'direct-gallery',
    priority: 90,

    detect() {
      for (const pattern of GALLERY_PATTERNS) {
        const imgs = document.querySelectorAll(pattern);
        if (imgs.length < 2) continue;

        const images = [];
        for (const img of imgs) {
          if (d.isInExcludedArea(img)) continue;
          const url = d.getImageUrl(img);
          if (d.isValidProductImageUrl(url)) images.push(url);
        }

        const unique = [...new Set(images)];
        if (unique.length >= 2) {
          return { images: unique, method: 'product-gallery-direct', pattern };
        }
      }

      return null;
    }
  });

})(window.ShopShot.strategies, window.ShopShot.detection);
