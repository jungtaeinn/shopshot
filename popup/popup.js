/**
 * ShopShot - Popup Script
 *
 * URL-based product thumbnail extraction with Excel export.
 * Uses content script injection + messaging to avoid code duplication.
 */

// ============================================================
// State
// ============================================================

const state = {
  status: 'idle',
  urls: '',
  progress: 0,
  progressMessage: '',
  logs: [],
  capturedData: [],
  error: ''
};

const METHOD_LABELS = {
  'naver-gallery-ul': '🛒 네이버 갤러리',
  'product-gallery-direct': '🖼️ 상품 갤러리',
  'score-based-gallery': '🎯 자동 갤러리 감지',
  'swiper-container': '🔄 스와이퍼 갤러리',
  'ancestor-image-group': '📦 이미지 그룹',
  'main-image-only': '🖼️ 대표 이미지',
  'no-main-image-found': '⚠️ 이미지 없음',
};

function getMethodLabel(method) {
  return METHOD_LABELS[method] || method;
}

// ============================================================
// Rendering (event delegation to avoid listener leaks)
// ============================================================

function render() {
  const app = document.getElementById('app');
  let html = '';

  if (state.status !== 'loading') {
    html += `
      <div class="input-section">
        <label class="input-label">📎 상품 URL 입력</label>
        <div class="input-hint">여러 URL은 줄바꿈 또는 콤마(,)로 구분해 주세요</div>
        <textarea
          class="url-textarea"
          id="urlInput"
          placeholder="https://www.amazon.com/dp/B00AHTK5WC&#10;https://www.sephora.com/product/..."
        >${escapeHtml(state.urls)}</textarea>
      </div>

      <button class="btn btn-primary" data-action="capture">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>
        <span>이미지 추출 시작</span>
      </button>
    `;
  }

  if (state.status === 'loading') {
    html += `
      <div class="progress-section">
        <div class="progress-header">
          <span class="progress-text">${escapeHtml(state.progressMessage || '⏳ 준비 중...')}</span>
          <span class="progress-percent">${state.progress}%</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width: ${state.progress}%"></div>
        </div>
        ${state.logs.length > 0 ? `
          <div class="log-section">
            ${state.logs.map(log =>
              `<div class="log-entry ${log.type}">${escapeHtml(log.message)}</div>`
            ).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  if (state.status === 'success' && state.capturedData.length > 0) {
    const totalImages = state.capturedData.reduce((sum, s) => sum + s.images.length, 0);

    html += `
      <div class="status success">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span>✅ ${state.capturedData.length}개 사이트에서 총 ${totalImages}개 이미지 추출 완료!</span>
      </div>

      <div class="result-section">
        <div class="section-title">
          <span>📋 추출 결과</span>
          <span class="count">${state.capturedData.length}</span>
        </div>
        <div class="sites-list">
          ${state.capturedData.map(site => `
            <div class="site-item">
              <div class="site-header">
                <span class="site-name">${escapeHtml(site.displayName || site.siteName)}</span>
                <span class="image-count">${site.images.length}</span>
              </div>
              <div class="site-method">${getMethodLabel(site.method)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="actions-bar">
        <button class="btn btn-success" data-action="download">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          📊 엑셀 다운로드
        </button>
        <button class="btn btn-outline" data-action="clear">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
          🔄 새로 캡쳐
        </button>
      </div>
    `;
  }

  if (state.status === 'error') {
    html += `
      <div class="status error">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="15" y1="9" x2="9" y2="15"></line>
          <line x1="9" y1="9" x2="15" y2="15"></line>
        </svg>
        <span>${escapeHtml(state.error)}</span>
      </div>
      <div style="margin-top:12px">
        <button class="btn btn-outline" data-action="clear" style="width:100%">🔄 다시 시도하기</button>
      </div>
    `;
  }

  app.innerHTML = html;
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============================================================
// Event delegation (single listener, no leaks on re-render)
// ============================================================

document.getElementById('app').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  if (action === 'capture') handleCapture();
  else if (action === 'download') handleDownload();
  else if (action === 'clear') handleClear();
});

document.getElementById('app').addEventListener('input', (e) => {
  if (e.target.id === 'urlInput') {
    state.urls = e.target.value;
  }
});

// ============================================================
// URL Parsing
// ============================================================

function parseUrls(text) {
  return text
    .replace(/[\r\n\t]+/g, ' ')
    .split(/[\s,]+/)
    .map(url => url.trim())
    .filter(url => url && url.startsWith('http'))
    .filter((url, i, self) => self.indexOf(url) === i);
}

// ============================================================
// Capture Logic
// ============================================================

async function handleCapture() {
  const urlList = parseUrls(state.urls);

  if (urlList.length === 0) {
    state.status = 'error';
    state.error = '⛔ http:// 또는 https://로 시작하는 URL을 입력해 주세요.';
    render();
    return;
  }

  state.status = 'loading';
  state.progress = 0;
  state.progressMessage = '⏳ 준비 중...';
  state.logs = [];
  state.capturedData = [];
  state.error = '';
  render();

  const results = [];

  for (let i = 0; i < urlList.length; i++) {
    const url = urlList[i];
    state.progress = Math.round((i / urlList.length) * 80) + 10;
    state.progressMessage = `🔍 페이지 분석 중... (${i + 1}/${urlList.length})`;
    state.logs.push({ type: 'info', message: `🌐 ${url}` });
    render();

    const result = await captureUrl(url);

    if (result.success) {
      results.push(result.data);
      state.logs.push({
        type: 'success',
        message: `✅ ${result.data.displayName || result.data.siteName}: ${result.data.images.length}개 이미지`
      });
    } else {
      state.logs.push({ type: 'error', message: `❌ ${url}: ${result.error}` });
    }
    render();
  }

  state.progress = 100;
  state.progressMessage = '🎉 추출 완료!';
  state.status = 'success';
  state.capturedData = results;

  try {
    await chrome.storage.local.set({ capturedData: results });
  } catch {}

  render();
}

/**
 * Opens a tab, injects content script, and extracts thumbnails via messaging.
 * Eliminates the duplicated extractThumbnailsFromPage() function.
 */
async function captureUrl(url) {
  let tabId = null;

  const cleanup = async () => {
    if (tabId !== null) {
      try { await chrome.tabs.remove(tabId); } catch {}
      tabId = null;
    }
  };

  try {
    const tab = await chrome.tabs.create({ url, active: false });
    tabId = tab.id;

    await waitForTabLoad(tabId, 30000);

    // Wait for dynamic content
    await sleep(2000);

    // Inject detection modules + content script (covers pages opened programmatically)
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: [
          'lib/detection/utils/image-url.js',
          'lib/detection/utils/high-res.js',
          'lib/detection/utils/dom-helpers.js',
          'lib/detection/utils/product-info.js',
          'lib/detection/strategies/naver-gallery.js',
          'lib/detection/strategies/direct-gallery.js',
          'lib/detection/strategies/structural-gallery.js',
          'lib/detection/strategies/scored-gallery.js',
          'lib/detection/strategies/ancestor-traversal.js',
          'lib/detection/index.js',
          'content/content.js'
        ]
      });
    } catch {
      // Content scripts may already be injected via manifest — continue
    }

    await sleep(300);

    // Message the content script to extract thumbnails
    const response = await chrome.tabs.sendMessage(tabId, { action: 'extractThumbnails' });

    await cleanup();

    if (response && response.success) {
      return { success: true, data: response.data };
    }
    return { success: false, error: response?.error || '이미지를 찾을 수 없습니다' };

  } catch (error) {
    await cleanup();
    return { success: false, error: error.message };
  }
}

function waitForTabLoad(tabId, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('⏱️ 페이지 로드 시간이 초과되었습니다'));
    }, timeoutMs);

    function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }

    chrome.tabs.onUpdated.addListener(listener);
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ============================================================
// WebP to PNG conversion (with proper memory cleanup)
// ============================================================

function convertWebPToPNG(blob) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      img.onload = null;
      img.onerror = null;
      img.src = '';
    };

    img.onload = () => {
      let canvas = null;
      try {
        canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);

        canvas.toBlob((pngBlob) => {
          canvas.width = 0;
          canvas.height = 0;
          canvas = null;
          cleanup();
          pngBlob ? resolve(pngBlob) : reject(new Error('Canvas to PNG failed'));
        }, 'image/png');
      } catch (err) {
        if (canvas) { canvas.width = 0; canvas.height = 0; canvas = null; }
        cleanup();
        reject(err);
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Image load failed for conversion'));
    };

    img.src = objectUrl;
  });
}

// ============================================================
// Image format validation (magic bytes)
// ============================================================

async function detectImageFormat(blob) {
  const buf = await blob.slice(0, 12).arrayBuffer();
  const b = new Uint8Array(buf);

  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return { ok: true, ext: 'png' };
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return { ok: true, ext: 'jpeg' };
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return { ok: true, ext: 'gif' };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { ok: false, ext: 'webp' };

  return { ok: false, ext: 'unknown' };
}

// ============================================================
// Image download + base64 (with abort controller)
// ============================================================

async function downloadImageAsBase64(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(url, {
      headers: { Accept: 'image/*', Referer: url },
      redirect: 'follow',
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    if (!res.ok) return null;

    let blob = await res.blob();
    const fmt = await detectImageFormat(blob);

    if (fmt.ext === 'webp') {
      try {
        const pngBlob = await convertWebPToPNG(blob);
        blob = pngBlob;
        return await blobToBase64(blob, 'png');
      } catch {
        return null;
      }
    }

    if (!fmt.ok) return null;
    return await blobToBase64(blob, fmt.ext);

  } catch {
    clearTimeout(timeoutId);
    return null;
  }
}

function blobToBase64(blob, ext) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result.split(',')[1];
      resolve({ base64, extension: ext });
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ============================================================
// Excel Download (with proper resource cleanup)
// ============================================================

async function handleDownload() {
  let workbook = null;
  let blobUrl = null;

  const cleanupResources = () => {
    if (blobUrl) {
      try { URL.revokeObjectURL(blobUrl); } catch {}
      blobUrl = null;
    }
    workbook = null;
  };

  try {
    const stored = await chrome.storage.local.get(['capturedData']);
    const capturedData = stored.capturedData || state.capturedData;

    if (!capturedData || capturedData.length === 0) {
      state.status = 'error';
      state.error = '⛔ 다운로드할 데이터가 없습니다.';
      render();
      return;
    }

    state.status = 'loading';
    state.progress = 0;
    state.progressMessage = '📊 엑셀 파일 생성 중...';
    state.logs = [];
    render();

    const IMG_SIZE = 300;
    const COL_WIDTH = 42;
    const ROW_HEIGHT = 225;
    const MAX_IMAGES = 20;

    workbook = new ExcelJS.Workbook();
    workbook.creator = 'ShopShot';
    workbook.created = new Date();

    const ws = workbook.addWorksheet('상품 이미지', {
      properties: { tabColor: { argb: 'FFF06529' } }
    });

    const columns = [{ header: '상품명', key: 'siteName', width: 18 }];
    for (let i = 1; i <= MAX_IMAGES; i++) {
      columns.push({ header: `이미지${i}`, key: `img${i}`, width: COL_WIDTH });
    }
    ws.columns = columns;

    const headerRow = ws.getRow(1);
    headerRow.height = 25;
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF06529' } };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFEBE8E4' } },
        left: { style: 'thin', color: { argb: 'FFEBE8E4' } },
        bottom: { style: 'thin', color: { argb: 'FFEBE8E4' } },
        right: { style: 'thin', color: { argb: 'FFEBE8E4' } },
      };
    });

    const totalImages = capturedData.reduce((sum, s) => sum + Math.min(s.images.length, MAX_IMAGES), 0);
    let processed = 0;

    for (const site of capturedData) {
      if (site.images.length === 0) continue;

      const label = site.displayName || site.siteName;
      state.logs.push({ type: 'info', message: `📥 ${label} 이미지 다운로드 중...` });
      render();

      const row = ws.addRow({ siteName: label });
      row.height = ROW_HEIGHT;

      const siteCell = row.getCell(1);
      siteCell.font = { bold: true, size: 10 };
      siteCell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      const images = site.images.slice(0, MAX_IMAGES);
      let successCount = 0;

      for (const imageUrl of images) {
        processed++;
        state.progress = Math.round((processed / totalImages) * 90) + 5;
        state.progressMessage = `🖼️ 이미지 다운로드 중... (${processed}/${totalImages})`;
        render();

        const result = await downloadImageAsBase64(imageUrl);
        if (!result?.base64) continue;

        const imageId = workbook.addImage({
          base64: result.base64,
          extension: result.extension,
        });
        result.base64 = null;

        ws.addImage(imageId, {
          tl: { col: successCount + 1 + 0.05, row: row.number - 1 + 0.05 },
          ext: { width: IMG_SIZE, height: IMG_SIZE },
        });

        successCount++;
      }

      state.logs.push({ type: 'success', message: `✅ ${label}: ${successCount}/${images.length}개 완료` });
      render();
    }

    state.progress = 95;
    state.progressMessage = '💾 파일 저장 중...';
    render();

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    blobUrl = URL.createObjectURL(blob);

    const timestamp = new Date().toISOString().slice(0, 10);

    // Use onChanged to clean up blob URL after download completes
    const downloadId = await new Promise((resolve, reject) => {
      chrome.downloads.download({
        url: blobUrl,
        filename: `shopshot_${timestamp}.xlsx`,
        saveAs: true
      }, (id) => {
        if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
        else resolve(id);
      });
    });

    // Listen for download completion to clean up resources
    const onChanged = (delta) => {
      if (delta.id === downloadId && delta.state?.current === 'complete') {
        chrome.downloads.onChanged.removeListener(onChanged);
        cleanupResources();
      }
      if (delta.id === downloadId && delta.state?.current === 'interrupted') {
        chrome.downloads.onChanged.removeListener(onChanged);
        cleanupResources();
      }
    };
    chrome.downloads.onChanged.addListener(onChanged);

    // Fallback cleanup if popup closes before download completes
    setTimeout(cleanupResources, 30000);

    state.progress = 100;
    state.progressMessage = '🎉 완료!';
    state.status = 'success';
    state.logs.push({ type: 'success', message: '📊 엑셀 파일 생성 완료!' });
    render();

  } catch (error) {
    cleanupResources();
    state.status = 'error';
    state.error = error.message || '❌ 다운로드 중 오류가 발생했습니다.';
    render();
  }
}

// ============================================================
// Clear
// ============================================================

function handleClear() {
  state.capturedData = [];
  state.logs = [];
  chrome.storage.local.remove(['capturedData']).catch(() => {});

  state.status = 'idle';
  state.urls = '';
  state.progress = 0;
  state.progressMessage = '';
  state.error = '';
  render();
}

// ============================================================
// Init
// ============================================================

async function init() {
  try {
    const result = await chrome.storage.local.get(['capturedData']);
    if (result.capturedData?.length > 0) {
      state.capturedData = result.capturedData;
      state.status = 'success';
    }
  } catch {}
  render();
}

document.addEventListener('DOMContentLoaded', init);
