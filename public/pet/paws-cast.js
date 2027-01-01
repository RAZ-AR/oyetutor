// Звери на скелете: чем они отличаются друг от друга. Поведение общее (paws.js), вид — paws-look.js.
/** Окрасы: спина, хвост, узор; последнее — 0 мягкий переход, 1 полоски, 2 пятнышки. Имена — для чувств в paws.js, scene — под цвет фона. */
const SOFT = { cream: [0xfff0d8, 0xffdcb8, 0xf6c79c, 0], mint: [0xb9f2dc, 0x86d8e8, 0x58bfae, 1], rose: [0xffc6dc, 0xe3b6ff, 0xff8fb8, 2], sky: [0xbfe0ff, 0xa9b6ff, 0x6f9df0, 1], peach: [0xffd2a8, 0xffa9a0, 0xff8a63, 2], lilac: [0xdcc8ff, 0xffb9e6, 0xa583f0, 0], lemon: [0xfff0a0, 0xc8f0a0, 0xf2b93c, 1] };
/** Тинто: глубокий цвет и светящийся узор. */
const GLOW = { cream: [0x2b9bc4, 0x1f4fae, 0x7df9ef, 0], mint: [0x1fa37c, 0x14618c, 0xc8ff8a, 0], rose: [0xd6558f, 0x7b3cc4, 0xffc2ee, 0], sky: [0x3a78d8, 0x3a3fb4, 0x9ff2ff, 0], peach: [0xe0763c, 0xb0356a, 0xffe08a, 0], lilac: [0x6f55d6, 0x3a6fd0, 0xf3b6ff, 0], lemon: [0xcfa51f, 0x3f8f4a, 0xfff59a, 0] };
export const CAST = {
  /** Пушистый зверёк: спокойный и ласковый. */
  zefir: { files: ['zefir/body.glb.gz', 'zefir/hair.gz'], bytes: [1.44e6, 2.32e6], fur: true, whiskers: true, coats: SOFT, skin: [.93, .875, .84], high: 1.62, wide: 1.5, top: 1.16, feet: 4 },
  /** Дракончик-хамелеон: цвет берёт у фона, а чувства вспыхивают на нём волной. Гладкая кожа с огоньками, большие крылья, усики, хвост-спираль. */
  tinto: { files: ['tinto/body.glb.gz'], bytes: [1.72e6], coats: GLOW, lids: true, high: 1.62, wide: 1.72, top: 1.20, feet: 4, hat: [0, .0, .03],
    scene: { sky: GLOW.cream, studio: [0x1f8a86, 0x1c4f86, 0x8dffd8, 0], snow: [0x7fb6e6, 0x5a6fd0, 0xe2fbff, 0], meadow: [0x2f9a5c, 0x136b6a, 0xd6ff7a, 0], sunset: [0xd0603f, 0x6d2f95, 0xffc76a, 0], night: [0x2a3fa8, 0x4a1f9c, 0x66fff0, 0], party: [0xc93f8f, 0x5b35b8, 0xffe36e, 0] } },
  /** Совёнок-шарик на двух лапках: мечтательный, клюв вместо рта, крылья вместо рук. Шеи нет, поэтому вещи летают вокруг. */
  lila: { files: ['lila/body.glb.gz', 'lila/hair.gz'], bytes: [1.1e6, 2.1e6], fur: true, beak: 0xffa63d, round: .64, coats: { ...SOFT, cream: [0xcfbcf2, 0xb39ae8, 0x9578da, 0], lilac: [0xb9c4ff, 0xa9a0f5, 0x6f7be0, 2] }, skin: [.95, .90, .88], high: 1.56, wide: 1.62, orbit: 1.95, top: 1.27, feet: 2, hat: [0, .14, -.10], hatSize: 1.22, lens: 2.02, nose: -.085,
    spots: [[0, .46], [-.16, .52], [.16, .52], [0, 1.16], [-.26, .40], [.26, .40], [-.34, 1.02], [.34, 1.02], [-.08, .36], [.08, .36]], units: [.42, .62, .44] },
};
