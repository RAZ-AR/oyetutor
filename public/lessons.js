// Уроки: текст один для телефона и сервера. Записи истории и вопросов — lesson/<урок>/<код>/, их собирает scripts/lesson-voice.mjs.
// Первым идёт урок о настоящем знании: по нему видно, что изменилось. before — вопрос, с которого начинается знакомство, guess — как питомец его задаёт: сам смешно ошибается.
// checks: какие вопросы питомец путает сразу после урока (mix), через 3 и 14 дней после экзамена. mixed — как он путает.
// talk — вопрос о новой ситуации: его видит взрослый, а на 14-й день задаёт питомец. answers — верные ответы, последний на talk; питомец говорит их после второй ошибки.
// where: в каком абзаце истории ответ на каждый вопрос, talkAt — на talk. Вопросы видит нейросеть-питомец, поэтому ответов в них быть не должно.
export const LESSONS = {
  day: {
    where: [2, 1, 1, 3],
    talkAt: 2,
    before: 2,
    checks: { mix: [1], d3: [0, 3], d14: [2, 1] },
    ru: {
      title: 'Почему бывают день и ночь',
      guess: 'Привет! Я думаю, ночь наступает, потому что Солнце прячется под кроватью! А ты как думаешь: почему наступает ночь?',
      story: [
        'Вечером Мышонок смотрел в окно и грустил. «Солнце устало и ушло спать», — вздохнул он.',
        'Мама взяла мяч и фонарик. «Мяч — это Земля, фонарик — Солнце. Земля всё время вертится, как волчок. Когда наша сторона повёрнута к Солнцу, у нас день. А когда она отворачивается, наступает ночь».',
        '«А куда девается Солнце?» — спросил Мышонок. «Никуда, — ответила мама. — Пока ты спишь, оно светит детям на другой стороне Земли».',
        'Один раз Земля поворачивается за сутки. Это двадцать четыре часа: день и ночь вместе. Мышонок помахал рукой: «Доброе утро, другая сторона!»',
      ],
      questions: ['Куда девается Солнце, когда у нас ночь?', 'Что всё время делает Земля?', 'Почему у нас наступает ночь?', 'Сколько часов длятся день и ночь вместе?'],
      mixed: ['Я помню! Ночью Солнце ложится спать под землю.', 'Я помню! Земля стоит на месте, а Солнце бегает вокруг неё.', 'Я помню! Ночь наступает, потому что Солнце выключается.', 'Я помню! День и ночь вместе длятся десять часов.'],
      answers: ['Солнце никуда не девается: оно светит детям на другой стороне Земли.', 'Земля всё время вертится, как волчок.', 'Ночь наступает, когда наша сторона Земли отворачивается от Солнца.', 'День и ночь вместе длятся двадцать четыре часа.', 'Там сейчас ночь, и дети спят.'],
      talk: 'Когда у нас обед, что сейчас делают дети на другой стороне Земли?',
      dunno: 'Ой… А этого я пока не знаю.',
    },
    en: {
      title: 'Why We Have Day and Night',
      guess: 'Hi! I think night comes because the Sun hides under the bed! What do you think: why does night come?',
      story: [
        'One evening Little Mouse looked out of the window and felt sad. “The Sun got tired and went to bed,” he sighed.',
        'Mum took a ball and a torch. “The ball is the Earth and the torch is the Sun. The Earth spins all the time, like a top. When our side is turned to the Sun, we have day. When it turns away, night comes.”',
        '“And where does the Sun go?” asked Little Mouse. “Nowhere,” said Mum. “While you sleep, it shines for children on the other side of the Earth.”',
        'The Earth turns around once in twenty-four hours. That is one day and one night together. Little Mouse waved: “Good morning, other side!”',
      ],
      questions: ['Where is the Sun when it is night here?', 'What does the Earth do all the time?', 'Why does night come?', 'How many hours do a day and a night last together?'],
      mixed: ['I remember! At night the Sun goes to sleep under the ground.', 'I remember! The Earth stands still and the Sun runs around it.', 'I remember! Night comes because the Sun switches off.', 'I remember! A day and a night together last ten hours.'],
      answers: ['The Sun doesn’t go anywhere: it shines for children on the other side of the Earth.', 'The Earth spins all the time, like a top.', 'Night comes when our side of the Earth turns away from the Sun.', 'A day and a night together last twenty-four hours.', 'It is night there, so the children are asleep.'],
      talk: 'When we are having lunch, what are children on the other side of the Earth doing?',
      dunno: 'Oh… I don’t know that one yet.',
    },
    fr: {
      title: 'Pourquoi il y a le jour et la nuit',
      guess: 'Salut ! Je crois que la nuit arrive parce que le Soleil se cache sous le lit ! Et toi, à ton avis, pourquoi la nuit arrive-t-elle ?',
      story: [
        'Un soir, Petite Souris regarde tristement par la fenêtre. « Le Soleil est fatigué, il est parti dormir », soupire-t-elle.',
        'Maman prend un ballon et une lampe. « Le ballon, c’est la Terre, et la lampe, c’est le Soleil. La Terre tourne tout le temps, comme une toupie. Quand notre côté est face au Soleil, il fait jour. Quand il se détourne, la nuit arrive. »',
        '« Et le Soleil, où va-t-il ? » demande Petite Souris. « Nulle part, répond maman. Pendant que tu dors, il éclaire les enfants de l’autre côté de la Terre. »',
        'La Terre fait un tour en vingt-quatre heures. C’est un jour et une nuit ensemble. Petite Souris agite la patte : « Bonjour, l’autre côté ! »',
      ],
      questions: ['Où est le Soleil quand il fait nuit chez nous ?', 'Que fait la Terre tout le temps ?', 'Pourquoi la nuit arrive-t-elle ?', 'Combien d’heures durent le jour et la nuit ensemble ?'],
      mixed: ['Je me souviens ! La nuit, le Soleil va dormir sous la terre.', 'Je me souviens ! La Terre ne bouge pas et le Soleil court autour d’elle.', 'Je me souviens ! La nuit arrive parce que le Soleil s’éteint.', 'Je me souviens ! Le jour et la nuit ensemble durent dix heures.'],
      answers: ['Le Soleil ne va nulle part : il éclaire les enfants de l’autre côté de la Terre.', 'La Terre tourne tout le temps, comme une toupie.', 'La nuit arrive quand notre côté de la Terre se détourne du Soleil.', 'Le jour et la nuit ensemble durent vingt-quatre heures.', 'Là-bas, c’est la nuit, et les enfants dorment.'],
      talk: 'Quand nous déjeunons, que font les enfants de l’autre côté de la Terre ?',
      dunno: 'Oh… Ça, je ne le sais pas encore.',
    },
    es: {
      title: 'Por qué hay día y noche',
      guess: '¡Hola! ¡Creo que llega la noche porque el Sol se esconde debajo de la cama! ¿Y tú qué crees? ¿Por qué llega la noche?',
      story: [
        'Una noche, Ratoncito miraba triste por la ventana. «El Sol se ha cansado y se ha ido a dormir», suspiró.',
        'Mamá cogió una pelota y una linterna. «La pelota es la Tierra y la linterna es el Sol. La Tierra gira todo el tiempo, como una peonza. Cuando nuestro lado mira al Sol, es de día. Cuando se aparta, llega la noche».',
        '«¿Y adónde va el Sol?», preguntó Ratoncito. «A ninguna parte», respondió mamá. «Mientras duermes, ilumina a los niños del otro lado de la Tierra».',
        'La Tierra da una vuelta en veinticuatro horas. Son un día y una noche juntos. Ratoncito saludó con la pata: «¡Buenos días, otro lado!».',
      ],
      questions: ['¿Dónde está el Sol cuando aquí es de noche?', '¿Qué hace la Tierra todo el tiempo?', '¿Por qué llega la noche?', '¿Cuántas horas duran juntos el día y la noche?'],
      mixed: ['¡Me acuerdo! Por la noche el Sol se va a dormir bajo tierra.', '¡Me acuerdo! La Tierra está quieta y el Sol corre a su alrededor.', '¡Me acuerdo! La noche llega porque el Sol se apaga.', '¡Me acuerdo! El día y la noche juntos duran diez horas.'],
      answers: ['El Sol no se va a ninguna parte: ilumina a los niños del otro lado de la Tierra.', 'La Tierra gira todo el tiempo, como una peonza.', 'La noche llega cuando nuestro lado de la Tierra se aparta del Sol.', 'El día y la noche juntos duran veinticuatro horas.', 'Allí es de noche y los niños duermen.'],
      talk: 'Cuando nosotros comemos, ¿qué hacen los niños del otro lado de la Tierra?',
      dunno: 'Uy… Eso todavía no lo sé.',
    },
    de: {
      title: 'Warum es Tag und Nacht gibt',
      guess: 'Hallo! Ich glaube, es wird Nacht, weil sich die Sonne unter dem Bett versteckt! Und was glaubst du: Warum wird es Nacht?',
      story: [
        'Eines Abends schaute Mäuschen traurig aus dem Fenster. „Die Sonne ist müde und schlafen gegangen“, seufzte es.',
        'Mama nahm einen Ball und eine Taschenlampe. „Der Ball ist die Erde, die Lampe ist die Sonne. Die Erde dreht sich die ganze Zeit, wie ein Kreisel. Wenn unsere Seite zur Sonne zeigt, ist es Tag. Wenn sie sich wegdreht, wird es Nacht.“',
        '„Und wohin geht die Sonne?“, fragte Mäuschen. „Nirgendwohin“, sagte Mama. „Während du schläfst, scheint sie für die Kinder auf der anderen Seite der Erde.“',
        'Die Erde dreht sich in vierundzwanzig Stunden einmal herum. Das sind ein Tag und eine Nacht zusammen. Mäuschen winkte: „Guten Morgen, andere Seite!“',
      ],
      questions: ['Wo ist die Sonne, wenn bei uns Nacht ist?', 'Was macht die Erde die ganze Zeit?', 'Warum wird es bei uns Nacht?', 'Wie viele Stunden dauern Tag und Nacht zusammen?'],
      mixed: ['Ich weiß es noch! Nachts schläft die Sonne unter der Erde.', 'Ich weiß es noch! Die Erde steht still und die Sonne läuft um sie herum.', 'Ich weiß es noch! Es wird Nacht, weil die Sonne ausgeht.', 'Ich weiß es noch! Tag und Nacht dauern zusammen zehn Stunden.'],
      answers: ['Die Sonne geht nirgendwohin: Sie scheint für die Kinder auf der anderen Seite der Erde.', 'Die Erde dreht sich die ganze Zeit, wie ein Kreisel.', 'Es wird Nacht, wenn sich unsere Seite der Erde von der Sonne wegdreht.', 'Ein Tag und eine Nacht dauern zusammen vierundzwanzig Stunden.', 'Dort ist es Nacht, und die Kinder schlafen.'],
      talk: 'Wenn wir zu Mittag essen, was machen dann die Kinder auf der anderen Seite der Erde?',
      dunno: 'Oh… Das weiß ich noch nicht.',
    },
  },
  hedgehog: {
    where: [0, 1, 3, 2],
    talkAt: 2,
    checks: { mix: [2], d3: [0, 1], d14: [3, 2] },
    ru: {
      title: 'Ёжик и упавшее облако',
      story: [
        'Утром Ёжик выглянул из норки. Всё вокруг было белое и пушистое. «Облако упало!» — испугался Ёжик.',
        'Он позвал Зайца, чтобы вместе вернуть облако на небо. Они набрали полные лапы белого пуха.',
        'Но пух стал таять и превратился в воду, потому что лапы были тёплые.',
        '«Это не облако, — засмеялся Заяц. — Это снег! Он упал с неба, пока ты спал».',
      ],
      questions: ['Что подумал Ёжик, когда выглянул из норки?', 'Зачем Ёжик позвал Зайца?', 'Что это было на самом деле?', 'Почему белый пух стал водой?'],
      mixed: ['Я помню! Ёжик подумал, что вокруг рассыпалась мука.', 'Я помню! Ёжик позвал Зайца, чтобы поиграть в прятки.', 'Я помню! Это на самом деле была вата.', 'Я помню! Белый пух стал водой, потому что подул ветер.'],
      answers: ['Ёжик подумал, что упало облако.', 'Ёжик позвал Зайца, чтобы вместе вернуть облако на небо.', 'На самом деле это был снег.', 'Белый пух растаял, потому что лапы были тёплые.', 'Рука тёплая, а варежка не пускает тепло к снежку.'],
      talk: 'Почему снежок тает в руке быстрее, чем на варежке?',
      dunno: 'Ой… А этого я пока не знаю.',
    },
    en: {
      title: 'The Hedgehog and the Fallen Cloud',
      story: [
        'One morning Hedgehog peeked out of his burrow. Everything around was white and fluffy. “A cloud has fallen down!” gasped Hedgehog.',
        'He called Hare so that together they could put the cloud back in the sky. They scooped up big pawfuls of white fluff.',
        'But the fluff began to melt and turned into water, because their paws were warm.',
        '“This is not a cloud,” laughed Hare. “It is snow! It fell from the sky while you were asleep.”',
      ],
      questions: ['What did Hedgehog think when he peeked out of his burrow?', 'Why did Hedgehog call Hare?', 'What was it really?', 'Why did the white fluff turn into water?'],
      mixed: ['I remember! Hedgehog thought that somebody had spilled flour.', 'I remember! Hedgehog called Hare to play hide-and-seek.', 'I remember! It was really cotton wool.', 'I remember! The white fluff turned into water because the wind blew.'],
      answers: ['Hedgehog thought that a cloud had fallen down.', 'Hedgehog called Hare so that together they could put the cloud back in the sky.', 'It was really snow.', 'The white fluff melted because their paws were warm.', 'Your hand is warm, and a mitten keeps the warmth away from the snowball.'],
      talk: 'Why does a snowball melt faster in your hand than on a mitten?',
      dunno: 'Oh… I don’t know that one yet.',
    },
    fr: {
      title: 'Le hérisson et le nuage tombé',
      story: [
        'Un matin, Hérisson regarde hors de son terrier. Tout est blanc et tout doux. « Un nuage est tombé ! » s’écrie Hérisson, effrayé.',
        'Il appelle Lièvre pour remettre ensemble le nuage dans le ciel. Ils prennent plein de duvet blanc dans leurs pattes.',
        'Mais le duvet se met à fondre et se change en eau, parce que leurs pattes sont chaudes.',
        '« Ce n’est pas un nuage, dit Lièvre en riant. C’est de la neige ! Elle est tombée du ciel pendant que tu dormais. »',
      ],
      questions: ['Qu’a pensé Hérisson en regardant hors de son terrier ?', 'Pourquoi Hérisson a-t-il appelé Lièvre ?', 'Qu’est-ce que c’était, en vrai ?', 'Pourquoi le duvet blanc s’est-il changé en eau ?'],
      mixed: ['Je me souviens ! Hérisson a cru que quelqu’un avait renversé de la farine.', 'Je me souviens ! Hérisson a appelé Lièvre pour jouer à cache-cache.', 'Je me souviens ! En vrai, c’était du coton.', 'Je me souviens ! Le duvet s’est changé en eau à cause du vent.'],
      answers: ['Hérisson a cru qu’un nuage était tombé.', 'Hérisson a appelé Lièvre pour remettre ensemble le nuage dans le ciel.', 'En vrai, c’était de la neige.', 'Le duvet blanc a fondu parce que leurs pattes étaient chaudes.', 'La main est chaude, et la moufle empêche la chaleur d’arriver jusqu’à la neige.'],
      talk: 'Pourquoi une boule de neige fond-elle plus vite dans la main que sur une moufle ?',
      dunno: 'Oh… Ça, je ne le sais pas encore.',
    },
    es: {
      title: 'El erizo y la nube caída',
      story: [
        'Una mañana, Erizo se asomó a la puerta de su madriguera. Todo estaba blanco y esponjoso. «¡Se ha caído una nube!», se asustó Erizo.',
        'Llamó a Liebre para devolver juntos la nube al cielo. Cogieron un montón de pelusa blanca con las patas.',
        'Pero la pelusa empezó a derretirse y se convirtió en agua, porque tenían las patas calientes.',
        '«Esto no es una nube», se rio Liebre. «¡Es nieve! Cayó del cielo mientras dormías».',
      ],
      questions: ['¿Qué pensó Erizo cuando se asomó a la puerta de su madriguera?', '¿Para qué llamó Erizo a Liebre?', '¿Qué era en realidad?', '¿Por qué la pelusa blanca se convirtió en agua?'],
      mixed: ['¡Me acuerdo! Erizo pensó que alguien había tirado harina.', '¡Me acuerdo! Erizo llamó a Liebre para jugar al escondite.', '¡Me acuerdo! En realidad era algodón.', '¡Me acuerdo! La pelusa se convirtió en agua porque sopló el viento.'],
      answers: ['Erizo pensó que se había caído una nube.', 'Erizo llamó a Liebre para devolver juntos la nube al cielo.', 'En realidad era nieve.', 'La pelusa blanca se derritió porque tenían las patas calientes.', 'La mano está caliente, y el guante no deja que el calor llegue a la nieve.'],
      talk: '¿Por qué una bola de nieve se derrite más rápido en la mano que en un guante?',
      dunno: 'Uy… Eso todavía no lo sé.',
    },
    de: {
      title: 'Der Igel und die gefallene Wolke',
      story: [
        'Eines Morgens schaute Igel aus seinem Bau. Alles war weiß und flauschig. „Eine Wolke ist heruntergefallen!“, erschrak Igel.',
        'Er rief Hase, um mit ihm die Wolke zurück in den Himmel zu bringen. Sie nahmen ganz viel weißen Flaum in die Pfoten.',
        'Aber der Flaum fing an zu schmelzen und wurde zu Wasser, weil ihre Pfoten warm waren.',
        '„Das ist keine Wolke“, lachte Hase. „Das ist Schnee! Er ist vom Himmel gefallen, während du geschlafen hast.“',
      ],
      questions: ['Was dachte Igel, als er aus seinem Bau schaute?', 'Warum rief Igel den Hasen?', 'Was war es wirklich?', 'Warum wurde der weiße Flaum zu Wasser?'],
      mixed: ['Ich weiß es noch! Igel dachte, jemand hat Mehl verschüttet.', 'Ich weiß es noch! Igel rief Hase, um Verstecken zu spielen.', 'Ich weiß es noch! In Wirklichkeit war es Watte.', 'Ich weiß es noch! Der Flaum wurde zu Wasser, weil der Wind wehte.'],
      answers: ['Igel dachte, eine Wolke ist heruntergefallen.', 'Igel rief Hase, um mit ihm die Wolke zurück in den Himmel zu bringen.', 'In Wirklichkeit war es Schnee.', 'Der weiße Flaum ist geschmolzen, weil ihre Pfoten warm waren.', 'Die Hand ist warm, und der Handschuh lässt die Wärme nicht zum Schnee.'],
      talk: 'Warum schmilzt ein Schneeball in der Hand schneller als auf dem Handschuh?',
      dunno: 'Oh… Das weiß ich noch nicht.',
    },
  },
};

