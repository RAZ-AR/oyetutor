// Звери на скелете: чем они отличаются друг от друга. Поведение общее (paws.js), вид — paws-look.js.
/** Окрасы: спина, хвост, узор; последнее — 0 мягкий переход, 1 полоски, 2 пятнышки. Имена — для чувств в paws.js, scene — под цвет фона. */
const SOFT = { cream: [0xfff0d8, 0xffdcb8, 0xf6c79c, 0], mint: [0xb9f2dc, 0x86d8e8, 0x58bfae, 1], rose: [0xffc6dc, 0xe3b6ff, 0xff8fb8, 2], sky: [0xbfe0ff, 0xa9b6ff, 0x6f9df0, 1], peach: [0xffd2a8, 0xffa9a0, 0xff8a63, 2], lilac: [0xdcc8ff, 0xffb9e6, 0xa583f0, 0], lemon: [0xfff0a0, 0xc8f0a0, 0xf2b93c, 1] };
const VIVID = { cream: [0x45c9d6, 0x3f8ff0, 0xffb45e, 1], mint: [0x58d9a4, 0x2fb7c4, 0xe6f26a, 2], rose: [0xff8fb6, 0xc77bff, 0xfff08a, 2], sky: [0x5fb6ff, 0x6a7bff, 0xa8f5ff, 1], peach: [0xffa25c, 0xff6f7d, 0xffe36b, 1], lilac: [0xa98bff, 0x6fc3ff, 0xffb3ec, 2], lemon: [0xffe04f, 0x9be25a, 0xff9a4a, 2] };
export const CAST = {
  /** Пушистый зверёк: спокойный и ласковый. */
  zefir: { files: ['zefir/body.glb.gz', 'zefir/hair.gz'], bytes: [1.44e6, 2.32e6], fur: true, whiskers: true, coats: SOFT, skin: [.93, .875, .84], high: 1.62, wide: 1.5, top: 1.16, feet: 4 },
  /** Дракончик-хамелеон: цвет берёт у фона, а чувства вспыхивают на нём волной. Чешуя, крылышки, хвост-спираль. */
  tinto: { files: ['tinto/body.glb.gz'], bytes: [1.72e6], coats: VIVID, lids: true, high: 1.50, wide: 1.5, top: 1.20, feet: 4, hat: [0, .0, .03],
    scene: { sky: VIVID.cream, studio: [0x46b3aa, 0x3a86b8, 0xf7c95c, 2], snow: [0xd6ecff, 0x8fb8ff, 0xb79cff, 2], meadow: [0x86d650, 0x2fa866, 0xffe05a, 1], sunset: [0xff9a5a, 0xc257b8, 0xffd76a, 1], night: [0x5563e6, 0x8044e6, 0x62f5e4, 2], party: [0xff74b1, 0x8a6bff, 0xffe14d, 2] } },
  /** Совёнок-шарик на двух лапках: мечтательный, клюв вместо рта, крылья вместо рук. Шеи нет, поэтому вещи летают вокруг. */
  lila: { files: ['lila/body.glb.gz', 'lila/hair.gz'], bytes: [1.1e6, 2.1e6], fur: true, beak: 0xffa63d, round: .64, coats: { ...SOFT, cream: [0xcfbcf2, 0xb39ae8, 0x9578da, 0], lilac: [0xb9c4ff, 0xa9a0f5, 0x6f7be0, 2] }, skin: [.95, .90, .88], high: 1.56, wide: 1.62, orbit: 1.95, top: 1.27, feet: 2, hat: [0, .14, -.10], hatSize: 1.22, lens: 2.02, nose: -.085,
    spots: [[0, .46], [-.16, .52], [.16, .52], [0, 1.16], [-.26, .40], [.26, .40], [-.34, 1.02], [.34, 1.02], [-.08, .36], [.08, .36]], units: [.42, .62, .44] },
};
