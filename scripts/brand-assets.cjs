const fs = require('node:fs');
const sharp = require('sharp');

const logo = fs.readFileSync('assets/logo.svg', 'utf8');
const foreground = logo.replace(/<rect[^>]+\/>/, '');
const background = logo
  .replace(/<g fill=[\s\S]*<\/g>/, '')
  .replace('rx="24"', '');
const render = (svg, size) =>
  sharp(Buffer.from(svg)).resize(size).png().toBuffer();

async function generate() {
  for (const file of ['src/app/icon.svg', 'public/logo.svg'])
    fs.writeFileSync(file, logo);
  fs.writeFileSync('public/apple-touch-icon.png', await render(logo, 180));
  const png = await render(logo, 64);
  const ico = Buffer.from(
    '00000100010040400000010020000000000016000000',
    'hex'
  );
  ico.writeUInt32LE(png.length, 14);
  fs.writeFileSync('src/app/favicon.ico', Buffer.concat([ico, png]));

  const res = 'android/app/src/main/res';
  for (const folder of fs.readdirSync(res)) {
    const dir = res + '/' + folder;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.png')) continue;
      const path = dir + '/' + file;
      const { width, height } = await sharp(path).metadata();
      if (file === 'splash.png') {
        const input = await render(
          foreground,
          Math.round(Math.min(width, height) * 0.24)
        );
        const canvas = { width, height, channels: 4, background: '#091827' };
        fs.writeFileSync(
          path,
          await sharp({ create: canvas })
            .composite([{ input }])
            .png()
            .toBuffer()
        );
      } else if (file.startsWith('ic_launcher')) {
        const variants = {
          'ic_launcher_foreground.png': foreground,
          'ic_launcher_background.png': background,
          'ic_launcher_round.png': logo.replace('rx="24"', 'rx="50"'),
        };
        fs.writeFileSync(path, await render(variants[file] || logo, width));
      }
    }
  }
}
generate().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
