/* Theory chapters (port of theory-content.js). Each has slides (an animated visual + reading) and a quiz you must
   get fully right. visual: { type, ...options } is played by lib/anim.ts. body is trusted HTML written here. */

import { info, moveFor } from '../lib/keyboard';

export interface Slide { title: string; visual: { type: string; [k: string]: unknown } | null; icon?: string; body: string }
export interface Question { q: string; options: string[]; answer: number; why: string }
export interface Chapter { blurb: string; slides: Slide[]; quiz: Question[] }

const dd = (dos: string[], donts: string[]) => `
  <div class="dd">
    <div class="dd-col dd-do"><h4>Do</h4><ul>${dos.map((x: string) => `<li>${x}</li>`).join('')}</ul></div>
    <div class="dd-col dd-dont"><h4>Don't</h4><ul>${donts.map((x: string) => `<li>${x}</li>`).join('')}</ul></div>
  </div>`;
const pc = (pros: string[], cons: string[]) => `
  <div class="dd">
    <div class="dd-col dd-do"><h4>Pros</h4><ul>${pros.map((x: string) => `<li>${x}</li>`).join('')}</ul></div>
    <div class="dd-col dd-dont dd-con"><h4>Cons (honestly)</h4><ul>${cons.map((x: string) => `<li>${x}</li>`).join('')}</ul></div>
  </div>`;
const tip = (t: string) => `<p class="tip-box"><b>Tip</b> ${t}</p>`;
const kn = (k: string) => (k === ';' ? ';' : k.toUpperCase());
/* Key · finger · movement, straight from the keyboard model (so the text always matches the animations). */
const keyTable = (keys: string[]) => `
  <table class="ktab"><thead><tr><th>Key</th><th>Finger</th><th>Movement</th></tr></thead><tbody>${keys.map((k) => {
    const m = moveFor(k);
    return `<tr><td><kbd>${kn(k)}</kbd></td><td>${info(k).fingerName.replace(' finger', '')}</td><td>${m ? m.text : 'rests here'}</td></tr>`;
  }).join('')}</tbody></table>`;

