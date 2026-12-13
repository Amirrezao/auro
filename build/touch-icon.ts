/* Writes public/apple-touch-icon.png (180 px, the size iOS asks for) from the same drawing as the tab icon: an italic A on black.
   Run once after changing the icon: node build/touch-icon.ts. iOS adds its own rounded corners, so the square is full bleed. */
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0A0A0A"/><text x="32" y="45" text-anchor="middle" font-family="Instrument Serif,Georgia,DejaVu Serif,serif" font-style="italic" font-size="40" fill="#F4F4F2">A</text></svg>`;
await sharp(Buffer.from(svg), { density: (72 * 180) / 64 })
  .resize(180, 180)
  .png()
  .toFile(new URL('../public/apple-touch-icon.png', import.meta.url).pathname);
console.log('wrote public/apple-touch-icon.png');
