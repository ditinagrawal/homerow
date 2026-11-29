/* Practice text (port of words.js). Word groups are hand-picked for this app (grouped by theme, not a standard list). */
const GROUPS = [
  // home-row friendly
  'a as ad add ads all alas ash ask asks dad dads fad fall falls flag flags flash flask gas glad glass had half hall halls has hash lad lads lag lash lass sad sag salad sash shall slash dash gala saga hag jag',
  // around the house
  'bed bath bowl box chair clock cup desk door fork glass hall home house jar key kettle lamp mat mug oven pan plate pot roof room rug shelf sink sofa spoon stair table towel wall window yard',
  // nature
  'air ash bay beach bird bush cliff cloud creek dawn dew dune dust earth fern field fire fog frost grass hill ice lake leaf moon moss mud oak peak pine pond rain reef river rock sand sea seed shore sky snow soil star stone storm stream sun tide tree wave weed wind wood',
  // animals
  'ant bat bear bee calf cat cow crab crow deer dog duck eel elk fish fox frog goat hare hawk hen horse jay kid kiwi lamb lark lion mole moth mouse mule owl ox pig pony quail rat seal sheep slug snail swan tiger toad wasp whale wolf worm yak zebra',
  // food
  'apple bean bread butter cake carrot cheese corn cream date egg fig flour grape ham honey jam juice kale leek lemon lime meal melon milk mint nut oat olive onion pea peach pear pie plum rice salad salt soup sugar tea toast',
  // verbs
  'add ask bake begin bring build buy call carry catch change climb close cook cut dance dig draw dream drink drive drop eat fall feel fill find fix fly fold follow give grow guess hear help hide hold hope jump keep kick kiss know laugh learn leave lift like listen live look love make mean meet mix move need open paint pass pay pick plan plant play pull push put quit rain reach read rest ride ring rise roll run say see seek sell send shake share shine show sing sit skip sleep slide smile speak spend spin stand start stay step stop swim take talk teach tell think throw tie touch try turn type use visit wait wake walk want wash watch wave wear win wish work write',
  // describing words
  'able bold brave brief bright busy calm cheap clean clear close cold cool dark dear deep dry early easy empty even fair fast fine firm flat fresh full glad good grand great green happy hard heavy high hot huge kind large late light little long loud low lucky mild new nice old open plain proud quick quiet rare real red rich ripe rough round safe sharp short shy simple slow small smart soft solid sour still strong sure sweet tall thick thin tidy tiny true warm weak wet whole wide wild wise young',
  // small useful words
  'about after again also always and any are back because been before both but can could did does done down each else ever every few for from get got has have her here him his how if into its just last less let more most much must near never next not now off often once only other our out over own same she should since some soon such than that the their them then there these they this those though through too under until upon very was way well were what when where which while who why will with would yet you your',
  // people, places, time
  'aunt baby boy child city class club coach team crowd family farm father friend girl group guest king queen judge lady man mother nurse park pilot road school shop sister son street town uncle village world day night noon hour minute week month year today morning evening spring summer autumn winter',
  // rarer letters
  'jazz quiz zoo zero zip zone lazy maze size prize fizz buzz fox box mix six wax tax next text exit extra quick quiet quite queen quest quote quilt equal squid jump joy jog jam jar job joke jolly just jewel van vast vote view vivid valve vine vest velvet seven river silver over ever every give',
];

const WORDS = Array.from(new Set(GROUPS.join(' ').split(/\s+/).filter(Boolean)));

const CONTRACTIONS = ["it's", "don't", "can't", "let's", "we're", "you're", "that's", "isn't", "won't", "they're", "she's", "he's", "we'll", "i'd"];

/* Sentences use only letters, spaces, commas and periods. */
const SENTENCES = [
  'Practice a little every day and your hands will learn the way.',
  'Keep your eyes on the screen and trust your fingers.',
  'The quiet lake was still at dawn, and the birds began to sing.',
  'A small boat drifted past the old mill by the river.',
  'Slow and steady hands make clean work.',
  'We packed a lunch, found a shady tree, and read all afternoon.',
  'The kettle hummed while the bread warmed in the oven.',
  'Rain tapped on the window as the city went to sleep.',
  'Every key has a home, and every finger knows the way back.',
  'She planted tomatoes, beans, and a row of bright sunflowers.',
  'The train left the station just as the sun came up.',
  'Good habits grow quietly, one small step at a time.',
  'A fox crossed the frozen field without making a sound.',
  'He fixed the old bike and rode it down the hill.',
  'The market was busy with fresh fruit, warm bread, and loud music.',
  'Look at the words, not at the keys.',
  'Our cat sleeps in a sunny spot near the door.',
  'The wind pushed the clouds across a pale blue sky.',
  'Mistakes are fine. Just keep going and stay relaxed.',
  'Jack quickly moved the heavy boxes into the van.',
  'Bright stars filled the sky over the quiet desert.',
  'Mina wrote a long letter to her friend in Lisbon.',
  'Fresh snow covered the roofs, the roads, and the parked cars.',
  'Zoe found a jazz record in the back of the shop.',
  'Sit up straight, relax your shoulders, and breathe.',
  'The children built a tall tower out of wooden blocks.',
  'A warm cup of tea makes a cold morning feel kind.',
  'Ravi and Ana walked along the beach at sunset.',
  'Each lesson builds on the one before it.',
  'Waves rolled in, one after another, never in a hurry.',
];

