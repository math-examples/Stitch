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
  if (images.length === 0) return alert("Please add images first");

  combineBtn.disabled = true;
  combineBtn.textContent = "Combining...";
  showProgress(10, "Preparing preview...");

  await nextFrame();
  await sleep(60);

  try {
    // Build a quick preview canvas on main thread
    // This is fast — just drawing already-decoded images
    const canvas = buildPreviewCanvas();
    showProgress(100, "Done");

    preview.innerHTML = "";
    preview.appendChild(canvas);
    addDownload(canvas);
    haptic();
  } catch (err) {
    alert("Failed to combine images");
    console.error(err);
  } finally {
    hideProgress();
    combineBtn.disabled = false;
    combineBtn.textContent = "Combine Images";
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
let tapSelectIndex = null; // for mobile tap-to-move

function renderList() {
  imageList.innerHTML = "";

  if (images.length > 1) {
    const hint = document.createElement("p");
    hint.className = "reorder-hint";
    hint.textContent = "Drag to reorder · first image is on top";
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

    // Remove button
    div.querySelector(".remove").onclick = (e) => {
      e.stopPropagation();
      images.splice(index, 1);
      renderList();
    };

    // ── Desktop drag events ──
    div.addEventListener("dragstart", dragStart);
    div.addEventListener("dragover", dragOver);
    div.addEventListener("dragleave", dragLeave);
    div.addEventListener("drop", drop);
    div.addEventListener("dragend", dragEnd);

    // ── Mobile tap-to-move ──
    div.addEventListener("click", (e) => {
      // Ignore if clicking remove button
      if (e.target.classList.contains("remove")) return;

      if (tapSelectIndex === null) {
        // First tap — select this image
        tapSelectIndex = index;
        div.classList.add("tap-select");
      } else if (tapSelectIndex === index) {
        // Tap same image — cancel
        tapSelectIndex = null;
        div.classList.remove("tap-select");
      } else {
        // Second tap — move selected to this position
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

// ─── Build preview (fast, main thread) ───────────────────────────
function buildPreviewCanvas() {
  const g = +gapInput.value || 0;
  const bg = bgColor.value;
  const maxW = +maxWidthInput.value || 2000;
  const wm = watermark.value.trim();
  const stitch = stitchMode.checked;

  if (layout.value === "story") {
    return buildStoryPreview(g, bg, wm);
  }
  if (stitch) {
    return buildStitchPreview(g, bg, maxW, wm);
  }

  switch (layout.value) {
    case "horizontal": return buildHorizontalPreview(g, bg, wm);
    case "grid":       return buildGridPreview(g, bg, maxW, wm);
    default:           return buildVerticalPreview(g, bg, maxW, wm);
  }
}

function buildVerticalPreview(g, bg, maxW, wm) {
  const scaled = images.map((img) => scaleImage(img, maxW));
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

function buildHorizontalPreview(g, bg, wm) {
  const width = images.reduce((sum, img) => sum + img.width, 0) + g * (images.length - 1);
  const height = Math.max(...images.map((img) => img.height));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  let x = 0;
  for (const img of images) {
    ctx.drawImage(img, x, 0);
    x += img.width + g;
  }

  drawWatermark(ctx, width, height, wm);
  return canvas;
}

function buildGridPreview(g, bg, maxW, wm) {
  const cols = Math.ceil(Math.sqrt(images.length));
  const scaled = images.map((img) => scaleImage(img, maxW));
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
  const scaled = images.map((img) => scaleImage(img, maxW));
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h - g * 2, 0) + g * 2;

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

function buildStoryPreview(g, bg, wm) {
  const STORY_W = 1080;
  const STORY_H = 1920;

  const scaled = images.map((img) => {
    let w = STORY_W;
    let h = Math.round((img.height * STORY_W) / img.width);
    return { img, w, h };
  });

  const totalH = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);

  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  let y = Math.max(0, (STORY_H - totalH) / 2);
  for (const { img, w, h } of scaled) {
    ctx.drawImage(img, 0, y, w, h);
    y += h + g;
  }

  drawWatermark(ctx, STORY_W, STORY_H, wm);
  return canvas;
}

function scaleImage(img, maxW) {
  let w = img.width, h = img.height;
  if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
  return { img, w, h };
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
  btn.textContent = "Save to Photos";

  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = "Saving...";
    showProgress(0, "Preparing...");

    try {
      // Step 1: Create ImageBitmaps off main thread (non-blocking)
      showProgress(20, "Processing images...");
      const bitmaps = await Promise.all(
        images.map((img) => createImageBitmap(img))
      );

      // Step 2: Build layout description (pure data, no DOM)
      const layoutData = buildLayoutData(previewCanvas);
      layoutData.watermark = watermark.value.trim();
      layoutData.bg = bgColor.value;

      showProgress(40, "Encoding off-thread...");

      // Step 3: Encode in worker (truly async, no UI freeze)
      const blob = await encodeInWorker(bitmaps, layoutData);

      showProgress(90, "Saving...");

      // Step 4: Save
      if (isIOS() && navigator.share && blob) {
        await shareIOS(blob);
      } else {
        downloadBlob(blob, previewCanvas);
      }

      // Cleanup
      bitmaps.forEach((b) => b.close?.());
      haptic();
    } catch (err) {
      console.error("Off-thread failed, falling back:", err);
      fallbackDownload(previewCanvas, btn);
      return;
    } finally {
      hideProgress();
      btn.disabled = false;
      btn.textContent = "Save to Photos";
    }
  };

  preview.appendChild(btn);
}

function buildLayoutData(previewCanvas) {
  const g = +gapInput.value || 0;
  const maxW = +maxWidthInput.value || 2000;
  const stitch = stitchMode.checked;

  if (layout.value === "story") {
    return buildStoryLayoutData(g, previewCanvas);
  }
  if (stitch) {
    return buildStitchLayoutData(g, maxW, previewCanvas);
  }

  switch (layout.value) {
    case "horizontal": return buildHorizontalLayoutData(g, previewCanvas);
    case "grid":       return buildGridLayoutData(g, maxW, previewCanvas);
    default:           return buildVerticalLayoutData(g, maxW, previewCanvas);
  }
}

function buildVerticalLayoutData(g, maxW, previewCanvas) {
  const scaled = images.map((img, index) => {
    let w = img.width, h = img.height;
    if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
    return { index, img, w, h };
  });

  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);

  let y = 0;
  const items = scaled.map(({ index, w, h }) => {
    const pos = { index, x: 0, y, w, h };
    y += h + g;
    return pos;
  });

  return { width, height, items };
}

function buildHorizontalLayoutData(g, previewCanvas) {
  const width = images.reduce((sum, img) => sum + img.width, 0) + g * (images.length - 1);
  const height = Math.max(...images.map((img) => img.height));

  let x = 0;
  const items = images.map((img, index) => {
    const pos = { index, x, y: 0, w: img.width, h: img.height };
    x += img.width + g;
    return pos;
  });

  return { width, height, items };
}

function buildGridLayoutData(g, maxW, previewCanvas) {
  const cols = Math.ceil(Math.sqrt(images.length));
  const scaled = images.map((img) => {
    let w = img.width, h = img.height;
    if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
    return { img, w, h };
  });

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

function buildStitchLayoutData(g, maxW, previewCanvas) {
  const scaled = images.map((img) => {
    let w = img.width, h = img.height;
    if (w > maxW) { h = Math.round((h * maxW) / w); w = maxW; }
    return { img, w, h };
  });

  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h - g * 2, 0) + g * 2;

  let y = 0;
  const items = scaled.map(({ img, w, h }, i) => {
    const pos = { index: i, x: 0, y, w, h };
    y += h - (i < scaled.length - 1 ? g * 2 : 0);
    return pos;
  });

  return { width, height, items };
}

function buildStoryLayoutData(g, previewCanvas) {
  const STORY_W = 1080;
  const STORY_H = 1920;

  const scaled = images.map((img) => {
    let w = STORY_W;
    let h = Math.round((img.height * STORY_W) / img.width);
    return { img, w, h };
  });

  const totalH = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);
  let y = Math.max(0, (STORY_H - totalH) / 2);

  const items = scaled.map(({ img, w, h }, i) => {
    const pos = { index: i, x: 0, y, w, h };
    y += h + g;
    return pos;
  });

  return { width: STORY_W, height: STORY_H, items };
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
      // Transfer bitmaps to worker (zero-copy)
      bitmaps
    );

    let progress = 40;
    const interval = setInterval(() => {
      progress = Math.min(progress + 5, 85);
      showProgress(progress, "Encoding off-thread...");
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

async function shareIOS(blob) {
  const file = new File([blob], `stitch-${Date.now()}.png`, { type: blob.type });
  await navigator.share({ files: [file], title: "Stitch" });
}

function downloadBlob(blob, previewCanvas) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.download = `stitch-${Date.now()}.png`;
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fallbackDownload(canvas, btn) {
  showProgress(40, "Encoding on main thread...");
  setTimeout(() => {
    const a = document.createElement("a");
    a.download = `stitch-${Date.now()}.png`;
    a.href = canvas.toDataURL(format.value, +quality.value);
    a.click();
    hideProgress();
    btn.disabled = false;
    btn.textContent = "Save to Photos";
    haptic();
  }, 50);
}

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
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