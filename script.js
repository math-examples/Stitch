// ─── i18n ───────────────────────────────────────────────────────
const i18n = {
  en: {
    navTitle: "Stitch",
    heroTitle: "Stitch & Combine",
    heroSub: "Combine photos, screenshots, or documents into one image.",
    choosePhotos: "Choose Photos",
    layout: "Layout",
    layoutGrid: "Grid",
    layoutHorizontal: "Horizontal",
    layoutVertical: "Vertical",
    layoutStory: "📱 Story / TikTok",
    stitchMode: "Screenshot Stitch",
    format: "Format",
    quality: "Quality",
    gap: "Gap",
    bgColor: "Background",
    maxWidth: "Max Width",
    watermark: "Watermark",
    watermarkPlaceholder: "Optional text",
    combine: "Combine Images",
    combining: "Combining...",
    save: "Save to Photos",
    saving: "Saving...",
    reset: "Reset",
    processing: "Processing...",
    preparing: "Preparing preview...",
    done: "Done",
    preparingImages: "Processing images...",
    encoding: "Encoding off-thread...",
    encodingMain: "Encoding on main thread...",
    savingText: "Saving...",
    alertNoImages: "Please add images first",
    alertFailed: "Failed to combine images",
    reorderHint: "Drag to reorder · first image is on top",
    updateTitle: "🆕 A new version of Stitch is available",
    updateBtn: "Update",
    toastShareCancelled: "Share cancelled",
  },
  zh: {
    navTitle: "拼图",
    heroTitle: "拼接与合并",
    heroSub: "将照片、截图或文档合并为一张精美图片。",
    choosePhotos: "选择照片",
    layout: "布局",
    layoutGrid: "网格",
    layoutHorizontal: "横向",
    layoutVertical: "纵向",
    layoutStory: "📱 故事 / TikTok",
    stitchMode: "截图拼接",
    format: "格式",
    quality: "质量",
    gap: "间距",
    bgColor: "背景",
    maxWidth: "最大宽度",
    watermark: "水印",
    watermarkPlaceholder: "可选文字",
    combine: "合并图片",
    combining: "合并中...",
    save: "保存到相册",
    saving: "保存中...",
    reset: "重置",
    processing: "处理中...",
    preparing: "准备预览...",
    done: "完成",
    preparingImages: "处理图片...",
    encoding: "后台编码中...",
    encodingMain: "主线程编码中...",
    savingText: "保存中...",
    alertNoImages: "请先添加图片",
    alertFailed: "合并图片失败",
    reorderHint: "拖拽重新排序 · 第一张图片在最上方",
    updateTitle: "🆕 拼图有新版本可用",
    updateBtn: "更新",
    toastShareCancelled: "已取消分享",
  },
};

const isChinese = navigator.language?.toLowerCase().startsWith("zh");
const t = isChinese ? i18n.zh : i18n.en;

function applyI18n() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (t[key]) el.textContent = t[key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.dataset.i18nPlaceholder;
    if (t[key]) el.placeholder = t[key];
  });
  if (isChinese) {
    document.title = "拼图";
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (ogTitle) ogTitle.setAttribute("content", "拼图 — 拼接与合并照片");
    if (ogDesc) ogDesc.setAttribute("content", "将照片、截图或文档合并为一张精美图片。免费、私密、无需上传。");
    if (twTitle) twTitle.setAttribute("content", "拼图 — 拼接与合并照片");
    if (twDesc) twDesc.setAttribute("content", "将照片、截图或文档合并为一张精美图片。免费、私密、无需上传。");
  }
}

applyI18n();

