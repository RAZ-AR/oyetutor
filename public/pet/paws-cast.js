// Звери на скелете: чем они отличаются друг от друга. Поведение общее (paws.js), вид — paws-look.js.
/** Окрасы: спина, хвост, узор; последнее — 0 мягкий переход, 1 полоски, 2 пятнышки. Имена — для чувств в paws.js, scene — под цвет фона. */
const SOFT = { cream: [0xfff0d8, 0xffdcb8, 0xf6c79c, 0], mint: [0xb9f2dc, 0x86d8e8, 0x58bfae, 1], rose: [0xffc6dc, 0xe3b6ff, 0xff8fb8, 2], sky: [0xbfe0ff, 0xa9b6ff, 0x6f9df0, 1], peach: [0xffd2a8, 0xffa9a0, 0xff8a63, 2], lilac: [0xdcc8ff, 0xffb9e6, 0xa583f0, 0], lemon: [0xfff0a0, 0xc8f0a0, 0xf2b93c, 1] };
/** Тинто: основной цвет, тёмный узор, огоньки, вид узора и второй, контрастный цвет — он горит на крыльях. */
const WILD = { cream: [0x1fa39a, 0x0d2b3e, 0x8ffcf0, 0, 0xff9e3a], mint: [0x3fae5a, 0x10332c, 0xd2ff9a, 0, 0xffd640], rose: [0xd84f8e, 0x3a1038, 0xffc8ee, 0, 0xffb057], sky: [0x3479d6, 0x101f4a, 0xa6f0ff, 0, 0xb184ff], peach: [0xe2652c, 0x3f1226, 0xffe29a, 0, 0xffc233], lilac: [0x7a52da, 0x1d1148, 0xf0bcff, 0, 0xffc04a], lemon: [0xd0a11c, 0x33290c, 0xfff6a6, 0, 0x4ccf9a] };
export const CAST = {
  /** Пушистый зверёк: спокойный и ласковый. */
  zefir: { files: ['zefir/body.glb.gz', 'zefir/hair.gz'], bytes: [1.44e6, 2.32e6], fur: true, whiskers: true, coats: SOFT, skin: [.93, .875, .84], high: 1.62, wide: 1.5, top: 1.16, feet: 4 },
  /** Дракончик-хамелеон: цвет берёт у фона, а чувства вспыхивают на нём волной. Мраморная кожа, крылья-витраж, усики, хвост-спираль, ночью огоньки. */
  tinto: { files: ['tinto/body.glb.gz'], bytes: [1.72e6], coats: WILD, wild: true, behind: [[.15, .34], [-.15, .34], [-.12, .92], [.12, .92]], lids: true, high: 1.62, wide: 1.95, top: 1.20, feet: 4, hat: [0, .0, .03],
    scene: { sky: WILD.cream, studio: [0x2b7fc0, 0x101c3c, 0x9df5ff, 0, 0xff7a45], snow: [0x8fb9e6, 0x26386e, 0xe9fbff, 0, 0xff9a80], meadow: [0x58b23e, 0x12331f, 0xdcff8c, 0, 0xffc92e], sunset: [0xdd5a2a, 0x35102c, 0xffdc96, 0, 0xffba30], night: [0x3d43d2, 0x0e0b36, 0x74f7ff, 0, 0xb45cff], party: [0x8d4be0, 0x210d44, 0xffc6f5, 0, 0xffc63c] } },
  /** Совёнок-шарик на двух лапках: мечтательный, клюв вместо рта, крылья вместо рук. Шеи нет, поэтому вещи летают вокруг. */
  lila: { files: ['lila/body.glb.gz', 'lila/hair.gz'], bytes: [1.1e6, 2.1e6], fur: true, beak: 0xffa63d, round: .64, coats: { ...SOFT, cream: [0xcfbcf2, 0xb39ae8, 0x9578da, 0], lilac: [0xb9c4ff, 0xa9a0f5, 0x6f7be0, 2] }, skin: [.95, .90, .88], high: 1.56, wide: 1.62, orbit: 1.95, top: 1.27, feet: 2, hat: [0, .14, -.10], hatSize: 1.22, lens: 2.02, nose: -.085,
    spots: [[0, .46], [-.16, .52], [.16, .52], [0, 1.16], [-.26, .40], [.26, .40], [-.34, 1.02], [.34, 1.02], [-.08, .36], [.08, .36]], units: [.42, .62, .44] },
};
