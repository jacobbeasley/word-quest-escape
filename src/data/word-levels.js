/**
 * Word Quest Escape — 7 Progressive Reading & Phonics Worlds (Ages 4-8)
 */

function makeQuips(name, extra) {
  return [
    ...extra,
    "I like hamburgers! Can you read the right word before I catch you?!",
    `Hold on! ${name} wants to hear you read out loud!`,
    "Hehehe! I hid the right word on one of these stepping stones!",
    "Wait up! My storybooks are overflowing with giggles!",
    "Quick! Sound it out and dash to the finish line!",
    "Bookworms love cheeseburgers AND rhyming words!",
    "Bet you can't spot the right word before I boop your hat!"
  ];
}

function makeDefeatQuips(name) {
  return [
    `Aww man! You read way too fast for ${name}!`,
    "Hmph! You're a super reader—I couldn't even catch your shadow!",
    "No fair! You knew every single word! I'm going to read a comic book!",
    `Whoa! ${name} is amazed by your reading superpowers!`
  ];
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const _bags = new Map();
const _lastKey = new Map();
function drawUnique(bagName, pool, keyFn = (x) => (typeof x === "string" ? x : x.word || x.text || x.answer)) {
  let bag = _bags.get(bagName);
  if (!bag || bag.length === 0) {
    bag = shuffle([...pool]);
    const prev = _lastKey.get(bagName);
    if (bag.length > 1 && keyFn(bag[bag.length - 1]) === prev) {
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    _bags.set(bagName, bag);
  }
  const item = bag.pop();
  _lastKey.set(bagName, keyFn(item));
  return item;
}

const CVC_WORDS = [
  { word: "cat", icon: "🐱" }, { word: "dog", icon: "🐶" }, { word: "sun", icon: "☀️" },
  { word: "hat", icon: "🎩" }, { word: "pig", icon: "🐷" }, { word: "bus", icon: "🚌" },
  { word: "cup", icon: "🥤" }, { word: "bed", icon: "🛏️" }, { word: "fox", icon: "🦊" },
  { word: "bug", icon: "🐞" }, { word: "bat", icon: "🦇" }, { word: "bee", icon: "🐝" },
  { word: "cow", icon: "🐮" }, { word: "hen", icon: "🐔" }, { word: "owl", icon: "🦉" },
  { word: "box", icon: "📦" }, { word: "car", icon: "🚗" }, { word: "key", icon: "🔑" },
  { word: "map", icon: "🗺️" }, { word: "net", icon: "🥅" }, { word: "web", icon: "🕸️" },
  { word: "ant", icon: "🐜" }
];

const BLEND_WORDS = [
  { word: "ship", icon: "🚢", blend: "sh" }, { word: "frog", icon: "🐸", blend: "fr" },
  { word: "star", icon: "⭐", blend: "st" }, { word: "chair", icon: "🪑", blend: "ch" },
  { word: "train", icon: "🚂", blend: "tr" }, { word: "clock", icon: "⏰", blend: "cl" },
  { word: "spoon", icon: "🥄", blend: "sp" }, { word: "snail", icon: "🐌", blend: "sn" },
  { word: "drum", icon: "🥁", blend: "dr" }, { word: "crab", icon: "🦀", blend: "cr" },
  { word: "cloud", icon: "☁️", blend: "cl" }, { word: "crown", icon: "👑", blend: "cr" },
  { word: "truck", icon: "🚚", blend: "tr" }, { word: "shark", icon: "🦈", blend: "sh" },
  { word: "cheese", icon: "🧀", blend: "ch" }, { word: "bread", icon: "🍞", blend: "br" },
  { word: "plant", icon: "🪴", blend: "pl" }, { word: "grape", icon: "🍇", blend: "gr" }
];

const MAGICE_WORDS = [
  { word: "cake", icon: "🎂", rhymes: ["lake", "bake", "snake"] },
  { word: "bike", icon: "🚲", rhymes: ["hike", "kite", "mike"] },
  { word: "kite", icon: "🪁", rhymes: ["bite", "white", "light"] },
  { word: "bone", icon: "🦴", rhymes: ["cone", "stone", "phone"] },
  { word: "nose", icon: "👃", rhymes: ["rose", "hose", "toes"] },
  { word: "whale", icon: "🐋", rhymes: ["tail", "sail", "pail"] },
  { word: "snake", icon: "🐍", rhymes: ["cake", "lake", "rake"] },
  { word: "rose", icon: "🌹", rhymes: ["nose", "hose", "close"] },
  { word: "cone", icon: "🍦", rhymes: ["bone", "stone", "phone"] },
  { word: "fire", icon: "🔥", rhymes: ["tire", "wire", "higher"] },
  { word: "globe", icon: "🌍", rhymes: ["robe", "probe", "lobe"] },
  { word: "plane", icon: "✈️", rhymes: ["train", "rain", "crane"] },
  { word: "dice", icon: "🎲", rhymes: ["mice", "rice", "nice"] },
  { word: "cube", icon: "🧊", rhymes: ["tube", "rude", "dune"] }
];

const SIGHT_WORDS = [
  "the", "said", "because", "friend", "where", "could", "people",
  "little", "around", "through", "before", "happy", "water", "school", "again",
  "always", "every", "together", "family", "morning", "please", "thank", "laugh",
  "pretty", "yellow", "purple"
];

const COMPOUNDS = [
  { a: "sun", b: "flower", word: "sunflower", icon: "🌻" },
  { a: "rain", b: "bow", word: "rainbow", icon: "🌈" },
  { a: "cup", b: "cake", word: "cupcake", icon: "🧁" },
  { a: "butter", b: "fly", word: "butterfly", icon: "🦋" },
  { a: "snow", b: "man", word: "snowman", icon: "⛄" },
  { a: "star", b: "fish", word: "starfish", icon: "⭐🐟" },
  { a: "pan", b: "cake", word: "pancake", icon: "🥞" },
  { a: "fire", b: "truck", word: "firetruck", icon: "🚒" },
  { a: "back", b: "pack", word: "backpack", icon: "🎒" },
  { a: "foot", b: "ball", word: "football", icon: "🏈" },
  { a: "pop", b: "corn", word: "popcorn", icon: "🍿" },
  { a: "tree", b: "house", word: "treehouse", icon: "🌳🏠" },
  { a: "tooth", b: "brush", word: "toothbrush", icon: "🪥" },
  { a: "lady", b: "bug", word: "ladybug", icon: "🐞" },
  { a: "water", b: "melon", word: "watermelon", icon: "🍉" },
  { a: "gold", b: "fish", word: "goldfish", icon: "🐠" }
];

const SENTENCES = [
  { text: "The yellow duck likes to swim in the ___.", answer: "pond", wrong: ["shoe", "book", "chair"], icon: "🦆" },
  { text: "At night we can see bright stars in the ___.", answer: "sky", wrong: ["soup", "sock", "cup"], icon: "🌙" },
  { text: "A hungry puppy loves to chew on a ___.", answer: "bone", wrong: ["cloud", "lamp", "train"], icon: "🐶" },
  { text: "Put on your warm coat when it starts to ___.", answer: "snow", wrong: ["bake", "sing", "clap"], icon: "🧥" },
  { text: "We use a sharp pencil to draw on ___.", answer: "paper", wrong: ["water", "grass", "pizza"], icon: "✏️" },
  { text: "The baker frosted a sweet birthday ___.", answer: "cake", wrong: ["rock", "boot", "bell"], icon: "🎂" },
  { text: "A tall giraffe eats green leaves from a ___.", answer: "tree", wrong: ["boat", "hat", "rug"], icon: "🦒" },
  { text: "Bees fly from flower to flower making sweet ___.", answer: "honey", wrong: ["bricks", "gloves", "keys"], icon: "🐝" },
  { text: "Before you go to sleep, brush your ___.", answer: "teeth", wrong: ["bikes", "clouds", "doors"], icon: "🪥" },
  { text: "The red train zoomed down the iron ___.", answer: "tracks", wrong: ["pillows", "bananas", "socks"], icon: "🚂" },
  { text: "A fluffy squirrel hides acorns for the cold ___.", answer: "winter", wrong: ["pencil", "bucket", "guitar"], icon: "🐿️" },
  { text: "We pack sandwiches and fruit in a picnic ___.", answer: "basket", wrong: ["rocket", "ladder", "helmet"], icon: "🧺" },
  { text: "When it rains outside, open your colorful ___.", answer: "umbrella", wrong: ["toaster", "pillow", "drum"], icon: "☔" },
  { text: "The friendly frog hopped onto a green lily ___.", answer: "pad", wrong: ["shoe", "spoon", "clock"], icon: "🐸" },
  { text: "Astronauts ride a giant rocket into outer ___.", answer: "space", wrong: ["soup", "mud", "chalk"], icon: "🚀" },
  { text: "You can check what time it is by looking at a ___.", answer: "clock", wrong: ["carrot", "blanket", "turtle"], icon: "⏰" }
];

const MINI_STORIES = [
  {
    text: "Sam packed a red apple and a cheese sandwich. He sat on a blanket under an oak tree and smiled.",
    question: "Where did Sam eat his lunch?",
    answer: "Under a tree",
    wrong: ["In a boat", "On the moon", "In a bathtub"],
    icon: "🧺"
  },
  {
    text: "Mia's kitten Bella jumped into a cardboard box. Bella purred loudly and took a cozy nap.",
    question: "What did Bella do inside the box?",
    answer: "Took a nap",
    wrong: ["Baked cookies", "Rode a bike", "Swam a race"],
    icon: "🐱"
  },
  {
    text: "Leo put on his yellow rain boots and opened his umbrella. He splashed in three giant puddles!",
    question: "What was the weather like?",
    answer: "Rainy",
    wrong: ["Snowy", "Hot and dry", "Windy desert"],
    icon: "☔"
  },
  {
    text: "Grandpa planted tiny carrot seeds in the garden. Every morning, he watered the brown soil.",
    question: "What will grow in Grandpa's garden?",
    answer: "Carrots",
    wrong: ["Hamburgers", "Bicycles", "Snowmen"],
    icon: "🥕"
  },
  {
    text: "A little blue bird built a round nest out of twigs. Soon, three speckled eggs sat safely inside.",
    question: "What did the blue bird build?",
    answer: "A nest",
    wrong: ["A castle", "A rocket", "A bridge"],
    icon: "🐦"
  },
  {
    text: "Nora mixed flour, eggs, and chocolate chips in a big bowl. Ten minutes later, the whole kitchen smelled sweet!",
    question: "What was Nora baking?",
    answer: "Cookies",
    wrong: ["A snowman", "A kite", "A wooden boat"],
    icon: "🍪"
  },
  {
    text: "Max packed his goggles, towel, and flippers into a blue bag. He could not wait to jump into the cool water.",
    question: "Where was Max going?",
    answer: "Swimming",
    wrong: ["Ice skating", "Mountain climbing", "To bed"],
    icon: "🏊"
  },
  {
    text: "At the zoo, Ben saw a tall animal with brown spots stretching its long neck to munch leaves.",
    question: "Which animal did Ben see?",
    answer: "A giraffe",
    wrong: ["A penguin", "A goldfish", "A turtle"],
    icon: "🦒"
  },
  {
    text: "Lily tied a long string to her diamond-shaped toy and ran across the windy hill until it soared high.",
    question: "What was Lily flying?",
    answer: "A kite",
    wrong: ["A submarine", "A bowling ball", "A chair"],
    icon: "🪁"
  },
  {
    text: "Oliver checked out three picture books and whispered quietly so other readers could focus.",
    question: "Where was Oliver visiting?",
    answer: "The library",
    wrong: ["A roller coaster", "A soccer field", "A volcano"],
    icon: "📚"
  },
  {
    text: "Tiny snowflakes floated from the gray clouds. Ava put on mittens and rolled three big white snowballs.",
    question: "What was Ava building?",
    answer: "A snowman",
    wrong: ["A sandcastle", "A treehouse", "A pizza"],
    icon: "⛄"
  },
  {
    text: "The little red fire engine turned on its flashing lights and zoomed to help a kitten stuck in a tree.",
    question: "Who did the firefighters rescue?",
    answer: "A kitten",
    wrong: ["A shark", "A robot", "A dinosaur"],
    icon: "🚒"
  }
];

export function generateWordQuestion(levelId) {
  if (levelId === "cvc") {
    const item = drawUnique("cvc", CVC_WORDS);
    const distractors = shuffle(CVC_WORDS.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
    return {
      prompt: `Find the word for this picture!`,
      spoken: `Find the word: ${item.word}!`,
      visual: item.icon,
      answer: item.word,
      choices: shuffle([item.word, ...distractors])
    };
  }
  if (levelId === "blends") {
    const item = drawUnique("blends", BLEND_WORDS);
    const distractors = shuffle(BLEND_WORDS.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
    return {
      prompt: `Which word matches the picture?`,
      spoken: `Find the word ${item.word}!`,
      visual: item.icon,
      answer: item.word,
      choices: shuffle([item.word, ...distractors])
    };
  }
  if (levelId === "magice") {
    const item = drawUnique("magice", MAGICE_WORDS);
    if (Math.random() < 0.5) {
      const rhyme = item.rhymes[Math.floor(Math.random() * item.rhymes.length)];
      const distractorPool = MAGICE_WORDS.filter(
        (x) =>
          x.word.length === 4 &&
          x.word !== item.word &&
          x.word !== rhyme &&
          !item.rhymes.includes(x.word) &&
          !x.rhymes.includes(item.word)
      ).map((x) => x.word);
      const distractors = shuffle(distractorPool).slice(0, 3);
      return {
        prompt: `Which word rhymes with "${item.word}"?`,
        spoken: `Which word rhymes with ${item.word}?`,
        visual: `${item.icon} ${item.word}`,
        answer: rhyme,
        choices: shuffle([rhyme, ...distractors])
      };
    }
    const distractors = shuffle(MAGICE_WORDS.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
    return {
      prompt: `Tap the Magic-E word!`,
      spoken: `Tap the word ${item.word}!`,
      visual: item.icon,
      answer: item.word,
      choices: shuffle([item.word, ...distractors])
    };
  }
  if (levelId === "sight") {
    const SIGHT_CLUES = {
      the: "I see ___ big dog.", said: "Mom ___ hello!", because: "I smiled ___ it is fun.",
      friend: "You are my best ___!", where: "___ is my backpack?", could: "I wish I ___ fly!",
      people: "Many ___ waved hello.", little: "A ___ puppy barked.", around: "We ran ___ the park.",
      through: "Walk ___ the open door.", before: "Wash hands ___ dinner.", happy: "I feel so ___ today!",
      water: "Drink a glass of ___.", school: "We learn new things at ___.", again: "Let's play that game ___!",
      always: "I will ___ do my best.", every: "Brush teeth ___ morning.", together: "We read stories ___.",
      family: "I love my ___!", morning: "The sun rises in the ___.", please: "May I have one, ___?",
      thank: "___ you very much!", laugh: "Funny jokes make me ___.", pretty: "Look at the ___ flower!",
      yellow: "The bright sun is ___.", purple: "Grapes are sweet and ___."
    };
    const word = drawUnique("sight", SIGHT_WORDS);
    const distractors = shuffle(SIGHT_WORDS.filter((w) => w !== word)).slice(0, 3);
    const clue = SIGHT_CLUES[word] || `Find the sight word!`;
    return {
      prompt: `Listen & complete: "${clue}"`,
      spoken: `Tap the word: ${word}. ${clue.replace("___", word)}`,
      visual: "🔊 " + clue,
      answer: word,
      choices: shuffle([word, ...distractors])
    };
  }
  if (levelId === "compound") {
    const item = drawUnique("compound", COMPOUNDS);
    const distractors = shuffle(COMPOUNDS.filter((x) => x.word !== item.word)).slice(0, 3).map((x) => x.word);
    return {
      prompt: `${item.a} + ${item.b} = ?`,
      spoken: `Put ${item.a} and ${item.b} together! What word do you get?`,
      visual: item.icon,
      answer: item.word,
      choices: shuffle([item.word, ...distractors])
    };
  }
  if (levelId === "sentences") {
    const item = drawUnique("sentences", SENTENCES);
    return {
      prompt: item.text,
      spoken: item.text.replace("___", "blank"),
      visual: item.icon,
      answer: item.answer,
      choices: shuffle([item.answer, ...item.wrong])
    };
  }
  const st = drawUnique("stories", MINI_STORIES);
  return {
    prompt: `${st.text}\n\n❓ ${st.question}`,
    spoken: `${st.text} ${st.question}`,
    visual: st.icon,
    answer: st.answer,
    choices: shuffle([st.answer, ...st.wrong])
  };
}

export const LEVELS = [
  {
    id: "cvc", index: 0, number: 1, name: "Cat-Hat Cottage", subtitle: "Sound out 3-letter words!", badge: "CVC Words",
    focus: "CVC Phonics (cat, dog, sun, hat)", mazeW: 13, mazeH: 9, monsterCount: 3, questionsNeeded: 5, paceSec: 34,
    bgm: "./assets/music/nursery.mp3", tileset: "./assets/tiles/nursery_tiles.png",
    palette: { floorA: "#fff6e8", floorB: "#fbead4", wallFill: "#89b7e5", wallTop: "#b8d9f8", wallStroke: "#3e6494", accent: "#f59e0b", badgeBg: "#fef3c7" },
    monsters: [{ id: "teddy", name: "Cat-Hat Teddy", sprite: "./assets/sprites/monsters/sleepy-teddy.png", quips: makeQuips("Cat-Hat Teddy", ["C-A-T spells CAT! Can you spot it?!", "I put a hat on my teddy head!", "Let's read 3-letter words together!"]), defeatQuips: makeDefeatQuips("Cat-Hat Teddy") }],
    boss: { id: "milk", name: "Giggle Milk Bottle", sprite: "./assets/sprites/monsters/giant-milk-bottle.png", quips: makeQuips("Giggle Milk Bottle", ["GLUG GLUG! Read those phonics words fast!", "Don't spill the alphabet soup!", "Boss reading challenge incoming!"]), defeatQuips: makeDefeatQuips("Giggle Milk Bottle") }
  },
  {
    id: "blends", index: 1, number: 2, name: "Blend Bridge", subtitle: "sh, ch, fr, st blends!", badge: "Blends",
    focus: "Consonant Blends & Digraphs", mazeW: 15, mazeH: 11, monsterCount: 4, questionsNeeded: 5, paceSec: 32,
    bgm: "./assets/music/elementary.mp3", tileset: "./assets/tiles/elementary_tiles.png",
    palette: { floorA: "#f4f6fb", floorB: "#e5ecf7", wallFill: "#4d78b8", wallTop: "#75a1de", wallStroke: "#243b63", accent: "#3b82f6", badgeBg: "#dbeafe" },
    monsters: [{ id: "owl", name: "Blend Owl", sprite: "./assets/sprites/monsters/pop-quiz-owl.png", quips: makeQuips("Blend Owl", ["HOO-HOO! Ship starts with SH!", "Frog, star, train—blend those sounds!", "Can you cross Blend Bridge?!"]), defeatQuips: makeDefeatQuips("Blend Owl") }],
    boss: { id: "mimic", name: "Bookbag Mimic", sprite: "./assets/sprites/monsters/backpack-mimic.png", quips: makeQuips("Bookbag Mimic", ["ZIP-ZAP! My bookbag is full of blends!", "Read fast before I nibble your bookmark!", "Time for a blend boss race!"]), defeatQuips: makeDefeatQuips("Bookbag Mimic") }
  },
  {
    id: "magice", index: 2, number: 3, name: "Magic-E Meadow", subtitle: "Silent E & rhyming words!", badge: "Magic-E",
    focus: "Silent-E Long Vowels & Rhymes", mazeW: 17, mazeH: 13, monsterCount: 4, questionsNeeded: 6, paceSec: 31,
    bgm: "./assets/music/elementary.mp3", tileset: "./assets/tiles/highschool_tiles.png",
    palette: { floorA: "#f3f4f6", floorB: "#e5e7eb", wallFill: "#4f6d9a", wallTop: "#7393c2", wallStroke: "#25344d", accent: "#ec4899", badgeBg: "#fce7f3" },
    monsters: [{ id: "goblin", name: "Rhyme Goblin", sprite: "./assets/sprites/monsters/printer-goblin.png", quips: makeQuips("Rhyme Goblin", ["Cake rhymes with lake—and I want a bite!", "Magic E makes the vowel say its name!", "Rhyme time! Run fast!"]), defeatQuips: makeDefeatQuips("Rhyme Goblin") }],
    boss: { id: "dragon", name: "Magic-E Dragon", sprite: "./assets/sprites/monsters/chubby-dragon.png", quips: makeQuips("Magic-E Dragon", ["POOF! Watch Silent E work its magic!", "Kite, bike, cake—read them all!", "Magic-E boss battle!"]), defeatQuips: makeDefeatQuips("Magic-E Dragon") }
  },
  {
    id: "sight", index: 3, number: 4, name: "Sight-Word City", subtitle: "Listen & spot sight words!", badge: "Sight Words",
    focus: "High-Frequency Dolch/Fry Sight Words", mazeW: 19, mazeH: 13, monsterCount: 4, questionsNeeded: 6, paceSec: 30,
    bgm: "./assets/music/nursery.mp3", tileset: "./assets/tiles/college_tiles.png",
    palette: { floorA: "#faf5eb", floorB: "#efe4d1", wallFill: "#8b5a3c", wallTop: "#b57c58", wallStroke: "#4a2c1a", accent: "#eab308", badgeBg: "#fef3c7" },
    monsters: [{ id: "imp", name: "Sight-Word Imp", sprite: "./assets/sprites/monsters/espresso-imp.png", quips: makeQuips("Sight-Word Imp", ["Listen closely and tap the sight word!", "Because, friend, where—spot them fast!", "Zoom zoom through Sight-Word City!"]), defeatQuips: makeDefeatQuips("Sight-Word Imp") }],
    boss: { id: "owl2", name: "Mayor Sight-Owl", sprite: "./assets/sprites/monsters/pop-quiz-owl.png", quips: makeQuips("Mayor Sight-Owl", ["Welcome to Sight-Word City! Ready to read?", "Tap Hear Again anytime you want!", "Show me your sight-word speed!"]), defeatQuips: makeDefeatQuips("Mayor Sight-Owl") }
  },
  {
    id: "compound", index: 4, number: 5, name: "Compound Carnival", subtitle: "Glue two words into one!", badge: "Compounds",
    focus: "Compound Words (sun + flower)", mazeW: 21, mazeH: 15, monsterCount: 5, questionsNeeded: 6, paceSec: 30,
    bgm: "./assets/music/elementary.mp3", tileset: "./assets/tiles/workplace_tiles.png",
    palette: { floorA: "#eef2f6", floorB: "#dfe7ef", wallFill: "#5c6f82", wallTop: "#8399ae", wallStroke: "#2c3844", accent: "#10b981", badgeBg: "#d1fae5" },
    monsters: [{ id: "mimic2", name: "Cupcake Mimic", sprite: "./assets/sprites/monsters/backpack-mimic.png", quips: makeQuips("Cupcake Mimic", ["Cup plus cake equals DELICIOUS!", "Glue two words together to escape!", "Butter plus fly makes a butterfly!"]), defeatQuips: makeDefeatQuips("Cupcake Mimic") }],
    boss: { id: "count", name: "Count Compound", sprite: "./assets/sprites/monsters/count-snackula.png", quips: makeQuips("Count Compound", ["I vant to glue two words together! Ah ah ah!", "Rain plus bow equals RAINBOW!", "Compound Boss challenge!"]), defeatQuips: makeDefeatQuips("Count Compound") }
  },
  {
    id: "sentences", index: 5, number: 6, name: "Sentence Station", subtitle: "Complete the silly sentence!", badge: "Sentences",
    focus: "1-Sentence Reading Clues", mazeW: 21, mazeH: 15, monsterCount: 5, questionsNeeded: 6, paceSec: 32,
    bgm: "./assets/music/boss.mp3", tileset: "./assets/tiles/dungeon_tiles.png",
    palette: { floorA: "#e6e2ec", floorB: "#d6d0e0", wallFill: "#5e5478", wallTop: "#7f73a1", wallStroke: "#2e2740", accent: "#f97316", badgeBg: "#ffedd5" },
    monsters: [{ id: "goblin2", name: "Sentence Goblin", sprite: "./assets/sprites/monsters/printer-goblin.png", quips: makeQuips("Sentence Goblin", ["All aboard Sentence Station! Fill in the blank!", "Pick the word that makes the sentence make sense!", "Choo choo! Reading train coming through!"]), defeatQuips: makeDefeatQuips("Sentence Goblin") }],
    boss: { id: "dragon2", name: "Conductor Dragon", sprite: "./assets/sprites/monsters/chubby-dragon.png", quips: makeQuips("Conductor Dragon", ["Tickets please! Finish my sentences to board!", "Read carefully and pick the best word!", "Sentence Boss race!"]), defeatQuips: makeDefeatQuips("Conductor Dragon") }
  },
  {
    id: "comprehension", index: 6, number: 7, name: "Storybook Keep", subtitle: "Read mini-stories & answer!", badge: "Stories",
    focus: "Mini-Story Reading Comprehension", mazeW: 23, mazeH: 17, monsterCount: 5, questionsNeeded: 5, paceSec: 38,
    bgm: "./assets/music/boss.mp3", tileset: "./assets/tiles/vampire_tiles.png",
    palette: { floorA: "#f2e7ee", floorB: "#e5d5df", wallFill: "#742a4a", wallTop: "#9b3d66", wallStroke: "#3b1124", accent: "#a855f7", badgeBg: "#f3e8ff" },
    monsters: [{ id: "owl3", name: "Storybook Owl", sprite: "./assets/sprites/monsters/pop-quiz-owl.png", quips: makeQuips("Storybook Owl", ["Read the short story and answer my riddle!", "Every great reader is a hero!", "Once upon a time... RUN!"]), defeatQuips: makeDefeatQuips("Storybook Owl") }],
    boss: { id: "count2", name: "Grand Story Count", sprite: "./assets/sprites/monsters/count-snackula.png", quips: makeQuips("Grand Story Count", ["Final boss of Storybook Keep! Read closely!", "Answer my story riddles to win the Grand Celebration!", "Show me your reading superpower!"]), defeatQuips: makeDefeatQuips("Grand Story Count") }
  }
];

export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}