// ─── Toast (non-blocking replacement for alert) ─────────────────
function showToast(message, duration = 3000) {
  let toast = document.getElementById("stitch-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "stitch-toast";
    toast.style.cssText = `
      position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%);
      background: rgba(0,0,0,0.85); color: #fff; padding: 12px 24px;
      border-radius: 24px; font-size: 14px; z-index: 9999;
      pointer-events: none; opacity: 0; transition: opacity 0.3s ease;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      max-width: 80vw; text-align: center;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  // Force reflow then fade in
  toast.style.opacity = "0";
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      toast.style.opacity = "1";
    });
  });
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.style.opacity = "0";
  }, duration);
}

// ─── Service Worker Registration with Auto-Update ─────────────────
let swRegistration = null;
if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      swRegistration = await navigator.serviceWorker.register("./service-worker.js");
      checkForUpdate();
    } catch (err) {
      console.log("SW registration failed:", err);
    }
  });
}
function checkForUpdate() {
  if (!swRegistration) return;
  swRegistration.addEventListener("updatefound", () => {
    const newWorker = swRegistration.installing;
    newWorker.addEventListener("statechange", () => {
      if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner();
      }
    });
  });
  setInterval(() => {
    swRegistration.update();
  }, 60000);
}
function showUpdateBanner() {
  document.getElementById("updateBanner").classList.remove("hidden");
}
document.getElementById("updateBtn").addEventListener("click", () => {
  if (swRegistration && swRegistration.waiting) {
    swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
  }
  window.location.reload();
});
navigator.serviceWorker?.addEventListener("controllerchange", () => {
  window.location.reload();
});

// ─── DOM References ───────────────────────────────────────────────
const fileInput = document.getElementById("fileInput");
const imageList = document.getElementById("imageList");
const layout = document.getElementById("layout");
const gapInput = document.getElementById("gap");
const bgColor = document.getElementById("bgColor");
const maxWidthInput = document.getElementById("maxWidth");
const format = document.getElementById("format");
const quality = document.getElementById("quality");
const watermark = document.getElementById("watermark");
const stitchMode = document.getElementById("stitchMode");
const combineBtn = document.getElementById("combineBtn");
const preview = document.getElementById("preview");
const resetBtn = document.getElementById("resetBtn");
const progressWrap = document.getElementById("progressWrap");
const progressFill = document.getElementById("progressFill");
const progressText = document.getElementById("progressText");
let images = [];

// ─── Image Loading ────────────────────────────────────────────────
fileInput.addEventListener("change", async (e) => {
  const files = Array.from(e.target.files);
  for (const file of files) {
    const img = await loadImage(file);
    images.push(img);
  }
  renderList();
  haptic();
});
resetBtn.addEventListener("click", () => {
  images = [];
  renderList();
  preview.innerHTML = "";
  fileInput.value = "";
});

// ─── Combine (preview only — no encoding here) ────────────────────
combineBtn.addEventListener("click", async () => {
  if (images.length === 0) {
    showToast(t.alertNoImages);
    return;
  }
  combineBtn.disabled = true;
  combineBtn.textContent = t.combining;
  showProgress(10, t.preparing);
  await nextFrame();
  await sleep(60);
  try {
    const canvas = buildPreviewCanvas();
    showProgress(100, t.done);
    preview.innerHTML = "";
    preview.appendChild(canvas);
    addDownload(canvas);
    haptic();
  } catch (err) {
    showToast(t.alertFailed);
    console.error(err);
  } finally {
    hideProgress();
    combineBtn.disabled = false;
    combineBtn.textContent = t.combine;
  }
});

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

let dragSrc = null;
let tapSelectIndex = null;

function renderList() {
  imageList.innerHTML = "";
  // Remove existing hint if present
  const existingHint = document.querySelector(".reorder-hint");
  if (existingHint) existingHint.remove();

  if (images.length > 1) {
    const hint = document.createElement("p");
    hint.className = "reorder-hint";
    hint.textContent = t.reorderHint;
    imageList.parentNode.insertBefore(hint, imageList.nextSibling);
  }
  images.forEach((img, index) => {
    const div = document.createElement("div");
    div.className = "image-item";
    div.draggable = true;
    div.dataset.index = index;
    div.innerHTML = `
      <img src="${img.src}" alt="Image ${index + 1}" />
      <div class="image-order">${index + 1}</div>
      <div class="image-handle">☰</div>
      <div class="remove">×</div>
    `;
    div.querySelector(".remove").onclick = (e) => {
      e.stopPropagation();
      images.splice(index, 1);
      renderList();
    };
    div.addEventListener("dragstart", dragStart);
    div.addEventListener("dragover", dragOver);
    div.addEventListener("dragleave", dragLeave);
    div.addEventListener("drop", drop);
    div.addEventListener("dragend", dragEnd);
    div.addEventListener("click", (e) => {
      if (e.target.classList.contains("remove")) return;
      if (tapSelectIndex === null) {
        tapSelectIndex = index;
        div.classList.add("tap-select");
      } else if (tapSelectIndex === index) {
        tapSelectIndex = null;
        div.classList.remove("tap-select");
      } else {
        const moved = images.splice(tapSelectIndex, 1)[0];
        images.splice(index, 0, moved);
        tapSelectIndex = null;
        renderList();
        haptic();
      }
    });
    imageList.appendChild(div);
  });
}

function dragStart() {
  dragSrc = +this.dataset.index;
  this.classList.add("is-dragging");
}
function dragOver(e) {
  e.preventDefault();
  this.classList.add("drag-over");
}
function dragLeave() {
  this.classList.remove("drag-over");
}
function drop(e) {
  e.preventDefault();
  this.classList.remove("drag-over");
  const target = +this.dataset.index;
  if (dragSrc === null || dragSrc === target) return;
  const moved = images.splice(dragSrc, 1)[0];
  images.splice(target, 0, moved);
  tapSelectIndex = null;
  renderList();
  haptic();
}
function dragEnd() {
  this.classList.remove("is-dragging");
}

// ─── Shared scaling (SINGLE SOURCE OF TRUTH) ───────────────────
function scaleAll(imgs, maxW) {
  return imgs.map((img) => {
    let w = img.width, h = img.height;
    if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
    return { img, w, h };
  });
}

// ─── Build preview (fast, main thread) ───────────────────────────
function buildPreviewCanvas() {
  const g = +gapInput.value || 0;
  const bg = bgColor.value;
  const maxW = +maxWidthInput.value || 2000;
  const wm = watermark.value.trim();
  const stitch = stitchMode.checked;

  if (layout.value === "story") {
    return buildStoryPreview(g, bg, wm, maxW);
  }
  if (stitch) {
    return buildStitchPreview(g, bg, maxW, wm);
  }
  switch (layout.value) {
    case "horizontal": return buildHorizontalPreview(g, bg, maxW, wm);
    case "grid":       return buildGridPreview(g, bg, maxW, wm);
    default:           return buildVerticalPreview(g, bg, maxW, wm);
  }
}

function buildVerticalPreview(g, bg, maxW, wm) {
  const scaled = scaleAll(images, maxW);
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  let y = 0;
  for (const { img, w, h } of scaled) {
    ctx.drawImage(img, 0, y, w, h);
    y += h + g;
  }
  drawWatermark(ctx, width, height, wm);
  return canvas;
}

function buildHorizontalPreview(g, bg, maxW, wm) {
  const scaled = scaleAll(images, maxW);
  const height = Math.max(...scaled.map((s) => s.h));
  const width = scaled.reduce((sum, s) => sum + s.w, 0) + g * (scaled.length - 1);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  let x = 0;
  for (const { img, w, h } of scaled) {
    const dy = (height - h) / 2;
    ctx.drawImage(img, x, dy, w, h);
    x += w + g;
  }
  drawWatermark(ctx, width, height, wm);
  return canvas;
}

function buildGridPreview(g, bg, maxW, wm) {
  const cols = Math.ceil(Math.sqrt(images.length));
  const scaled = scaleAll(images, maxW);
  const cellW = Math.max(...scaled.map((s) => s.w));
  const cellH = Math.max(...scaled.map((s) => s.h));
  const rows = Math.ceil(scaled.length / cols);
  const canvas = document.createElement("canvas");
  canvas.width = cols * cellW + g * (cols - 1);
  canvas.height = rows * cellH + g * (rows - 1);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  scaled.forEach(({ img, w, h }, i) => {
    const x = (i % cols) * (cellW + g);
    const y = Math.floor(i / cols) * (cellH + g);
    ctx.drawImage(img, x, y, w, h);
  });
  drawWatermark(ctx, canvas.width, canvas.height, wm);
  return canvas;
}

function buildStitchPreview(g, bg, maxW, wm) {
  const scaled = scaleAll(images, maxW);
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s, i) => sum + s.h - (i === 0 ? 0 : g * 2), 0);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  let y = 0;
  scaled.forEach(({ img, w, h }, i) => {
    ctx.drawImage(img, 0, y, w, h);
    y += h - (i < scaled.length - 1 ? g * 2 : 0);
  });
  drawWatermark(ctx, width, height, wm);
  return canvas;
}

function buildStoryPreview(g, bg, wm, maxW = 1080) {
  const scaled = images.map((img) => {
    let w = maxW;
    let h = Math.round((img.height * maxW) / img.width);
    return { img, w, h };
  });
  const totalH = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);
  const canvas = document.createElement("canvas");
  canvas.width = maxW;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, maxW, 1920);
  let y = Math.max(0, (1920 - totalH) / 2);
  for (const { img, w, h } of scaled) {
    ctx.drawImage(img, 0, y, w, h);
    y += h + g;
  }
  drawWatermark(ctx, maxW, 1920, wm);
  return canvas;
}

function drawWatermark(ctx, width, height, text) {
  if (!text) return;
  ctx.font = "600 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.textAlign = "right";
  ctx.fillText(text, width - 20, height - 20);
}

// ─── Download (TRUE off-thread encoding) ─────────────────────────
function addDownload(previewCanvas) {
  const btn = document.createElement("button");
  btn.className = "download-btn";
  btn.textContent = t.save;
  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = t.saving;
    showProgress(0, t.processing);
    try {
      showProgress(20, t.preparingImages);
      const bitmaps = await Promise.all(
        images.map((img) => createImageBitmap(img))
      );
      const layoutData = buildLayoutData(previewCanvas);
      layoutData.watermark = watermark.value.trim();
      layoutData.bg = bgColor.value;
      showProgress(40, t.encoding);
      const blob = await encodeInWorker(bitmaps, layoutData);
      showProgress(90, t.savingText);
      if (isIOS() && navigator.share && blob) {
        await shareIOS(blob);
      } else {
        downloadBlob(blob);
      }
      bitmaps.forEach((b) => b.close?.());
      haptic();
    } catch (err) {
      console.error("Off-thread failed, falling back:", err);
      fallbackDownload(previewCanvas, btn);
      return;
    } finally {
      hideProgress();
      btn.disabled = false;
      btn.textContent = t.save;
    }
  };
  preview.appendChild(btn);
}

function buildLayoutData(previewCanvas) {
  const g = +gapInput.value || 0;
  const maxW = +maxWidthInput.value || 2000;
  const stitch = stitchMode.checked;

  if (layout.value === "story") {
    return buildStoryLayoutData(g, maxW);
  }
  if (stitch) {
    return buildStitchLayoutData(g, maxW);
  }
  switch (layout.value) {
    case "horizontal": return buildHorizontalLayoutData(g, maxW);
    case "grid":       return buildGridLayoutData(g, maxW);
    default:           return buildVerticalLayoutData(g, maxW);
  }
}

function buildVerticalLayoutData(g, maxW) {
  const scaled = scaleAll(images, maxW);
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);
  let y = 0;
  const items = scaled.map(({ img, w, h }, index) => {
    const pos = { index, x: 0, y, w, h };
    y += h + g;
    return pos;
  });
  return { width, height, items };
}

function buildHorizontalLayoutData(g, maxW) {
  const scaled = scaleAll(images, maxW);
  const height = Math.max(...scaled.map((s) => s.h));
  const width = scaled.reduce((sum, s) => sum + s.w, 0) + g * (scaled.length - 1);
  let x = 0;
  const items = scaled.map(({ img, w, h }, index) => {
    const pos = {
      index,
      x,
      y: Math.round((height - h) / 2), // ✅ vertically centered — matches preview
      w,
      h
    };
    x += w + g;
    return pos;
  });
  return { width, height, items };
}

function buildGridLayoutData(g, maxW) {
  const scaled = scaleAll(images, maxW);
  const cols = Math.ceil(Math.sqrt(images.length));
  const cellW = Math.max(...scaled.map((s) => s.w));
  const cellH = Math.max(...scaled.map((s) => s.h));
  const rows = Math.ceil(scaled.length / cols);
  const width = cols * cellW + g * (cols - 1);
  const height = rows * cellH + g * (rows - 1);
  const items = scaled.map(({ img, w, h }, i) => ({
    index: i,
    x: (i % cols) * (cellW + g),
    y: Math.floor(i / cols) * (cellH + g),
    w, h
  }));
  return { width, height, items };
}

function buildStitchLayoutData(g, maxW) {
  const scaled = scaleAll(images, maxW);
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s, i) => sum + s.h - (i === 0 ? 0 : g * 2), 0);
  let y = 0;
  const items = scaled.map(({ img, w, h }, i) => {
    const pos = { index: i, x: 0, y, w, h };
    y += h - (i < scaled.length - 1 ? g * 2 : 0);
    return pos;
  });
  return { width, height, items };
}

function buildStoryLayoutData(g, maxW = 1080) {
  const scaled = images.map((img) => {
    let w = maxW;
    let h = Math.round((img.height * maxW) / img.width);
    return { img, w, h };
  });
  const totalH = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);
  let y = Math.max(0, (1920 - totalH) / 2);
  const items = scaled.map(({ img, w, h }, i) => {
    const pos = { index: i, x: 0, y, w, h };
    y += h + g;
    return pos;
  });
  return { width: maxW, height: 1920, items };
}

function encodeInWorker(bitmaps, layoutData) {
  return new Promise((resolve, reject) => {
    const worker = new Worker("./worker.js");
    worker.postMessage(
      {
        bitmaps,
        layout: layoutData,
        format: format.value,
        quality: +quality.value
      },
      bitmaps
    );
    let progress = 40;
    const interval = setInterval(() => {
      progress = Math.min(progress + 5, 85);
      showProgress(progress, t.encoding);
    }, 100);
    worker.onmessage = (e) => {
      clearInterval(interval);
      if (e.data.error) {
        reject(new Error(e.data.error));
      } else {
        resolve(e.data.blob);
      }
      worker.terminate();
    };
    worker.onerror = () => {
      clearInterval(interval);
      reject(new Error("Worker error"));
      worker.terminate();
    };
  });
}

// ─── iOS detection (iPad + iPhone + iPod) ───────────────────────
function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
         (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

// ─── Share with proper guards & fallback ────────────────────────
async function shareIOS(blob) {
  try {
    const file = new File([blob], `stitch-${Date.now()}.png`, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Stitch" });
    } else {
      downloadBlob(blob);
    }
  } catch (err) {
    // User cancelled share or share failed — gracefully fall back
    console.log("Share cancelled or failed:", err);
    if (err.name !== "AbortError" && err.name !== "NotAllowedError") {
      showToast(t.toastShareCancelled);
    }
    downloadBlob(blob);
  }
}

function downloadBlob(blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = `stitch-${Date.now()}.png`;
  a.href = url;
  // Safari requires the anchor to be in the DOM
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fallbackDownload(canvas, btn) {
  showProgress(40, t.encodingMain);
  setTimeout(() => {
    const a = document.createElement("a");
    a.download = `stitch-${Date.now()}.png`;
    a.href = canvas.toDataURL(format.value, +quality.value);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    hideProgress();
    btn.disabled = false;
    btn.textContent = t.save;
    haptic();
  }, 50);
}

// ─── UI Helpers ──────────────────────────────────────────────────
function showProgress(percent, text) {
  progressWrap.classList.remove("hidden");
  progressFill.style.width = percent + "%";
  progressText.textContent = text;
}
function hideProgress() {
  progressWrap.classList.add("hidden");
  progressFill.style.width = "0%";
}
function haptic() {
  if (navigator.vibrate) navigator.vibrate(10);
}
function nextFrame() {
  return new Promise((r) => requestAnimationFrame(r));
}
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}