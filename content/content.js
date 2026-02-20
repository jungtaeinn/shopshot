/**
 * ShopShot - Content Script
 *
 * Listens for extraction requests from the popup/background and
 * delegates to the modularized detection system.
 */

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'extractThumbnails') {
    try {
      const data = window.ShopShot.extractAll();
      sendResponse({ success: true, data });
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }
  return true;
});

console.log('🖼️ ShopShot 콘텐츠 스크립트 로드됨');
