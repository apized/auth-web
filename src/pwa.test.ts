import fs from 'fs';
import path from 'path';

const publicDir = path.join(__dirname, '..', 'public');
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

test('installability sizes are present and every declared icon is a real png', () => {
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining([ '192x192', '512x512' ]));

  for (const icon of manifest.icons) {
    expect(icon.type).toBe('image/png');
    expect(icon.purpose).toBe('any');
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
  const html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
  expect(html).toContain('rel="manifest"');
  expect(html).toContain('manifest.json');
  expect(html).toContain('name="theme-color"');
  expect(html).toContain('rel="apple-touch-icon"');
});
