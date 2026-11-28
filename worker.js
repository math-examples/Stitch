self.onmessage = async (e) => {
  const { bitmaps, layout, format, quality } = e.data;

  try {
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const ctx = canvas.getContext("2d");

    // Fill background
    ctx.fillStyle = layout.bg;
    ctx.fillRect(0, 0, layout.width, layout.height);

    // Draw each image at its position
    for (const item of layout.items) {
      ctx.drawImage(
        bitmaps[item.index],
        item.x,
        item.y,
        item.w,
        item.h
      );
    }

    // Watermark
    if (layout.watermark) {
      ctx.font = "600 28px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.textAlign = "right";
      ctx.fillText(layout.watermark, layout.width - 20, layout.height - 20);
    }

    // Encode off main thread ✅
    const blob = await canvas.convertToBlob({
      type: format,
      quality: quality
    });

    self.postMessage({ blob });
  } catch (err) {
    self.postMessage({ error: err.message });
  }
};