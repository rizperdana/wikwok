/** Silly cat GIFs (local copies, pre-shrunk) + unhinged support messages, picked at random. */

export const CAT_GIFS = [
  { file: 'typing.gif', alt: 'Black cat furiously typing on a laptop' },
  { file: 'laptop.gif', alt: 'Black cat pawing at a laptop keyboard' },
  { file: 'gamer.gif', alt: 'Tabby cat in headphones gaming' },
  { file: 'glasses.gif', alt: 'Cat in pink glasses typing' },
  { file: 'knife.gif', alt: 'Black cat holding a tiny knife' },
  { file: 'lazy.gif', alt: 'White cat flopped upside down' },
] as const;

export const CAT_MESSAGES = [
  'The cat unplugged the server. Send coffee or he will unplug the moon next.',
  'This cat has read every Wikipedia article. He thinks you are wrong.',
  'No ads. No tracking. One cat. He demands tribute in tuna.',
  'The cat says the encyclopedia is lies. Prove him wrong with Saweria.',
  'This silly little guy runs the whole website. Pay him or he sits on the router.',
  'The cat typed this message with his paws. Send coffee before he types again.',
  'Your free encyclopedia subscription costs one (1) can of tuna per cat.',
  'The cat has infinite wisdom and zero shame. Fund the wisdom.',
  'Cat.exe stopped working. Insert coffee to continue.',
  'Somewhere a cat is deleting your DNS records. You can stop him with Saweria.',
  'This website is held together by cat hair and caffeine. Mostly caffeine.',
  'Wikipedia has 60 million articles. This cat has one brain cell and it is ours.',
  'The cat demands a coffee or he reads the entire article about you out loud.',
  'Warning: cat has discovered the keyboard. Send help. And coffee.',
  'I am not a cat. I am a very serious webmaster. Pay me in tuna.',
  'Knowledge is free. Cat upkeep is not.',
  'The tabby has your search history. He is judging you. Donate to make him stop.',
  'Do not feed the cat after midnight. Feed him via Saweria instead.',
  'The cat has been staring at the router for 4 hours. He knows something.',
  'One coffee = one more day the cat does not unplug the internet.',
  'This is a threat. The cat will swipe every article until you buy him a coffee.',
  'Cat math: 1 coffee = 9 lives = 9 more days online.',
  'The cat has 4 paws and all of them are on the keyboard. Send coffee.',
  'If you do not donate, the cat will read you the article on tax law.',
] as const;

function randInt(n: number): number {
  return Math.floor(Math.random() * n);
}

export function pickCatMessage(seed?: string): string {
  if (seed) {
    let n = 0;
    for (let i = 0; i < seed.length; i++) n = (n + seed.charCodeAt(i)) % CAT_MESSAGES.length;
    return CAT_MESSAGES[n]!;
  }
  return CAT_MESSAGES[randInt(CAT_MESSAGES.length)]!;
}

export function pickCatGif(seed?: string): (typeof CAT_GIFS)[number] {
  if (seed) {
    let n = 0;
    for (let i = 0; i < seed.length; i++) n = (n + seed.charCodeAt(i)) % CAT_GIFS.length;
    return CAT_GIFS[n]!;
  }
  return CAT_GIFS[randInt(CAT_GIFS.length)]!;
}
