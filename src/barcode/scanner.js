// Barcode scanner listener – for HID keyboard‑emulating scanners.
// Listens globally for rapid keydown sequences ending with Enter.

export function attachBarcodeListener(inputCallback) {
  let buffer = '';
  let timeout;

  const reset = () => {
    buffer = '';
    clearTimeout(timeout);
  };

  const handler = (e) => {
    // Ignore events fired while the user is typing in an input/textarea/select
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    // Most scanners end with an Enter key
    if (e.key === 'Enter') {
      if (buffer.length > 0) {
        inputCallback(buffer);
        reset();
      }
      return;
    }

    // Only accumulate printable single characters — ignore Shift, Control, etc.
    if (e.key.length === 1) {
      buffer += e.key;
      clearTimeout(timeout);
      // Real HID scanners complete a full barcode in <100 ms; reset quickly.
      timeout = setTimeout(reset, 100);
    }
  };

  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}