const NUMBER_SENTENCES = [
  'There are 7 days in a week and 52 weeks in a year.',
  'The bus comes at 8 and again at 9.',
  'We planted 24 trees and 150 flowers in the park.',
  'Room 404 is on floor 4.',
  'The recipe needs 2 eggs, 3 cups of flour, and 1 cup of milk.',
  'The race is 42 kilometers long.',
  'She scored 98 on the test and 100 on the quiz.',
  'The library has 12000 books and 35 computers.',
  'Turn left after 250 meters, then walk 60 more.',
  'A year has 365 days, or 366 in a leap year.',
];

const PUNCT_SENTENCES = [
  'Wait, is that your dog?',
  "Yes! It's the one I told you about.",
  'She said, "Let\'s go to the park."',
  'Note: the shop closes at noon on Sundays.',
  "It's a well-known fact that cats love boxes.",
  "Can you hear the music? It's coming from next door.",
  '"Don\'t worry," he said, "we\'ll make it."',
  "Here's the plan: pack light, leave early, and have fun.",
  'What a day! The sun, the sea, and the sand.',
  "I can't believe it's already Friday.",
  'Ready? Set? Go!',
  'The sign read: "Keep off the grass."',
  "Who's coming to dinner tonight?",
  'We need three things: patience, practice, and a little rest.',
];

const PARAGRAPHS = [
  'Touch typing is a skill that rewards patience. At first your fingers feel slow and clumsy, and every key seems far away. Then, one day, the words start to flow without you thinking about where each letter lives.',
  'The lighthouse stood at the edge of the cliff, painted white with a band of red near the top. For a hundred years it had guided ships home through fog and storms, and the keeper still climbed its stairs every night.',
  'A good garden starts with good soil. Before you plant anything, dig in some compost, pull out the weeds, and water the ground well. Seeds need warmth, light, and a little care to grow strong.',
  'On Saturday mornings the town square fills with stalls selling apples, cheese, honey, and fresh flowers. Musicians play near the fountain, children chase pigeons, and the smell of coffee drifts over everything.',
  'Speed comes from accuracy, not the other way around. If you rush and make mistakes, you will lose more time fixing them than you saved. Type at a pace where you are almost always right, and the speed will follow.',
  'The night train rolled through quiet valleys and sleeping villages. Inside, a few passengers read by small lamps while others watched the dark hills pass by, waiting for the first gray light of morning.',
];

/* The most common English words, for the typing test (like the "english 200" list typing sites use). */
const COMMON = (
  'the be of and a to in he have it that for they with as not on she at by this we you do but from or which one would all will there say who make when can more if no man out other so what time up go about than into could state only new year some take come these know see use get like then first any work now may such give over think most even find day also after way many must look before great back through long where much should well people down own just because good each those feel seem how high too place little world very still nation hand old life tell write become here show house both between need mean call develop under last right move thing general school never same another begin while number part turn real leave might want point form off child few small since against ask late home interest large person end open public follow during present without again hold govern around possible head consider word program problem however lead system set order eye plan run keep face fact group play stand increase early course change help line'
).split(' ');

const cache = new Map<string, string[]>();
/* Words whose every letter is inside the allowed set. */
function pool(allowed: Set<string>) {
  const key = Array.from(allowed).sort().join('');
  const hit = cache.get(key);
  if (hit) return hit;
  const out = WORDS.filter((w) => {
    for (const ch of w) if (!allowed.has(ch)) return false;
    return true;
  });
  cache.set(key, out);
  return out;
}

export const words = { WORDS, COMMON, CONTRACTIONS, SENTENCES, NUMBER_SENTENCES, PUNCT_SENTENCES, PARAGRAPHS, pool };
export type SentenceBank = 'SENTENCES' | 'NUMBER_SENTENCES' | 'PUNCT_SENTENCES';
