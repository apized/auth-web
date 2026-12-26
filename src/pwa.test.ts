import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const publicDir = path.join(__dirname, '..', 'public');
const rootDir = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'manifest.json'), 'utf8')) as {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: { src: string; sizes: string; type: string; purpose: string }[];
};

const pngSignature = Buffer.from([ 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a ]);

test('the web app manifest carries the fields a browser needs to offer installation', () => {
  expect(manifest.name).toBe('Auth Management');
  expect(manifest.short_name.length).toBeLessThanOrEqual(12);
  expect(manifest.start_url).toBeTruthy();
  expect(manifest.scope).toBeTruthy();
  expect(manifest.display).toBe('standalone');
  expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);
});

test('installability sizes and an adaptively masked icon are declared', () => {
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining([ '192x192', '512x512' ]));
  // Android masks icons to its own shape; without a maskable variant it shrinks and pads the artwork.
  expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  expect(manifest.icons.some((icon) => icon.purpose === 'any')).toBe(true);
});

test('every declared icon is a real png of the size it claims', () => {
  for (const icon of manifest.icons) {
    expect(icon.type).toBe('image/png');
    expect([ 'any', 'maskable' ]).toContain(icon.purpose);
    const file = path.join(publicDir, icon.src);
    const content = fs.readFileSync(file);
    expect(content.subarray(0, pngSignature.length).equals(pngSignature)).toBe(true);
    const [ width, height ] = icon.sizes.split('x').map(Number);
    // PNG IHDR: width and height are big-endian uint32 at byte offsets 16 and 20.
    expect(content.readUInt32BE(16)).toBe(width);
    expect(content.readUInt32BE(20)).toBe(height);
  }
});

test('index.html links the manifest and declares the theme colour', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  expect(html).toContain('rel="manifest"');
  expect(html).toContain('manifest.json');
  expect(html).toContain('name="theme-color"');
  expect(html).toContain('rel="apple-touch-icon"');
});

// Minimal 8-bit non-interlaced PNG reader (colour type 2 or 6). Enough to prove the
// artwork really fills its canvas: an icon whose logo sits in one corner renders
// correctly as a file but looks broken once a launcher scales it.
const readArtworkBounds = (buffer: Buffer) => {
  let offset = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat: Buffer[] = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect(data[8]).toBe(8); // bit depth
      expect(data[12]).toBe(0); // interlace
      channels = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0;
      expect(channels).toBeGreaterThan(0);
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += length + 12;
  }

  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);

  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += Math.floor((left + up) / 2);
      else if (filter === 4) value += paeth(left, up, upLeft);
      pixels[y * stride + x] = value & 0xff;
    }
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * stride + x * channels;
      const ink = pixels[index] < 240 || pixels[index + 1] < 240 || pixels[index + 2] < 240;
      const opaque = channels === 3 || pixels[index + 3] > 8;
      if (ink && opaque) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  return { width, height, minX, minY, maxX, maxY };
};

test('icon artwork fills its canvas instead of sitting in a corner', () => {
  for (const icon of manifest.icons) {
    const bounds = readArtworkBounds(fs.readFileSync(path.join(publicDir, icon.src)));
    const artworkWidth = bounds.maxX - bounds.minX;
    const artworkHeight = bounds.maxY - bounds.minY;
    const centreX = (bounds.minX + bounds.maxX) / 2;
    const centreY = (bounds.minY + bounds.maxY) / 2;

    expect(artworkWidth / bounds.width).toBeGreaterThan(0.4);
    expect(artworkHeight / bounds.height).toBeGreaterThan(0.35);
    expect(Math.abs(centreX - bounds.width / 2) / bounds.width).toBeLessThan(0.1);
    expect(Math.abs(centreY - bounds.height / 2) / bounds.height).toBeLessThan(0.1);
  }
});
