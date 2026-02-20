/**
 * ShopShot Detection Strategy - Ancestor Traversal
 *
 * Finds the largest product image on the page, then walks up
 * the DOM tree looking for a swiper/gallery container or a
 * group of sibling images.
 */

window.ShopShot = window.ShopShot || {};
window.ShopShot.strategies = window.ShopShot.strategies || [];

(function (strategies, d) {

  function findLargestProductImage(allImages) {
    let best = null;
    let bestArea = 0;

    for (const img of allImages) {
      const rect = img.getBoundingClientRect();
      if (rect.top > window.innerHeight * 1.5) continue;
      if (rect.width < 150 || rect.height < 150) continue;
      if (rect.width / rect.height > 3) continue;
      if (d.isInExcludedArea(img)) continue;

      const url = d.getImageUrl(img);
      if (!d.isValidProductImageUrl(url)) continue;

      const area = rect.width * rect.height;
      if (area > bestArea) {
        bestArea = area;
        best = img;
      }
    }

    return best;
  }

  function collectValidImages(container) {
    const images = [];
    for (const img of container.querySelectorAll('img')) {
      if (d.isInExcludedArea(img)) continue;
      const url = d.getImageUrl(img);
      if (!d.isValidProductImageUrl(url)) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.width / rect.height > 3) continue;
      images.push(url);
    }
    return [...new Set(images)];
  }

  strategies.push({
    name: 'ancestor-traversal',
    priority: 50,

    detect(allImages) {
      const largest = findLargestProductImage(allImages);
      if (!largest) return null;

      let parent = largest.parentElement;

      for (let depth = 0; depth < 10 && parent; depth++) {
        if (d.isExcludedElement(parent)) {
          parent = parent.parentElement;
          continue;
        }

        // Check for gallery-keyword container
        if (d.isGalleryElement(parent)) {
          const images = collectValidImages(parent);
          if (images.length >= 2) {
            return {
              images,
              method: 'swiper-container',
              containerInfo: parent.className || parent.id,
              depth
            };
          }
        }

        // Check for image group
        const images = collectValidImages(parent);
        if (images.length >= 2 && images.length <= 25) {
          return {
            images,
            method: 'ancestor-image-group',
            containerInfo: parent.className || parent.tagName,
            depth
          };
        }

        parent = parent.parentElement;
      }

      // Fallback: return just the main image
      const mainUrl = d.getImageUrl(largest);
      return {
        images: mainUrl ? [mainUrl] : [],
        method: 'main-image-only'
      };
    }
  });

})(window.ShopShot.strategies, window.ShopShot.detection);
