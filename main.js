// Cat Hotel Review: One Line, No Mercy
// make.fun bounty u-kiencx-cat-hotel-review-one-line-no-mercy-befba0d6
//
// A deterministic, zero-dependency program. It holds a slate of candidate
// one-line hotel reviews written in a cat's voice, scores each one against
// the judge's five criteria (in the judge's own priority order), picks the
// highest-scoring line, validates it against the sealed gate (UTF-8 text,
// 1-159 characters, not only whitespace, exactly one line), and writes it
// to /output/entry.txt.
//
// No network, no randomness, no secrets, no WASM. Run with: node main.js

'use strict';

const fs = require('fs');
const path = require('path');

// The output path the harness expects. Overridable for local testing.
const OUTPUT_PATH = process.env.OUTPUT_PATH || '/output/entry.txt';

// ---------------------------------------------------------------------------
// The judge's criteria, most important first (from the published judge brief):
//   1. form    — a real one-line cat hotel review (cat reviewing the human
//                 as the hotel stay: food, bed, staff, service).
//   2. humour  — setup and punch arrive inside the one line; earns a laugh.
//   3. fresh   — specific and surprising; NOT knocked-glass, 3am feeding,
//                 or cardboard-box material.
//   4. voice   — the human reads as the hotel/staff, the complaint is
//                 unmistakably feline, not a person's joke with a cat on top.
//   5. economy — every word sets up the laugh, nothing pads.
// Scores are 0-5 per criterion. Weights follow the judge's priority order:
// form matters most, then humour, then freshness, voice, economy.
// ---------------------------------------------------------------------------
const WEIGHTS = { form: 5, humour: 4, fresh: 3, voice: 2, economy: 1 };

// Every candidate: the line, per-criterion scores, and the editor's reasoning.
// Cliches the brief explicitly bans (knocked glass, 3am feeding, cardboard
// box) were excluded from the slate outright.
const CANDIDATES = [
  {
    text: 'I tipped the bellhop a dead mouse and he screamed, so the service charge is clearly a scam — one star.',
    scores: { form: 5, humour: 5, fresh: 5, voice: 5, economy: 5 },
    why: 'Full hotel-review form (bellhop, tipping, service charge, one star). Double punch: the scream, then the scam verdict. A dead mouse as a tip is unmistakably feline and nothing like the banned cliches. Every word works.',
  },
  {
    text: 'I tipped the bellhop a dead mouse and he screamed, so the service charge is clearly a scam.',
    scores: { form: 4, humour: 5, fresh: 5, voice: 5, economy: 5 },
    why: 'Same joke as the winner, but without the explicit star rating it reads slightly less like a posted review; the closing rating is worth the four extra words.',
  },
  {
    text: 'The turndown service folded my blanket into a swan, and I have filed a formal complaint with the management\u2019s shoes.',
    scores: { form: 5, humour: 4, fresh: 5, voice: 5, economy: 4 },
    why: 'Turndown service and towel swans are pure hotel. The shoe complaint is a real cat revenge, but the punch asks the reader to decode it instead of landing outright.',
  },
  {
    text: 'Breakfast arrived six minutes late, so I ate the curtains; the curtains were better seasoned.',
    scores: { form: 3, humour: 5, fresh: 5, voice: 4, economy: 5 },
    why: 'A genuinely funny punch (curtains better seasoned) and very fresh, but it reads more like a complaint anecdote than a hotel review: no rating, no staff, no stay.',
  },
  {
    text: 'The doorman held the door for me, then closed it in my face when I came back with a mouse for him.',
    scores: { form: 5, humour: 4, fresh: 4, voice: 5, economy: 4 },
    why: 'Strong hotel frame and a true cat gift-giving moment, but the punch is a shrug rather than a laugh: the door closing is sad, not funny, and it needs one more beat.',
  },
  {
    text: 'Five stars for the heated bed, zero for the staff, who woke me up to ask if I was enjoying my stay.',
    scores: { form: 5, humour: 4, fresh: 3, voice: 4, economy: 4 },
    why: 'Perfect review form with the star split, and the waking is a real cat grievance, but "woke me to ask" is a familiar hotel joke shape and the laugh is gentle, not a gut punch.',
  },
  {
    text: 'The spa tried to drown me in a tub and then billed me for the towel.',
    scores: { form: 4, humour: 4, fresh: 4, voice: 4, economy: 5 },
    why: 'Tight and funny — a bath reframed as an attempted drowning with a bill — but "spa" is doing all the hotel work and the bath itself is a well-worn cat trope.',
  },
  {
    text: 'The bed is a king, the pillows are goose down, and the human still sleeps diagonally across all of it.',
    scores: { form: 4, humour: 4, fresh: 4, voice: 4, economy: 4 },
    why: 'A true, observable cat grievance with a funny image, but it is a complaint about a bed, not a review of a stay, and the punch softens into a shrug.',
  },
  {
    text: 'Housekeeping remade the bed and destroyed the warm spot I spent all afternoon engineering — one star, would nap here again anyway.',
    scores: { form: 5, humour: 3, fresh: 3, voice: 4, economy: 3 },
    why: 'The "would nap here again anyway" twist is a nice review trope, but the warm-spot grievance is the most predictable cat joke in the book and the line runs long to say it.',
  },
  {
    text: 'Room service took forty minutes, arrived cold, and the waiter ate half of it in front of me — still tipped in purrs.',
    scores: { form: 4, humour: 3, fresh: 3, voice: 3, economy: 3 },
    why: 'Room service is the right frame, but the waiter eating the food makes no sense as a cat complaint (the human eating is normal), and "tipped in purrs" is cute, not funny.',
  },
  {
    text: 'I booked the penthouse and got a windowsill; the view is a brick wall and room service is a human with a can opener.',
    scores: { form: 4, humour: 4, fresh: 4, voice: 4, economy: 3 },
    why: '"Room service is a human with a can opener" is a lovely feline reframing, but the penthouse-to-windowsill setup is long and the line spends its budget before the punch.',
  },
  {
    text: 'The front desk upgraded me to a sunny window seat, then charged my soul for the view.',
    scores: { form: 4, humour: 3, fresh: 3, voice: 3, economy: 4 },
    why: 'Short and hotel-shaped, but "charged my soul" is a generic internet joke, not a cat thought; the sunbeam angle is underused and the punch is borrowed.',
  },
  {
    text: 'The concierge fetched my toy from under the sofa, then charged me in cuddles.',
    scores: { form: 4, humour: 3, fresh: 3, voice: 3, economy: 4 },
    why: 'Charming and cat-voiced, but "charged me in cuddles" is sweet rather than funny, and a concierge fetching a toy is a service, not a grievance worth reviewing.',
  },
  {
    text: 'Fresh towels daily, all of them on the floor, all of them mine.',
    scores: { form: 3, humour: 3, fresh: 3, voice: 4, economy: 5 },
    why: 'Wonderfully tight and very cat (claiming the towels), but it is a boast, not a review, and there is no punch — just a nod of recognition.',
  },
  {
    text: 'I asked for a late checkout and the concierge picked me up, carried me outside, and locked the door behind me.',
    scores: { form: 5, humour: 3, fresh: 4, voice: 4, economy: 3 },
    why: 'The hotel frame is exact and being put out is a real cat experience, but it reads as a sad story, not a joke: no twist, no second meaning, no laugh.',
  },
  {
    text: 'Checkout is at noon, but nobody told the sunbeam, which left at ten and took my nap with it.',
    scores: { form: 3, humour: 2, fresh: 4, voice: 4, economy: 3 },
    why: 'Poetic and observant, but it is a sigh, not a joke: no setup, no punch, and nothing a comedy editor would call a laugh.',
  },
  {
    text: 'The minibar is a cupboard of kibble I can smell but cannot open, which is a crime in twelve countries.',
    scores: { form: 4, humour: 3, fresh: 3, voice: 4, economy: 3 },
    why: 'The minibar-as-treat-jar is a good hotel translation, but "a crime in twelve countries" is a borrowed punchline shape and the line ends on a shrug.',
  },
  {
    text: 'The staff moved my chair two inches to vacuum and now the whole room is wrong; I have lodged a complaint in their shoe.',
    scores: { form: 4, humour: 3, fresh: 4, voice: 4, economy: 2 },
    why: 'The shoe complaint returns, but the vacuum setup is long and familiar, and at this length the line spends more words setting up than punching.',
  },
];