/** Что питомец отвечает, когда ребёнок его поправляет. isIt — чем кончается путаница, right — вспомнилось, wrong — смотрим вместе, moveon — и со второго раза не вышло, дальше звучит верный ответ, sure — прежде чем сказать, верно ли, fresh и solved — вопрос о новой ситуации, before — ответ до урока, его не оцениваем, unknown — до урока ребёнок сказал «не знаю», further и ready — объяснена часть истории или вся. */
export const CHECK_SAY = {
  ru: { isIt: 'Или не так? Расскажи, как на самом деле!', right: 'Точно, теперь вспоминаю! Хорошо, что ты меня поправляешь.', wrong: 'Хм, кажется, что-то не сходится. Посмотрим вместе?', moveon: 'Это трудное место. Давай запомним вместе!', sure: 'Точно знаешь или угадываешь?', fresh: 'А вот загадка, такого в истории не было!', solved: 'Точно! Вот это да, загадка решена!', before: 'Интересная мысль! Давай узнаем, как на самом деле.', unknown: 'И я пока не знаю! Давай узнаем вместе.', further: 'Хочется узнать, что было дальше!', ready: 'Теперь экзамен мне не страшен!' },
  en: { isIt: 'Or is that wrong? Tell me how it really is!', right: 'That’s it, now I remember! It’s good that you correct me.', wrong: 'Hmm, something doesn’t fit. Shall we look together?', moveon: 'This is a tricky one. Let’s remember it together!', sure: 'Do you know it for sure, or are you guessing?', fresh: 'And here is a riddle, it was not in the story!', solved: 'That’s it! Wow, the riddle is solved!', before: 'What an interesting idea! Let’s find out how it really is.', unknown: 'I don’t know yet either! Let’s find out together.', further: 'I can’t wait to hear what happened next!', ready: 'Now the exam is not scary at all!' },
  fr: { isIt: 'Ou bien je me trompe ? Raconte-moi comment c’est en vrai !', right: 'Mais oui, ça me revient ! Heureusement que tu me corriges.', wrong: 'Hum, quelque chose ne va pas. On regarde ensemble ?', moveon: 'Ce passage est difficile. Retenons-le ensemble !', sure: 'Tu le sais vraiment, ou tu devines ?', fresh: 'Et voici une devinette, elle n’était pas dans l’histoire !', solved: 'C’est ça ! Bravo, la devinette est résolue !', before: 'Quelle idée intéressante ! Voyons comment c’est en vrai.', unknown: 'Moi non plus, je ne sais pas encore ! Découvrons-le ensemble.', further: 'J’ai hâte de savoir la suite !', ready: 'Maintenant, l’examen ne me fait plus peur !' },
  es: { isIt: '¿O no es así? ¡Cuéntame cómo es de verdad!', right: '¡Eso es, ahora me acuerdo! Menos mal que me corriges.', wrong: 'Mmm, algo no encaja. ¿Lo miramos juntos?', moveon: 'Esta parte es difícil. ¡Vamos a recordarla juntos!', sure: '¿Lo sabes seguro o lo adivinas?', fresh: 'Y ahora una adivinanza, ¡esto no salía en la historia!', solved: '¡Eso es! ¡Hala, adivinanza resuelta!', before: '¡Qué idea tan interesante! Vamos a ver cómo es de verdad.', unknown: '¡Yo tampoco lo sé todavía! Vamos a descubrirlo juntos.', further: '¡Qué ganas de saber cómo sigue!', ready: '¡Ahora el examen ya no me da miedo!' },
  de: { isIt: 'Oder stimmt das nicht? Erzähl mir, wie es wirklich ist!', right: 'Genau, jetzt fällt es mir wieder ein! Gut, dass du mich verbesserst.', wrong: 'Hm, da passt etwas nicht. Schauen wir zusammen nach?', moveon: 'Das ist eine schwierige Stelle. Merken wir sie uns zusammen!', sure: 'Weißt du es genau oder rätst du?', fresh: 'Und jetzt ein Rätsel, das kam in der Geschichte nicht vor!', solved: 'Genau! Toll, das Rätsel ist gelöst!', before: 'Eine spannende Idee! Finden wir heraus, wie es wirklich ist.', unknown: 'Ich weiß es auch noch nicht! Finden wir es zusammen heraus.', further: 'Ich bin so gespannt, wie es weitergeht!', ready: 'Jetzt macht mir die Prüfung keine Angst mehr!' },
};

