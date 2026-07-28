// Barcode scanner listener – for HID keyboard‑emulating scanners.
// In the UI, attach an onKeyDown handler to capture rapid barcode input.

export function attachBarcodeListener(inputCallback) {
  let buffer = '';
  let timeout;

  const reset = () => {
    buffer = '';
    clearTimeout(timeout);
  };

  const handler = (e) => {
    // Most scanners end with an Enter key (keyCode 13)
    if (e.keyCode === 13) {
      if (buffer) {
        inputCallback(buffer);
        reset();
      }
    } else {
      buffer += e.key;
      clearTimeout(timeout);
      timeout = setTimeout(reset, 500); // reset if pause >500 ms
    }
  };

  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
