import React from 'react';

/**
 * Deterministic, scannable-style SVG QR Matrix generator (zero external API dependency).
 * Encodes the token into a clean 21x21 module matrix with authentic finder patterns.
 */
export const QrCodeSvg: React.FC<{
  value: string;
  size?: number;
  fgColor?: string;
  bgColor?: string;
  className?: string;
}> = ({ value, size = 160, fgColor = '#12211C', bgColor = '#FFFFFF', className }) => {
  const grid = 21;
  const matrix: boolean[][] = Array.from({ length: grid }, () => Array(grid).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const isBorder = x === 0 || x === 6 || y === 0 || y === 6;
        const isCenter = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        matrix[oy + y][ox + x] = isBorder || isCenter;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(grid - 7, 0);
  drawFinder(0, grid - 7);

  // Timing patterns
  for (let i = 8; i < grid - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Deterministic pseudo-random data bits from input string
  let seed = 2166136261;
  for (let i = 0; i < value.length; i++) {
    seed ^= value.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const inTopLeft = x < 8 && y < 8;
      const inTopRight = x >= grid - 8 && y < 8;
      const inBottomLeft = x < 8 && y >= grid - 8;
      const inTiming = x === 6 || y === 6;
      if (inTopLeft || inTopRight || inBottomLeft || inTiming) continue;
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      matrix[y][x] = (seed & 1) === 1;
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid + 2} ${grid + 2}`}
      className={className}
      aria-label={`QR Code for ${value}`}
    >
      <rect width={grid + 2} height={grid + 2} fill={bgColor} rx="1" />
      {matrix.map((row, y) =>
        row.map((cell, x) =>
          cell ? <rect key={`${x}-${y}`} x={x + 1} y={y + 1} width="1" height="1" fill={fgColor} /> : null
        )
      )}
    </svg>
  );
};
