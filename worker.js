self.onmessage = (e) => {
  const { canvas, format, quality } = e.data;

  try {
    const dataUrl = canvas.toDataURL(format, quality);
    self.postMessage({ dataUrl });
  } catch (err) {
    self.postMessage({ error: err.message });
  }
};