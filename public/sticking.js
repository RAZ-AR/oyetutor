// Кнопки под питомцем, пока ребёнок клеит наклейки: меньше, больше, повернуть, снять, показать другой бок.
import { CATALOG } from './pets.js';

const ICONS = { smaller: '<path d="M6 12h12"/>', bigger: '<path d="M6 12h12M12 6v12"/>', spin: '<path d="M19 12a7 7 0 1 1-2.500-5.400M19.500 3.500v4h-4"/>', remove: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', around: '<path d="M4 12c0-2.500 3.600-4.500 8-4.500s8 2 8 4.500-3.600 4.500-8 4.500M12 13.500l-3.500 3 3.500 3"/>' };
const ACTS = { smaller: ['size', 1 / 1.18], bigger: ['size', 1.18], spin: ['spin', -Math.PI / 8], remove: ['remove'], around: ['around'] };

/** words — T.stick, act(что, число) — команда движку. Возвращает { node, show(сколько наклеек, выбрана ли одна) }. */
export function stickBar(words, act) {
  const node = Object.assign(document.createElement('div'), { className: 'stick' }), hint = document.createElement('p'), row = document.createElement('div');
  row.setAttribute('role', 'group');
  row.ariaLabel = words.tools;
  hint.setAttribute('role', 'status');
  for (const [id, [what, k]] of Object.entries(ACTS)) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'round', ariaLabel: words[id], title: words[id], innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>` });
    b.dataset.act = id;
    b.onclick = () => act(what, k);
    row.append(b);
  }
  node.append(hint, row);
  return { node, show(count, chosen) {
    const text = count >= CATALOG.maxStickers ? words.full : count ? words.move : words.pick;
    if (hint.textContent !== text) hint.textContent = text;
    for (const b of row.children) b.disabled = !chosen && b.dataset.act !== 'around';
  } };
}
