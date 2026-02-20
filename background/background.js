/**
 * ShopShot - Background Service Worker
 *
 * Handles background tasks: tab communication, data persistence.
 */

// ============================================================
// Storage helpers
// ============================================================

async function saveCaptureData(data) {
  const result = await chrome.storage.local.get(['capturedData']);
  const capturedData = result.capturedData || [];

  const existingIndex = capturedData.findIndex(
    item => item.siteName === data.siteName
  );

  const entry = { ...data, capturedAt: new Date().toISOString() };

  if (existingIndex >= 0) {
    capturedData[existingIndex] = entry;
  } else {
    capturedData.push(entry);
  }

  await chrome.storage.local.set({ capturedData });
  return capturedData;
}

async function getCapturedData() {
  const result = await chrome.storage.local.get(['capturedData']);
  return result.capturedData || [];
}

async function clearCapturedData() {
  await chrome.storage.local.set({ capturedData: [] });
}

// ============================================================
// Message handler
// ============================================================

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'captureCurrentTab') {
    (async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (!tab) {
          sendResponse({ success: false, error: '❌ 활성 탭을 찾을 수 없습니다.' });
          return;
        }

        const response = await chrome.tabs.sendMessage(tab.id, { action: 'extractThumbnails' });

        if (response.success) {
          const updatedData = await saveCaptureData(response.data);
          sendResponse({ success: true, data: response.data, allData: updatedData });
        } else {
          sendResponse(response);
        }
      } catch (error) {
        sendResponse({ success: false, error: error.message });
      }
    })();
    return true;
  }

  if (request.action === 'getCapturedData') {
    (async () => {
      const data = await getCapturedData();
      sendResponse({ success: true, data });
    })();
    return true;
  }

  if (request.action === 'clearCapturedData') {
    (async () => {
      await clearCapturedData();
      sendResponse({ success: true });
    })();
    return true;
  }
});

console.log('🚀 ShopShot 백그라운드 서비스 시작됨');
