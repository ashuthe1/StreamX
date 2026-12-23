import React, { useEffect, useRef } from 'react';
import { Box } from '@chakra-ui/react';

const COLUMNS = 46;
const ROWS = 26;

// A slowly rippling lattice seen in perspective, after the lattices behind
// Kyber. Purely decorative.
export default function Lattice(props) {
  const canvas = useRef(null);

  useEffect(() => {
    const el = canvas.current;
    const context = el.getContext && el.getContext('2d');
    if (!context) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame;
    let width;
    let height;

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = width * scale;
      el.height = height * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const draw = now => {
      const t = now / 2600;
      const color = getComputedStyle(el).color;
      context.clearRect(0, 0, width, height);
      context.fillStyle = color;
      context.strokeStyle = color;
      context.lineWidth = 1;
      let previous = null;
      for (let row = 0; row < ROWS; row += 1) {
        const depth = 1 + (ROWS - row) * 0.16;
        const fade = Math.min(1, row / 8);
        const points = Array.from({ length: COLUMNS }, (_, column) => {
          const wave = Math.sin(column * 0.38 + t) * Math.cos(row * 0.42 - t * 0.8);
          const x = width / 2 + ((column - (COLUMNS - 1) / 2) * width * 0.12) / depth;
          const y = height * 0.18 + (height * 1.05) / depth - (wave * 46) / depth;
          return { x, y, wave };
        });

        context.globalAlpha = fade * 0.16;
        context.beginPath();
        points.forEach(({ x, y }, column) => (column ? context.lineTo(x, y) : context.moveTo(x, y)));
        if (previous) {
          points.forEach(({ x, y }, column) => {
            context.moveTo(previous[column].x, previous[column].y);
            context.lineTo(x, y);
          });
        }
        context.stroke();

        for (const { x, y, wave } of points) {
          context.globalAlpha = fade * (0.35 + 0.65 * Math.max(0, wave));
          context.beginPath();
          context.arc(x, y, 0.7 + 1.9 / depth, 0, Math.PI * 2);
          context.fill();
        }
        previous = points;
      }
      context.globalAlpha = 1;
      if (!still) frame = requestAnimationFrame(draw);
    };

    resize();
    frame = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => {
      resize();
      if (still) draw(0);
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <Box as="canvas" ref={canvas} aria-hidden color="lattice" pointerEvents="none" {...props} />;
}
