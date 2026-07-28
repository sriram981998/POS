import React, { useEffect, useRef } from 'react';
import bwipjs from 'bwip-js';

export default function BarcodeGenerator({ text, scale = 2, height = 10, includetext = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (canvasRef.current && text) {
      try {
        bwipjs.toCanvas(canvasRef.current, {
          bcid: 'code128',
          text: text,
          scale: scale,
          height: height,
          includetext: includetext,
          textxalign: 'center',
        });
      } catch (e) {
        console.error('Barcode generation failed:', e);
      }
    }
  }, [text, scale, height, includetext]);

  return <canvas ref={canvasRef} />;
}
