// Цвета тела и сцены. У каждой сцены свой свет: он ложится и на тело, и на вещи.
export const COATS = [
  { id: 'snow', name: 'Снежный', c: ['#ffffff', '#f3f8fb'] },
  { id: 'sky', name: 'Небо', c: ['#a9d6f8', '#4c93d6'] },
  { id: 'lilac', name: 'Сирень', c: ['#d3bcf3', '#8a78d6'] },
  { id: 'lemon', name: 'Лимон', c: ['#fbe68a', '#efb040'] },
  { id: 'mint', name: 'Мята', c: ['#aeead0', '#43b08e'] },
  { id: 'peach', name: 'Персик', c: ['#ffcfae', '#f0826a'] },
  { id: 'berry', name: 'Ягода', c: ['#ff9fc0', '#d8447f'] },
  { id: 'cocoa', name: 'Какао', c: ['#c99c78', '#7d5238'] },
  { id: 'night', name: 'Ночь', c: ['#6f7bb5', '#2f3768'] },
  { id: 'dawn', name: 'Рассвет', c: ['#ffc2dd', '#6fb7ec'] },
  { id: 'rose', name: 'Роза', c: ['#ffb0b4', '#da5f70'] },
];
// wall: верх, низ · floor · key и skyB — прямой и рассеянный свет (линейные цвета) · fx — рисунок фона
const day = { key: [5.6, 5.12, 4.59], skyB: [.267, .377, .46] };
export const SCENES = [
  { id: 'sky', name: 'Небо', fx: 0, swatch: 'linear-gradient(#25caf7,#a8e9fb)', wall: [[.0, .92, 2.3], [.05, 1.15, 2.2]], floor: [.10, .62, .95], ...day, skyB: [.28, .42, .52] },
  { id: 'studio', name: 'Студия', fx: 0, swatch: 'linear-gradient(#2d5668,#7fa3ae)', wall: [[.030, .080, .110], [.075, .165, .215]], floor: [.115, .225, .275], ...day },
  { id: 'snow', name: 'Снегопад', fx: 1, swatch: 'linear-gradient(#8fb9dc,#f2f8fc 70%)', wall: [[.16, .33, .56], [.62, .76, .88]], floor: [.60, .72, .82], ...day, skyB: [.32, .42, .54] },
  { id: 'meadow', name: 'Поляна', fx: 4, swatch: 'linear-gradient(#6fc0f2 45%,#79c152 46%)', wall: [[.10, .36, .74], [.52, .78, .92]], floor: [.11, .30, .055], ...day, key: [6.0, 5.4, 4.3], skyB: [.27, .40, .52] },
  { id: 'sunset', name: 'Закат', fx: 3, swatch: 'linear-gradient(#6b4a9c,#ff9a6b 60%,#ffd08a)', wall: [[.13, .07, .27], [.98, .38, .16]], floor: [.36, .15, .16], key: [6.4, 4.3, 2.7], skyB: [.36, .27, .42] },
  { id: 'night', name: 'Ночь', fx: 2, swatch: 'linear-gradient(#0d1440,#2c5a78)', wall: [[.006, .011, .050], [.020, .070, .125]], floor: [.030, .062, .12], key: [2.9, 3.5, 4.6], skyB: [.12, .17, .30] },
  { id: 'party', name: 'Праздник', fx: 5, swatch: 'linear-gradient(#ff8fb8,#ffd3a6)', wall: [[.80, .20, .36], [.98, .52, .42]], floor: [.72, .26, .30], ...day, skyB: [.42, .33, .40] },
];