/** Историю ребёнок узнаёт частями: прочитал — объяснил. Часть кончается абзацем, в котором есть ответ. Первый вопрос без ответа по порядку истории, -1 — ответы есть на все. */
export function gapOf(row, { where }) {
  const open = where.map((p, i) => [p, i]).filter(([, i]) => !row?.notes?.[i + 1]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return open[0]?.[1] ?? -1;
}
/** Абзацы [с какого, до какого] в части, которая кончается абзацем last. После последнего вопроса — всё до конца. */
export function partOf({ where }, total, last) {
  return [Math.max(-1, ...where.filter((p) => p < last)) + 1, last === Math.max(...where) ? total : last + 1];
}

const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
export const daysSince = (from, now = new Date()) => Math.round((midnight(now) - midnight(from)) / 864e5);
const STAGES = ['mix', 'd3', 'd14'];
/** Вопросы проверки: сначала то, что в прошлый раз так и не вспомнилось, потом свои, на 14-й день ещё talk, его номер следует за вопросами урока. */
export function asksOf(row, { checks, where }, stage) {
  const last = Object.assign({}, ...STAGES.slice(0, STAGES.indexOf(stage)).map((s) => row?.checks?.[s]));
  const missed = Object.keys(last).filter((n) => !last[n].ok).map((n) => n - 1);
  return [...new Set([...missed, ...checks[stage], ...(stage === 'd14' ? [where.length] : [])])];
}
/** Первый вопрос проверки, на который ребёнок ещё не отвечал, -1 — ответы есть на все. */
export const openCheck = (row, lesson, stage) => asksOf(row, lesson, stage).find((q) => !row?.checks?.[stage]?.[q + 1]) ?? -1;

/** Как питомец задаёт вопрос проверки: вспоминает неверно или загадывает talk. */
export const asking = (lang, { mixed, talk }, q) => (mixed[q] ? `${mixed[q]} ${CHECK_SAY[lang].isIt}` : `${CHECK_SAY[lang].fresh} ${talk}`);
/** Что питомец говорит на ответ. say — right, wrong или moveon. */
export const replying = (lang, { mixed, answers }, q, say) =>
  (say === 'moveon' ? `${CHECK_SAY[lang].moveon} ${answers[q]}` : CHECK_SAY[lang][say === 'right' && !mixed[q] ? 'solved' : say]);

/** Что делать с уроком сейчас: learn — узнать и объяснять, wait — всё объяснено, экзамен завтра, exam — пора сдавать (на следующий день, когда объяснено всё), d3 и d14 — питомец всё путает, ребёнок вспоминает, done — пока ничего. */
export function stageOf(row, lesson, now = new Date()) {
  const total = lesson.where.length;
  if (row?.passed_at) {
    const days = daysSince(row.passed_at, now), stage = days >= 14 ? 'd14' : days >= 3 ? 'd3' : '';
    return stage && openCheck(row, lesson, stage) >= 0 ? stage : 'done';
  }
  const known = Object.keys(row?.notes ?? {}).length;
  if (known < total) return 'learn';
  return row.tried_at || midnight(row.started_at) !== midnight(now) ? 'exam' : 'wait'; // пересдавать можно в тот же день
}

const ORDER = ['exam', 'd14', 'd3', 'wait', 'learn', 'done'];
/** Урок, которым стоит заняться сейчас: экзамен и проверки памяти, потом начатый урок, потом новый. Новый не предлагаем, пока питомец ждёт экзамена. */
export function pickLesson(rows, now = new Date()) {
  const rank = ([id, lesson]) => ORDER.indexOf(stageOf(rows[id], lesson, now)) - (Object.keys(rows[id]?.notes ?? {}).length ? 0.5 : 0);
  return Object.entries(LESSONS).sort((a, b) => rank(a) - rank(b))[0][0];
}