function weightedTotal(scores) {
  return Object.keys(WEIGHTS).reduce(
    (sum, key) => sum + WEIGHTS[key] * scores[key],
    0,
  );
}

function pickWinner(candidates) {
  let best = null;
  let bestScore = -Infinity;
  for (const candidate of candidates) {
    const total = weightedTotal(candidate.scores);
    // Strictly greater wins, so the earliest candidate wins any exact tie.
    if (total > bestScore) {
      bestScore = total;
      best = { ...candidate, total };
    }
  }
  return best;
}

// Count Unicode code points, not UTF-16 code units, per the gate's wording.
function charCount(text) {
  return [...text].length;
}

function validate(line) {
  const problems = [];
  if (line.includes('\n') || line.includes('\r')) {
    problems.push('entry must be exactly one line');
  }
  if (charCount(line) < 1 || charCount(line) > 159) {
    problems.push(
      `entry must be 1-159 characters, got ${charCount(line)}`,
    );
  }
  if (line.trim().length === 0) {
    problems.push('entry must not be only whitespace');
  }
  if (line !== line.trim()) {
    problems.push('entry must not have leading or trailing spaces');
  }
  // Must be valid UTF-8: a round-trip through a Buffer must be lossless.
  if (Buffer.from(line, 'utf8').toString('utf8') !== line) {
    problems.push('entry must be valid UTF-8');
  }
  return problems;
}

function main() {
  const winner = pickWinner(CANDIDATES);

  // Show the full scoreboard so the pick is auditable, not asserted.
  const ranked = [...CANDIDATES]
    .map((c) => ({ text: c.text, total: weightedTotal(c.scores) }))
    .sort((a, b) => b.total - a.total);
  console.log('Scoreboard (weighted total, max 75):');
  for (const entry of ranked) {
    console.log(`  ${String(entry.total).padStart(2)}  ${entry.text}`);
  }
  console.log('');

  const problems = validate(winner.text);
  if (problems.length > 0) {
    console.error('Winner failed validation:');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }

  const dir = path.dirname(OUTPUT_PATH);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, winner.text + '\n', 'utf8');

  console.log(`Winner (${charCount(winner.text)} chars, score ${winner.total}):`);
  console.log(winner.text);
  console.log(`Wrote ${OUTPUT_PATH}`);
}

if (require.main === module) main();

module.exports = { CANDIDATES, WEIGHTS, weightedTotal, pickWinner, validate, charCount };
