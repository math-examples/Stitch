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

  // Poll for updates every 60 seconds
  setInterval(() => {
    swRegistration.update();
  }, 60000);
}

function showUpdateBanner() {
  const banner = document.getElementById("updateBanner");
  banner.classList.remove("hidden");
}

document.getElementById("updateBtn").addEventListener("click", () => {
  if (swRegistration && swRegistration.waiting) {
    swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
  }
  window.location.reload();
});

// Listen for the new SW taking control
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

// ─── Combine ──────────────────────────────────────────────────────
combineBtn.addEventListener("click", async () => {
  if (images.length === 0) return alert("Please add images first");

  combineBtn.disabled = true;
  combineBtn.textContent = "Combining...";
  showProgress(10, "Preparing images...");

  await nextFrame();
  await sleep(60);

  try {
    const canvas = combineImages();
    showProgress(60, "Almost done...");
    await sleep(60);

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

// ─── Drag & Drop Reorder ──────────────────────────────────────────
function renderList() {
  imageList.innerHTML = "";
  images.forEach((img, index) => {
    const div = document.createElement("div");
    div.className = "image-item";
    div.draggable = true;
    div.dataset.index = index;

    div.innerHTML = `
      <img src="${img.src}" />
      <div class="remove">×</div>
    `;

    div.querySelector(".remove").onclick = () => {
      images.splice(index, 1);
      renderList();
    };

    div.addEventListener("dragstart", dragStart);
    div.addEventListener("dragover", dragOver);
    div.addEventListener("drop", drop);

    imageList.appendChild(div);
  });
}

let dragSrc = null;

function dragStart() {
  dragSrc = +this.dataset.index;
}

function dragOver(e) {
  e.preventDefault();
  this.classList.add("drag-over");
}

function drop(e) {
  e.preventDefault();
  this.classList.remove("drag-over");
  const target = +this.dataset.index;
  if (dragSrc === null || dragSrc === target) return;

  const moved = images.splice(dragSrc, 1)[0];
  images.splice(target, 0, moved);
  renderList();
  haptic();
}

// ─── Combine Logic ────────────────────────────────────────────────
function combineImages() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  const g = +gapInput.value || 0;
  const bg = bgColor.value;
  const maxW = +maxWidthInput.value || 2000;
  const wm = watermark.value.trim();
  const stitch = stitchMode.checked;

  if (layout.value === "story") {
    return combineStory(canvas, ctx, g, bg, wm);
  }

  if (stitch) {
    return stitchScreenshots(canvas, ctx, g, bg, maxW, wm);
  }

  switch (layout.value) {
    case "horizontal":
      return combineHorizontal(canvas, ctx, g, bg, wm);
    case "grid":
      return combineGrid(canvas, ctx, g, bg, maxW, wm);
    default:
      return combineVertical(canvas, ctx, g, bg, maxW, wm);
  }
}

function combineVertical(canvas, ctx, g, bg, maxW, wm) {
  const scaled = images.map((img) => scaleImage(img, maxW));
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);

  canvas.width = width;
  canvas.height = height;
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

function combineHorizontal(canvas, ctx, g, bg, wm) {
  const width = images.reduce((sum, img) => sum + img.width, 0) + g * (images.length - 1);
  const height = Math.max(...images.map((img) => img.height));

  canvas.width = width;
  canvas.height = height;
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

function combineGrid(canvas, ctx, g, bg, maxW, wm) {
  const cols = Math.ceil(Math.sqrt(images.length));
  const scaled = images.map((img) => scaleImage(img, maxW));
  const cellW = Math.max(...scaled.map((s) => s.w));
  const cellH = Math.max(...scaled.map((s) => s.h));

  const rows = Math.ceil(scaled.length / cols);
  canvas.width = cols * cellW + g * (cols - 1);
  canvas.height = rows * cellH + g * (rows - 1);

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

function stitchScreenshots(canvas, ctx, g, bg, maxW, wm) {
  const scaled = images.map((img) => scaleImage(img, maxW));
  const width = Math.max(...scaled.map((s) => s.w));
  const height = scaled.reduce((sum, s) => sum + s.h - g * 2, 0) + g * 2;

  canvas.width = width;
  canvas.height = height;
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

// ─── 📱 Story / TikTok Mode (9:16) ───────────────────────────────
function combineStory(canvas, ctx, g, bg, wm) {
  const STORY_W = 1080;
  const STORY_H = 1920;

  // Scale all images to fit story width
  const scaled = images.map((img) => {
    let w = STORY_W;
    let h = Math.round((img.height * STORY_W) / img.width);
    return { img, w, h };
  });

  // Calculate total content height
  const totalH = scaled.reduce((sum, s) => sum + s.h, 0) + g * (scaled.length - 1);

  canvas.width = STORY_W;
  canvas.height = STORY_H;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // Center vertically if content is shorter than story height
  let y = Math.max(0, (STORY_H - totalH) / 2);

  for (const { img, w, h } of scaled) {
    ctx.drawImage(img, 0, y, w, h);
    y += h + g;
  }

  drawWatermark(ctx, STORY_W, STORY_H, wm);
  return canvas;
}

function scaleImage(img, maxW) {
  let w = img.width;
  let h = img.height;
  if (w > maxW) {
    h = Math.round((h * maxW) / w);
    w = maxW;
  }
  return { img, w, h };
}

function drawWatermark(ctx, width, height, text) {
  if (!text) return;
  ctx.font = "600 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.textAlign = "right";
  ctx.fillText(text, width - 20, height - 20);
}

// ─── Download (Offscreen Worker + iOS Share) ─────────────────────
function addDownload(canvas) {
  const btn = document.createElement("button");
  btn.className = "download-btn";
  btn.textContent = "Save to Photos";

  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = "Saving...";
    showProgress(0, "Encoding image...");

    try {
      const dataUrl = await encodeOffscreen(canvas);
      showProgress(80, "Finishing...");

      if (isIOS() && navigator.share) {
        await shareIOS(dataUrl);
      } else {
        downloadFile(dataUrl);
      }

      haptic();
    } catch (err) {
      fallbackDownload(canvas, btn);
      return;
    } finally {
      hideProgress();
      btn.disabled = false;
      btn.textContent = "Save to Photos";
    }
  };

  preview.appendChild(btn);
}

function encodeOffscreen(canvas) {
  return new Promise((resolve, reject) => {
    try {
      const offscreen = canvas.transferControlToOffscreen();
      const worker = new Worker("./worker.js");

      worker.postMessage(
        { canvas: offscreen, format: format.value, quality: +quality.value },
        [offscreen]
      );

      let progress = 10;
      const interval = setInterval(() => {
        progress = Math.min(progress + 8, 75);
        showProgress(progress, "Encoding image...");
      }, 120);

      worker.onmessage = (e) => {
        clearInterval(interval);
        if (e.data.error) {
          reject(new Error(e.data.error));
        } else {
          resolve(e.data.dataUrl);
        }
        worker.terminate();
      };

      worker.onerror = () => {
        clearInterval(interval);
        reject(new Error("Worker error"));
        worker.terminate();
      };
    } catch (err) {
      reject(err);
    }
  });
}

async function shareIOS(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], `stitch-${Date.now()}.png`, { type: blob.type });
  await navigator.share({
    files: [file],
    title: "Stitch",
  });
}

function downloadFile(dataUrl) {
  const a = document.createElement("a");
  a.download = `stitch-${Date.now()}.png`;
  a.href = dataUrl;
  a.click();
}

function fallbackDownload(canvas, btn) {
  showProgress(40, "Encoding on main thread...");
  setTimeout(() => {
    downloadFile(canvas.toDataURL(format.value, +quality.value));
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