export const theory: Record<string, Chapter> = {
  welcome: {
    blurb: 'What touch typing is, why it is worth the effort, and how this course gets you there.',
    slides: [
      {
        title: 'Two ways to type',
        visual: { type: 'compare' },
        body: `<p>Most people learn to type by <b>hunting and pecking</b>: eyes on the keyboard, one or two fingers jumping from key to key. It works, but it usually stalls at a modest speed, and your eyes spend half their time looking down instead of at your work.</p>
               <p><b>Touch typing</b> gives each of your ten fingers its own small group of keys. Your hands stay in one place, your fingers make short trips, and your eyes never leave the screen.</p>`,
      },
      {
        title: 'Why it is worth it',
        visual: null,
        icon: 'bolt',
        body: pc(
          ['Faster: short, practised finger trips instead of hunting', 'Your eyes stay on the screen, so you catch mistakes as they happen', 'Less neck strain from looking up and down hundreds of times an hour', 'Your mind is free to think about <i>what</i> you write, not <i>where</i> the keys are'],
          ['You will feel <b>slower</b> for the first week or two. That is normal and it passes', 'It needs a little practice every day; 10 to 20 minutes is enough', 'Old habits pull you back. Using the right finger matters more than speed'],
        ),
      },
      {
        title: 'How this course works',
        visual: { type: 'path' },
        body: `<p>Every new pair of keys is a <b>stage</b>. You learn it in steps that get harder:</p>
               <ul class="steps">
                 <li><span class="lvl lvl--theory">Theory</span> a short chapter like this one</li>
                 <li><span class="lvl lvl--basic">Basic</span> only the new keys, repeated until they feel easy</li>
                 <li><span class="lvl lvl--medium">Medium</span> the new keys mixed with every key you already know</li>
                 <li><span class="lvl lvl--hard">Hard</span> a random twist every attempt: hold an <b>anchor key</b>, outrun a <b>pacer</b>, type through <b>fog</b>, or <b>one slip</b> and it's over</li>
                 <li><span class="lvl lvl--gate">Test game</span> a game you must win to move on</li>
                 <li><span class="lvl lvl--final">Final</span> no keyboard on screen, and 3 mistakes ends the run</li>
               </ul>
               <p>Basic, Medium and Hard need <b>2 clean runs</b>: runs that hit the accuracy and speed bar. After the Final, those keys are yours.</p>
               <p>Already know some keys? Every Final is open from the start. Pass one and everything before it counts as done. Lessons also lean on the keys you miss most, so no two learners get the same practice.</p>`,
      },
      {
        title: 'House rules',
        visual: null,
        icon: 'check',
        body: dd(
          ['Practise a little every day', 'Keep your eyes on the screen', 'Use the correct finger, even when it feels slower', 'Aim for accuracy; speed follows on its own'],
          ['Look down at the keyboard', 'Use the "wrong" finger just this once', 'Rush to finish a lesson', 'Keep typing through pain or tiredness'],
        ),
      },
    ],
    quiz: [
      { q: 'While you are learning, what should you focus on first?', options: ['Speed', 'Accuracy', 'Using your two strongest fingers', 'Looking at the keys so you never miss'], answer: 1, why: 'Speed is built on accuracy. Fixing mistakes costs more time than typing a little slower.' },
      { q: 'You feel slower than before after your first week. What does that mean?', options: ['Touch typing is not for you', 'It is normal; it passes with practice', 'You should go back to two fingers'], answer: 1, why: 'Almost everyone dips at first while the new habits replace the old ones. Keep going.' },
      { q: 'How many clean runs does a Basic lesson need before the next lesson opens?', options: ['1', '2', '5'], answer: 1, why: 'Two clean runs on fresh text proves it was not luck.' },
    ],
  },

  posture: {
    blurb: 'How to sit so you can type fast for hours without aches.',
    slides: [
      {
        title: 'Good posture vs. bad',
        visual: { type: 'posture' },
        body: `<p>Watch the difference. Good posture is not about sitting stiffly. It is about keeping every joint in a relaxed, neutral position so nothing has to strain.</p>
               <ul>
                 <li><b>Feet</b> flat on the floor, knees at about a right angle</li>
                 <li><b>Back</b> upright and supported by the chair; shoulders relaxed, not raised</li>
                 <li><b>Elbows</b> close to your sides, bent about 90°</li>
                 <li><b>Screen</b> about an arm's length away, top edge at or a little below eye level</li>
               </ul>`,
      },
      {
        title: 'Wrists: straight and floating',
        visual: { type: 'wrist' },
        body: `<p>Your wrists should be <b>straight</b> and should <b>hover</b> slightly above the keyboard while you type. Your fingers come down onto the keys from above, curved like you are holding a small ball.</p>
               <p>Resting your wrists on the desk edge and bending your hands upward squeezes the inside of your wrist. Over months, that is how aches start.</p>`,
      },
      {
        title: 'Checklist',
        visual: null,
        icon: 'check',
        body: dd(
          ['Sit back in the chair, feet flat', 'Keep shoulders loose and elbows by your sides', 'Float your wrists, keep them straight', 'Raise or lower the chair until your forearms are level'],
          ['Hunch toward the screen', 'Rest your wrists on a hard edge while typing', 'Bend your hands up or sideways', 'Cross your legs or tuck your feet under the chair'],
        ),
      },
    ],
    quiz: [
      { q: 'Where should your wrists be while you type?', options: ['Resting on the desk edge', 'Straight, hovering slightly', 'Bent upward toward the keys'], answer: 1, why: 'Straight, floating wrists keep pressure off the inside of the wrist.' },
      { q: 'The top of your screen should be about…', options: ['At or slightly below eye level', 'Well above eye level', 'Level with the desk'], answer: 0, why: 'Then you look slightly down at the text without tipping your head.' },
      { q: 'Your elbows should be bent at roughly…', options: ['45°', '90°', '150°'], answer: 1, why: 'Around a right angle, close to your sides, with forearms level.' },
    ],
  },

  homerow: {
    blurb: 'The home row is where your fingers rest and return. Everything starts here.',
    slides: [
      {
        title: 'Finding home',
        visual: { type: 'homeRow' },
        body: `<p>Your fingers rest on the middle row of letters, the <b>home row</b>:</p>
               <ul>
                 <li>Left hand: <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> <kbd>F</kbd>, pinky to index</li>
                 <li>Right hand: <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd> <kbd>;</kbd>, index to pinky</li>
                 <li>Both thumbs rest lightly on the space bar</li>
               </ul>
               <p>Each finger has a colour in this course. The keyboard and hand guide in every lesson use the same colours.</p>`,
      },
      {
        title: 'Feel the bumps',
        visual: { type: 'homeRow', bumps: true },
        body: `<p>Run your index fingers over <kbd>F</kbd> and <kbd>J</kbd> on your own keyboard. Feel the small ridges? They are there so you can <b>find home without looking</b>.</p>
               ${tip('Before every lesson, close your eyes, lift your hands, and land them back on home row by feel. Do it three times.')}`,
      },
      {
        title: 'Light, curved fingers',
        visual: { type: 'reach', keys: ['f', 'j', 'f', 'j'] },
        body: dd(
          ['Curve your fingers, like holding a small ball', 'Tap keys lightly and let go', 'Move only the finger that types', 'Come back to home row after every key'],
          ['Flatten your fingers on the keys', 'Pound the keys hard', 'Move your whole hand around', 'Let your hands drift off home row'],
        ),
      },
    ],
    quiz: [
      { q: 'Which keys have the little bumps?', options: ['A and ;', 'F and J', 'D and K', 'G and H'], answer: 1, why: 'F and J. Your index fingers live there.' },
      { q: 'Where do your thumbs rest?', options: ['On the space bar', 'On the Shift keys', 'On the desk'], answer: 0, why: 'Thumbs rest lightly on the space bar; usually the right thumb presses it.' },
      { q: 'Which finger types ; ?', options: ['Right ring finger', 'Right pinky', 'Left pinky'], answer: 1, why: 'The right pinky rests on ;, just like the left pinky rests on A.' },
    ],
  },

  eyes: {
    blurb: 'The single biggest habit to break: looking down.',
    slides: [
      {
        title: 'Eyes up, always',
        visual: { type: 'eyes' },
        body: `<p>Every time you glance at the keyboard you pay twice: once to look down, and again to find your place in the text when you look back up.</p>
               <p>With your eyes on the screen you see every letter appear, so you notice a mistake the moment you make it.</p>`,
      },
      {
        title: 'When you forget where a key is',
        visual: null,
        icon: 'keyboard',
        body: `<p>You <i>will</i> forget keys at first. That is the moment that builds the habit, so handle it the right way:</p>
               <ol>
                 <li>Stop. Don't look down.</li>
                 <li>Check the <b>on-screen keyboard</b> and <b>hand guide</b> in the lesson. They always show the next key and finger.</li>
                 <li>Feel for the bumps on <kbd>F</kbd> and <kbd>J</kbd> to make sure you are still on home row.</li>
                 <li>Press the key slowly with the right finger.</li>
               </ol>
               ${tip('If you keep peeking, drape a light cloth over your hands for a few sessions. It feels silly and it works.')}`,
      },
    ],
    quiz: [
      { q: 'You forget where K is. What should you do?', options: ['Glance down quickly', 'Check the on-screen keyboard and hand guide', 'Press it with whichever finger is closest'], answer: 1, why: 'The on-screen guide teaches the habit; looking down undoes it.' },
      { q: 'Why is looking at the keys a problem?', options: ['You lose your place in the text and miss mistakes', 'It is not a problem once you are fast'], answer: 0, why: 'Your eyes can only be in one place. Keep them on the words.' },
    ],
  },

  accuracy: {
    blurb: 'Why slow and clean beats fast and sloppy, and how speed is measured.',
    slides: [
      {
        title: 'The tortoise wins',
        visual: { type: 'accuracy' },
        body: `<p>Rushing feels fast, but every mistake costs a stop, a correction and a restart. A steady typist with almost no mistakes usually finishes first.</p>
               <p>In this course a mistake also does not count as progress: you have to type the right key before you can move on.</p>`,
      },
      {
        title: 'What the numbers mean',
        visual: null,
        icon: 'bolt',
        body: `<ul>
                 <li><b>WPM</b> (words per minute): every <b>5 characters</b>, spaces included, count as one word. So 60 wpm is 300 characters a minute.</li>
                 <li><b>Accuracy</b>: correct key presses divided by all key presses. 96% means about one slip in every 25 keys.</li>
               </ul>
               <p>Each lesson shows its bar before you start, for example <i>96%+ accuracy · 10+ wpm</i>. Miss either one and the run doesn't count.</p>`,
      },
      {
        title: 'Practise like a pro',
        visual: null,
        icon: 'check',
        body: dd(
          ['Type at the speed where you are almost always right', 'Keep an even rhythm, like a metronome', 'Slow down the moment accuracy slips below the bar'],
          ['Burst through easy words and stall on hard ones', 'Guess and hope', 'Chase a speed you cannot keep clean'],
        ),
      },
    ],
    quiz: [
      { q: 'For WPM, one "word" is…', options: ['Any real word', '5 characters, spaces included', '10 characters'], answer: 1, why: 'Standard WPM counts every 5 characters as a word, so long and short words are fair.' },
      { q: 'Your accuracy is 90% and the lesson needs 96%. Best move?', options: ['Type faster to finish sooner', 'Slow down until you are clean', 'Skip the lesson'], answer: 1, why: 'The bar is accuracy first. Slow down, get clean, then speed up.' },
    ],
  },

  reach: {
    blurb: 'Your first reach away from home, and the rule for every key after it.',
    slides: [
      {
        title: 'One finger travels, the rest stay',
        visual: { type: 'reach', keys: ['g', 'h', 'g', 'h'] },
        body: `<p>Your index fingers each cover <b>two columns</b>. The left index reaches right from <kbd>F</kbd> to <kbd>G</kbd>; the right index reaches left from <kbd>J</kbd> to <kbd>H</kbd>.</p>
               <p>Only the typing finger moves. The others stay resting on home row, so you never lose your place.</p>`,
      },
      {
        title: 'Always come home',
        visual: null,
        icon: 'refresh',
        body: dd(
          ['Reach, tap, and return to home row', 'Keep the other fingers anchored', 'Make the reach small and direct'],
          ['Leave the finger hovering over G or H', 'Lift your whole hand to reach', 'Use the middle finger for G or H'],
        ),
      },
    ],
    quiz: [
      { q: 'After typing G, your left index finger should…', options: ['Stay on G', 'Go back to F', 'Move to H'], answer: 1, why: 'Every reach ends back on home row.' },
      { q: 'Which finger types H?', options: ['Right index', 'Left index', 'Right middle'], answer: 0, why: 'H belongs to the right index finger, one key left of J.' },
    ],
  },

  toprow: {
    blurb: 'Reaching up to the top row without losing home.',
    slides: [
      {
        title: 'Each finger reaches up',
        visual: { type: 'reach', keys: ['e', 'i', 'r', 'u', 'w', 'o', 't', 'y', 'q', 'p'] },
        body: `<p>Every finger reaches straight up from its home key, slightly to the left: <kbd>D</kbd> → <kbd>E</kbd>, <kbd>K</kbd> → <kbd>I</kbd>, <kbd>F</kbd> → <kbd>R</kbd>, <kbd>J</kbd> → <kbd>U</kbd>.</p>
               <p>The index fingers also own <kbd>T</kbd> and <kbd>Y</kbd>, a longer diagonal reach toward the middle.</p>`,
      },
      {
        title: 'Columns lean left',
        visual: { type: 'zones', rows: [1, 2] },
        body: `<p>Keyboard rows are staggered, so each finger's column slants <b>up and to the left</b>. Learn the column, not the individual key, and the top row comes quickly.</p>
               ${tip('Say the finger out loud for a few minutes: "D, E, D, E". It sounds odd but it locks the column in.')}`,
      },
      {
        title: 'Light fingers: lift, reach, tap, return',
        visual: null,
        icon: 'bolt',
        body: `<p>If <kbd>D</kbd> fires when you aim for <kbd>E</kbd>, your finger is pushing off the home key instead of lifting. Fingers <b>hover</b> over the home row; they don't rest their weight on it.</p>
               ${dd(['Lift the finger a little, then move it', 'Move only the finger that types', 'Tap lightly and come straight back home', 'Keep the other fingers hovering in place'], ['Press down on home keys while you wait', 'Slide the finger up the key', 'Move your whole hand to reach', 'Look down to check'])}
               ${tip('Every top-row test is <b>Lava Row</b>: the home row is lava, and any home key you press, even by accident, burns a heart.')}`,
      },
    ],
    quiz: [
      { q: 'Which finger types R?', options: ['Left index', 'Left middle', 'Right index'], answer: 0, why: 'R is straight up from F.' },
      { q: 'Which finger types O?', options: ['Right middle', 'Right ring', 'Right pinky'], answer: 1, why: 'O is above L, the right ring finger.' },
      { q: 'Finger columns on a keyboard slant…', options: ['Up and to the left', 'Straight up', 'Up and to the right'], answer: 0, why: 'The rows are staggered, so each column leans left as it goes up.' },
      { q: 'You aim for E and D gets typed too. What is going wrong?', options: ['Your finger pushes off D instead of lifting first', 'E is the wrong finger', 'You are typing too slowly'], answer: 0, why: 'Hover, lift, then reach. A finger resting its weight on the home key presses it on the way up.' },
    ],
  },

  bottomrow: {
    blurb: 'The one movement behind every bottom-row key: your hand stays still and one finger curls in.',
    slides: [
      {
        title: 'Curl in, don\'t slide',
        visual: { type: 'curl', finger: 'index', f: 'li', label: 'Left index', keys: { top: 'R', home: 'F', bottom: 'V' } },
        body: `<p>Here is the whole secret of the bottom row: <b>your hand doesn't move</b>. All eight fingers stay on the home row, and only the finger that types <b>curls in</b>, pulling its tip back toward your palm. It taps the key and uncurls straight back home.</p>
               <p>The top row was the opposite movement: the finger <b>stretched out</b>. Out for the top row, in for the bottom row. Same finger, same column.</p>
               <p>So no, you don't slide your hand down, and you don't place your fingers on the bottom row. Fingers live on the home row, and one at a time they visit the bottom row and come back.</p>
               ${tip('Try it now without pressing anything: rest on home, curl your left index in until it touches V, then uncurl back onto the F bump. Your palm should not move at all.')}`,
      },
      {
        title: 'Where every key is',
        visual: { type: 'bottomMap' },
        body: `<p>Keyboard rows are staggered. On the top row each key sat a little to the <b>left</b> of its home key. On the bottom row each key sits <b>half a key to the right</b>. A handy landmark: every bottom key sits <b>under a gap</b> in the home row (V under the gap between F and G).</p>
               <p>Two keys break the pattern. <b>N</b> leans half a key to the <b>left</b> of J, and <b>B</b> is a long reach, a key and a half right of F.</p>
               ${keyTable(['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'])}`,
      },
      {
        title: 'Lift, curl, tap, come home',
        visual: { type: 'keyReach', keys: [], only: 'mistakes', mistakes: [{ kind: 'slide', key: 'v' }, { kind: 'pushoff', key: 'c' }] },
        body: `<ol>
                 <li><b>Lift</b> the finger a hair, so it isn't pressing its home key. (If C types "dc", this step is missing.)</li>
                 <li><b>Curl</b> it in toward the key. Only that finger moves.</li>
                 <li><b>Tap</b> lightly with the fingertip and let go at once.</li>
                 <li><b>Come home</b>: uncurl back to the home key. Your index fingers can check the bumps on F and J.</li>
               </ol>
               ${dd(['Keep your palm and wrist still and floating', 'Let the other fingers rest lightly on their home keys', 'Go slowly: for most people the bottom row is the least practised row'], ['Pull the whole hand toward you', 'Rest your wrist on the desk and pivot from it', 'Leave the finger curled on the bottom row after the tap', 'Look down to find the key'])}
               <p>For the two long reaches (B and Z) a small tilt of the hand is fine, as long as the other fingers stay over their home keys.</p>`,
      },
      {
        title: 'Right finger, every time',
        visual: { type: 'zones', rows: [2, 3] },
        body: `<p>Most bottom-row trouble is a neighbour finger stealing a key. Watch for these:</p>
               <ul>
                 <li><b>B is a left-hand key.</b> It is just as far from J as from F, so the right index loves to steal it.</li>
                 <li><b>C is the middle finger</b>, not the index. C sits exactly between D and F, so the index is just as close.</li>
                 <li><b>X is the ring finger</b> and <b>Z the pinky</b>. Weak fingers want help from their neighbours. Give them time instead.</li>
                 <li><b>Comma is the right middle finger, period the right ring finger.</b> You'll type them in every sentence, so get them right now.</li>
               </ul>
               ${tip('In every lesson the hint under the text spells out the move for the next key, for example <i>curl down from F, half a key to the right</i>.')}`,
      },
    ],
    quiz: [
      { q: 'To type V, what moves?', options: ['The whole left hand slides down a row', 'Only the left index curls in; the other fingers stay on home', 'The left index and middle finger together'], answer: 1, why: 'The hand stays put. One finger curls in, taps, and uncurls back to F.' },
      { q: 'Compared with its home key, a bottom-row key is usually…', options: ['Straight below it', 'Half a key to the right', 'Half a key to the left'], answer: 1, why: 'Rows are staggered, so bottom keys sit half a key right, under a gap in the home row. N is the exception: half a key left of J.' },
      { q: 'Which finger types B?', options: ['Right index', 'Left index', 'Left middle'], answer: 1, why: 'B is a left-hand key: the left index reaches a key and a half right of F.' },
      { q: 'You aim for C and get "dc". What went wrong?', options: ['You pushed off D instead of lifting first', 'C is the index finger\'s key', 'You typed too slowly'], answer: 0, why: 'Lift the finger a hair before you curl, so the home key isn\'t pressed on the way.' },
    ],
  },

  keysVM: {
    blurb: 'Both index fingers curl down: F to V, J to M. The movement, the landmarks and the usual mistakes.',
    slides: [
      {
        title: 'Where V and M are',
        visual: { type: 'keyReach', keys: ['v', 'm'], only: 'moves' },
        body: `<p><kbd>V</kbd> belongs to your <b>left index finger</b>. From <kbd>F</kbd>, curl down and half a key to the right. V sits under the gap between F and G.</p>
               <p><kbd>M</kbd> belongs to your <b>right index finger</b>. From <kbd>J</kbd>, curl down and half a key to the right. M sits under the gap between J and K.</p>
               <p>While an index finger travels, the rest of that hand stays exactly where it is: A S D (or K L ;) stay on their keys, and your thumbs stay over the space bar.</p>
               ${keyTable(['v', 'm'])}`,
      },
      {
        title: 'The movement',
        visual: { type: 'curl', finger: 'index', f: 'li', label: 'Left index', keys: { top: 'R', home: 'F', bottom: 'V' } },
        body: `<p>Watch the knuckle (the dot): it never moves. The finger <b>bends</b> and the tip pulls in toward your palm until it lands on V. Then it straightens back onto the F bump. M is the same movement with the right index from J.</p>
               <p>The reach is short: about one key toward you. If you feel your whole hand moving, the movement is too big.</p>`,
      },
      {
        title: 'Common mistakes',
        visual: { type: 'keyReach', keys: ['v', 'm'], only: 'mistakes', mistakes: [{ kind: 'slide', key: 'v' }, { kind: 'key', key: 'm', wrong: 'n' }, { kind: 'finger', key: 'm', wrong: 'rm' }] },
        body: dd(
          ['Keep A S D resting while V is typed', 'Aim M half a key right of J, toward K', 'Come back to the bumps after every key'],
          ['Pull the whole left hand back to reach V', 'Land on N: that is half a key the other way, toward H', 'Type M with the middle finger. M sits between J and K, but it is the index finger\'s key; the middle finger owns the comma'],
        ),
      },
      {
        title: 'Practise it before the lesson',
        visual: null,
        icon: 'keyboard',
        body: `<ol>
                 <li>Rest on the home row, eyes on the screen.</li>
                 <li>Without pressing, curl your left index to V and back to F five times. Feel the edge of the key under your fingertip.</li>
                 <li>Same with the right index: J to M and back, five times.</li>
                 <li>Now press, slowly: <code>fvf jmj fvf jmj</code>, landing on the bumps each time.</li>
               </ol>
               ${tip('After every V or M your index finger should land back on its bump. If it lands next to the bump, the curl drifted sideways.')}`,
      },
    ],
    quiz: [
      { q: 'From F, which way is V?', options: ['Straight down', 'Down and half a key to the right', 'Down and half a key to the left'], answer: 1, why: 'Bottom-row keys sit half a key right of their home key. V is under the gap between F and G.' },
      { q: 'To type M, what moves?', options: ['Only the right index finger', 'The right middle finger', 'The whole right hand, down a row'], answer: 0, why: 'M is the right index finger\'s key. The rest of the hand stays on K L ;.' },
      { q: 'You reach for M and get N. What happened?', options: ['You curled down-left; M is down and to the right of J', 'You used the wrong hand', 'You pressed too hard'], answer: 0, why: 'From J, N is half a key left and M half a key right.' },
    ],
  },

  keysCComma: {
    blurb: 'The middle fingers curl down: D to C, K to comma. Keep the index fingers out of it.',
    slides: [
      {
        title: 'Where C and comma are',
        visual: { type: 'keyReach', keys: ['c', ','], only: 'moves' },
        body: `<p><kbd>C</kbd> belongs to your <b>left middle finger</b>. From <kbd>D</kbd>, curl down and half a key to the right, under the gap between D and F.</p>
               <p><kbd>,</kbd> (comma) belongs to your <b>right middle finger</b>. From <kbd>K</kbd>, curl down and half a key to the right, under the gap between K and L.</p>
               <p>Your index fingers stay on F and J the whole time.</p>
               ${keyTable(['c', ','])}`,
      },
      {
        title: 'The movement',
        visual: { type: 'curl', finger: 'middle', f: 'lm', label: 'Left middle', keys: { top: 'E', home: 'D', bottom: 'C' } },
        body: `<p>Same curl as V and M, now with the middle finger: the knuckle stays still, the finger bends, the tip pulls in onto C, and it uncurls back to D.</p>
               <p>C sits exactly between D and F, so your index finger is just as close to it as your middle finger. That is why the index so often steals C. Keep the index parked on its bump while the middle finger works.</p>`,
      },
      {
        title: 'Common mistakes',
        visual: { type: 'keyReach', keys: ['c', ','], only: 'mistakes', mistakes: [{ kind: 'finger', key: 'c', wrong: 'li' }, { kind: 'pushoff', key: ',' }] },
        body: dd(
          ['Feel the F bump under your index while you type C', 'Lift a hair off K before reaching for the comma', 'Type the comma straight after the word, then a space: <code>yes, no</code>'],
          ['Let the index finger take C', 'Press K on the way down (you get "k,")', 'Put a space before a comma'],
        ),
      },
      {
        title: 'Practise it before the lesson',
        visual: null,
        icon: 'keyboard',
        body: `<ol>
                 <li>Without pressing, curl your left middle finger to C and back to D five times. Check that your index never leaves F.</li>
                 <li>Right middle finger: K to comma and back, five times.</li>
                 <li>Now press, slowly: <code>dcd k,k dcd k,k</code>.</li>
               </ol>
               ${tip('The comma appears in almost every sentence you will ever type. Ten careful minutes here pay off for years.')}`,
      },
    ],
    quiz: [
      { q: 'Which finger types C?', options: ['Left index', 'Left middle', 'Left ring'], answer: 1, why: 'C is the left middle finger\'s key, down and half a key right of D.' },
      { q: 'Why does the index finger often steal C?', options: ['C sits exactly between D and F, so the index is just as close', 'C is on the right hand', 'The index is the strongest finger, so it should'], answer: 0, why: 'Being close doesn\'t make it the index\'s key. The middle finger owns the column E D C.' },
      { q: 'You type a comma and "k," appears. What went wrong?', options: ['You pushed off K instead of lifting first', 'The comma is the ring finger\'s key', 'You need Shift for the comma'], answer: 0, why: 'Lift the finger a hair, then curl. No weight on the home key.' },
    ],
  },

  keysXPeriod: {
    blurb: 'The ring fingers curl down: S to X, L to period. The least independent fingers need the most patience.',
    slides: [
      {
        title: 'Where X and period are',
        visual: { type: 'keyReach', keys: ['x', '.'], only: 'moves' },
        body: `<p><kbd>X</kbd> belongs to your <b>left ring finger</b>. From <kbd>S</kbd>, curl down and half a key to the right, under the gap between S and D.</p>
               <p><kbd>.</kbd> (period) belongs to your <b>right ring finger</b>. From <kbd>L</kbd>, curl down and half a key to the right, under the gap between L and ;.</p>
               ${keyTable(['x', '.'])}`,
      },
      {
        title: 'The movement',
        visual: { type: 'curl', finger: 'ring', f: 'lr', label: 'Left ring', keys: { top: 'W', home: 'S', bottom: 'X' } },
        body: `<p>The ring finger is the least independent finger: tendons link it to its neighbours, so the middle finger and pinky like to come along. That is normal. Let them twitch if they must, but they shouldn't press anything or leave their keys.</p>
               <p>Make the curl slowly and deliberately at first. It gets lighter with practice.</p>`,
      },
      {
        title: 'Common mistakes',
        visual: { type: 'keyReach', keys: ['x', '.'], only: 'mistakes', mistakes: [{ kind: 'finger', key: 'x', wrong: 'lm' }, { kind: 'finger', key: '.', wrong: 'rm' }] },
        body: dd(
          ['Keep the middle finger on D (or K) while the ring finger curls', 'Go slower on X and period than on other keys, at first', 'Type the period straight after the word, then a space'],
          ['Let the middle finger take X or the period', 'Mix up comma (middle finger) and period (ring finger)', 'Drop the wrist to help the ring finger reach'],
        ),
      },
      {
        title: 'Practise it before the lesson',
        visual: null,
        icon: 'keyboard',
        body: `<ol>
                 <li>Without pressing, curl your left ring finger to X and back to S five times. Your middle finger stays on D.</li>
                 <li>Right ring finger: L to period and back, five times.</li>
                 <li>Then press, slowly: <code>sxs l.l sxs l.l</code>, and a comma/period pair: <code>k,k l.l</code>.</li>
               </ol>
               ${tip('Comma and period sit side by side, one finger apart: comma is the middle finger, period the ring finger.')}`,
      },
    ],
    quiz: [
      { q: 'Which finger types the period?', options: ['Right middle', 'Right ring', 'Right pinky'], answer: 1, why: 'The period is the right ring finger\'s key, down and half a key right of L.' },
      { q: 'Your middle finger moves a little when your ring finger reaches for X. Is that a problem?', options: ['No, as long as it doesn\'t press anything or leave D', 'Yes, it means you are using the wrong finger', 'Yes, let the middle finger type X instead'], answer: 0, why: 'The ring finger is linked to its neighbours. A twitch is fine; pressing or leaving home is not.' },
      { q: 'From S, which way is X?', options: ['Down and half a key to the right', 'Straight down', 'Down and to the left'], answer: 0, why: 'Like every bottom key except N: half a key right, under the gap between S and D.' },
    ],
  },

  keysBN: {
    blurb: 'The index fingers again: F to B is the longest bottom reach, and J to N is the only one that leans left.',
    slides: [
      {
        title: 'Where B and N are',
        visual: { type: 'keyReach', keys: ['b', 'n'], only: 'moves' },
        body: `<p><kbd>B</kbd> belongs to your <b>left index finger</b>. From <kbd>F</kbd>, curl down and a key and a half to the right, under the gap between G and H. It is the longest reach on the bottom row.</p>
               <p><kbd>N</kbd> belongs to your <b>right index finger</b>. From <kbd>J</kbd>, curl down and half a key to the <b>left</b>, under the gap between H and J. It is the only bottom key that leans left.</p>
               ${keyTable(['b', 'n'])}`,
      },
      {
        title: 'The movement',
        visual: { type: 'curl', finger: 'index', f: 'li', label: 'Left index', swing: 'toward the middle of the keyboard', keys: { top: 'T', home: 'F', bottom: 'B' } },
        body: `<p>B is the same curl as V plus a swing toward the middle. Because it is long, a small tilt of the hand is fine, but A S D stay over their keys and the finger comes straight back to the F bump.</p>
               <p>N is a short curl down and slightly toward the middle. Both index fingers end up pointing at the centre of the keyboard, where B and N sit side by side, one for each hand.</p>`,
      },
      {
        title: 'Common mistakes',
        visual: { type: 'keyReach', keys: ['b', 'n'], only: 'mistakes', mistakes: [{ kind: 'finger', key: 'b', wrong: 'ri' }, { kind: 'key', key: 'n', wrong: 'm' }, { kind: 'key', key: 'b', wrong: 'v' }] },
        body: dd(
          ['Type B with the left index, always', 'Remember: from J, N is left and M is right', 'Reach the full key and a half for B'],
          ['Let the right index take B because it\'s just as close', 'Land on M when you mean N', 'Stop short on V when you mean B'],
        ),
      },
      {
        title: 'Practise it before the lesson',
        visual: null,
        icon: 'keyboard',
        body: `<ol>
                 <li>Without pressing, swing your left index from F to B and back five times. The right hand stays still on J K L ;.</li>
                 <li>Right index: J to N and back, five times.</li>
                 <li>Then sort the neighbours, slowly: <code>fvf fbf jmj jnj</code>, and across the middle: <code>bn nb</code>.</li>
               </ol>
               ${tip('If B and N feel backwards, say the hands as you type: "left B, right N".')}`,
      },
    ],
    quiz: [
      { q: 'Which finger types B?', options: ['Right index', 'Left index', 'Either index, whichever is closer'], answer: 1, why: 'B is a left-hand key. It is about as far from J as from F, which is exactly why the rule matters.' },
      { q: 'From J, which way is N?', options: ['Down and half a key to the left', 'Down and half a key to the right', 'Straight down'], answer: 0, why: 'N is the only bottom key that leans left. M is down and to the right.' },
      { q: 'B is a long reach. Your hand tilts a little to get there. Is that okay?', options: ['Yes, if the other fingers stay over home and the index comes back to F', 'No, the hand must never move', 'Yes, and let the other fingers drift too'], answer: 0, why: 'A small tilt for a long reach is fine. Losing home is not.' },
    ],
  },

  keysZSlash: {
    blurb: 'The pinkies curl down: A to Z, ; to slash. Small, careful movements for the weakest fingers.',
    slides: [
      {
        title: 'Where Z and slash are',
        visual: { type: 'keyReach', keys: ['z', '/'], only: 'moves' },
        body: `<p><kbd>Z</kbd> belongs to your <b>left pinky</b>. From <kbd>A</kbd>, curl down and half a key to the right, under the gap between A and S. Left Shift is the same pinky's other job, down and to the <b>left</b>.</p>
               <p><kbd>/</kbd> (slash) belongs to your <b>right pinky</b>. From <kbd>;</kbd>, curl down and half a key to the right. Right Shift is just beyond it, further right. With Shift, the same key types <kbd>?</kbd>.</p>
               ${keyTable(['z', '/'])}`,
      },
      {
        title: 'The movement',
        visual: { type: 'curl', finger: 'pinky', f: 'lp', label: 'Left pinky', keys: { top: 'Q', home: 'A', bottom: 'Z' } },
        body: `<p>The pinky is short, so its curl is small. Keep the finger curved, curl it in onto Z, and come straight back to A. A slight tilt of the hand is fine; dropping your wrist onto the desk is not.</p>
               <p>Your ring finger stays on S (and on L for the slash). It will want to help. Don't let it.</p>`,
      },
      {
        title: 'Common mistakes',
        visual: { type: 'keyReach', keys: ['z', '/'], only: 'mistakes', mistakes: [{ kind: 'finger', key: 'z', wrong: 'lr' }, { kind: 'slide', key: 'z' }, { kind: 'key', key: '/', wrong: 'ShiftRight' }] },
        body: dd(
          ['Use the pinky for Z, even though it is slower at first', 'Keep the wrist floating', 'Stop on slash; Right Shift is one key further'],
          ['Let the ring finger take Z', 'Slide the whole hand down to reach Z', 'Overshoot the slash onto Right Shift'],
        ),
      },
      {
        title: 'Practise it before the lesson',
        visual: null,
        icon: 'keyboard',
        body: `<ol>
                 <li>Without pressing, curl your left pinky to Z and back to A five times. The ring finger stays on S.</li>
                 <li>Right pinky: ; to slash and back, five times.</li>
                 <li>Then press, slowly: <code>aza ;/; aza ;/;</code>.</li>
               </ol>
               ${tip('Z is rare in English, so it gets little practice in real text. Give it extra attention now and it won\'t slow you down later.')}`,
      },
    ],
    quiz: [
      { q: 'Which finger types Z?', options: ['Left ring', 'Left pinky', 'Left middle'], answer: 1, why: 'Z is the left pinky\'s key, down and half a key right of A.' },
      { q: 'From A, which way is Left Shift?', options: ['Down and to the left', 'Down and to the right', 'Up'], answer: 0, why: 'Z is down and right, Shift is down and left. Same pinky, opposite directions.' },
      { q: 'What does Shift + slash type?', options: ['?', '!', ':'], answer: 0, why: 'The question mark lives on the slash key.' },
    ],
  },

  shift: {
    blurb: 'Capital letters, the clean way.',
    slides: [
      {
        title: 'Use the opposite hand',
        visual: { type: 'shift', combos: [['ShiftLeft', 'j', 'J'], ['ShiftRight', 'f', 'F'], ['ShiftLeft', 'k', 'K'], ['ShiftRight', 'd', 'D']] },
        body: `<p>There are two Shift keys, one under each pinky. Use the one on the <b>opposite</b> side from the letter:</p>
               <ul>
                 <li>Capital on the <b>right</b> side (J, K, L…): hold <b>Left Shift</b> with your left pinky</li>
                 <li>Capital on the <b>left</b> side (F, D, S…): hold <b>Right Shift</b> with your right pinky</li>
               </ul>
               <p>One hand holds, the other types. No awkward stretching.</p>`,
      },
      {
        title: 'The order matters',
        visual: null,
        icon: 'check',
        body: `<ol><li>Press and hold Shift</li><li>Tap the letter</li><li>Release both, return to home row</li></ol>
               ${dd(['Hold Shift first, then the letter', 'Use the opposite-hand Shift'], ['Use Caps Lock for a single capital', 'Hold Shift and the letter with the same hand'])}`,
      },
    ],
    quiz: [
      { q: 'To type a capital J you hold…', options: ['Left Shift with your left pinky', 'Right Shift with your right pinky', 'Caps Lock'], answer: 0, why: 'J is on the right side, so the left hand holds Shift.' },
      { q: 'Which order is right?', options: ['Hold Shift, tap the letter, release', 'Tap the letter, then Shift'], answer: 0, why: 'Shift has to be down before the letter is pressed.' },
    ],
  },

  numbers: {
    blurb: 'The longest reach on the keyboard.',
    slides: [
      {
        title: 'Two rows up',
        visual: { type: 'reach', keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] },
        body: `<p>Numbers sit two rows above home, so the reach is long. Each finger keeps its column: pinky <kbd>1</kbd>, ring <kbd>2</kbd>, middle <kbd>3</kbd>, index <kbd>4</kbd> <kbd>5</kbd> on the left; index <kbd>6</kbd> <kbd>7</kbd>, middle <kbd>8</kbd>, ring <kbd>9</kbd>, pinky <kbd>0</kbd> on the right.</p>
               <p>Some courses give <kbd>6</kbd> to the left hand. We use the right index; pick one way and stick to it.</p>`,
      },
      {
        title: 'Keep your anchor',
        visual: null,
        icon: 'keyboard',
        body: dd(
          ['Keep at least one finger on home row as an anchor', 'Accept being slower on numbers; accuracy first', 'Use the number pad for long columns of numbers'],
          ['Lift your whole hand off home row', 'Look down "just for numbers"'],
        ),
      },
    ],
    quiz: [
      { q: 'Which finger types 5?', options: ['Left index', 'Left middle', 'Right index'], answer: 0, why: '4 and 5 belong to the left index finger.' },
      { q: 'In this course, 6 is typed by…', options: ['The left index', 'The right index'], answer: 1, why: 'We give 6 and 7 to the right index finger.' },
    ],
  },

  symbols: {
    blurb: 'Quotes, questions, exclamations, and how to space them.',
    slides: [
      {
        title: 'Shifted symbols',
        visual: { type: 'shift', combos: [['ShiftLeft', '/', '?'], ['ShiftLeft', "'", '"'], ['ShiftRight', '1', '!'], ['ShiftLeft', ';', ':']] },
        body: `<p>Many symbols live on the upper half of a key, so they need Shift. The opposite-hand rule still applies:</p>
               <ul><li><kbd>?</kbd> is Shift + <kbd>/</kbd> (left Shift)</li><li><kbd>"</kbd> is Shift + <kbd>'</kbd> (left Shift)</li><li><kbd>!</kbd> is Shift + <kbd>1</kbd> (right Shift)</li><li><kbd>:</kbd> is Shift + <kbd>;</kbd> (left Shift)</li></ul>`,
      },
      {
        title: 'Spacing conventions',
        visual: null,
        icon: 'keyboard',
        body: `<ul>
                 <li><b>One</b> space after a full stop, question mark or exclamation mark. Two spaces is a typewriter habit.</li>
                 <li>No space <i>before</i> <kbd>,</kbd> <kbd>.</kbd> <kbd>?</kbd> <kbd>!</kbd> <kbd>:</kbd></li>
                 <li>Quotes hug the words inside them: <code>"like this"</code></li>
                 <li>A hyphen joins words with no spaces: <code>well-known</code></li>
               </ul>`,
      },
    ],
    quiz: [
      { q: 'How many spaces go after a full stop?', options: ['One', 'Two'], answer: 0, why: 'One space is the modern standard.' },
      { q: 'How do you type ! ?', options: ['Right Shift + 1', 'Left Shift + 1', 'Right Shift + /'], answer: 0, why: '1 is on the left side, so the right hand holds Shift.' },
    ],
  },

  speed: {
    blurb: 'Rhythm, chunking, and a practice routine that keeps you improving.',
    slides: [
      {
        title: 'Rhythm beats bursts',
        visual: { type: 'rhythm' },
        body: `<p>Fast typists are not fast because they hit some keys quickly. They are fast because they <b>never stop</b>. An even rhythm, even if it feels slow, adds up to a higher speed than bursts and pauses.</p>`,
      },
      {
        title: 'Think in chunks',
        visual: null,
        icon: 'bolt',
        body: `<p>With practice, common words and letter groups stop being separate keys and become a single movement: <code>the</code>, <code>and</code>, <code>ing</code>, <code>tion</code>. That is why the later lessons use real text.</p>
               <p>Read a word or two <b>ahead</b> of where you are typing, so your fingers always know what comes next.</p>`,
      },
      {
        title: 'A daily routine',
        visual: null,
        icon: 'check',
        body: `<ol>
                 <li><b>Warm up</b> (3 min): lift your hands, find home by feel, run a weak-keys revision</li>
                 <li><b>Push</b> (10 min): your next lesson, aiming for clean runs</li>
                 <li><b>Play</b> (3 min): a game or a race to finish on a high</li>
               </ol>
               ${tip('15 minutes every day beats 2 hours once a week. Your fingers learn while you sleep.')}`,
      },
    ],
    quiz: [
      { q: 'Which is faster over a full paragraph?', options: ['Fast bursts with pauses', 'A steady, even rhythm'], answer: 1, why: 'Pauses kill speed. Steady rhythm wins.' },
      { q: 'The best practice schedule is…', options: ['2 hours once a week', '15 minutes every day'], answer: 1, why: 'Short, frequent practice builds habits fastest.' },
    ],
  },

  health: {
    blurb: 'Typing is a lifelong skill. Look after your hands and eyes.',
    slides: [
      {
        title: 'The 20-20-20 rule',
        visual: { type: 'breaks' },
        body: `<p>Every <b>20 minutes</b>, look at something about <b>20 feet (6 m)</b> away for <b>20 seconds</b>. It relaxes the eye muscles that work hard when you stare at a screen.</p>
               <p>Every hour or so, stand up, roll your shoulders, and shake out your hands.</p>`,
      },
      {
        title: 'Listen to your body',
        visual: null,
        icon: 'heart',
        body: dd(
          ['Take short, regular breaks', 'Stretch fingers, wrists and shoulders gently', 'Keep a relaxed, light touch on the keys'],
          ['Type through pain, tingling or numbness', 'Grip the mouse or pound the keys', 'Skip breaks during long sessions'],
        ) + tip('If pain or tingling keeps coming back, stop and talk to a doctor or physiotherapist.'),
      },
    ],
    quiz: [
      { q: 'The 20-20-20 rule means every 20 minutes you…', options: ['Look 20 feet away for 20 seconds', 'Type 20 words for 20 seconds', 'Take a 20 minute break'], answer: 0, why: 'A short look into the distance rests your eyes.' },
      { q: 'Your wrist tingles after typing. You should…', options: ['Push through it', 'Stop, rest, and get it checked if it keeps happening'], answer: 1, why: 'Pain is a signal. Rest, and see a professional if it persists.' },
    ],
  },
};

/* Shorter path: some chapters are read as one. Slides back to back, a short quiz from each. */
function merge(a: Chapter, b: Chapter, blurb?: string): Chapter {
  return { blurb: blurb || a.blurb, slides: [...a.slides, ...b.slides], quiz: [...a.quiz.slice(0, 2), ...b.quiz.slice(0, 2)] };
}
theory.start = merge(theory.welcome, theory.posture, 'What touch typing is, how this course works, and how to sit.');
theory.homebase = merge(theory.homerow, theory.eyes, 'Where your fingers rest, and why your eyes stay on the screen.');
theory.reachfirst = merge(theory.reach, theory.accuracy, 'Reaching off the home row and back, and why accuracy comes before speed.');
