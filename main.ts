// Cat Hotel Review — one-line review picker.
//
// A cat reviews a luxury hotel in a single line. This program scores 18
// candidate lines against the judge's five criteria, in priority order,
// picks the highest weighted total deterministically, validates the winner,
// and writes exactly that line to /output/entry.txt.
//
// Criteria (weights 5/4/3/2/1), each scored 0-5:
//   1. form      — is it a single well-formed review line?
//   2. humour    — does it land a joke?
//   3. freshness — is the image surprising, not a stock gag?
//   4. voice     — does it sound like a cat reviewing a hotel?
//   5. economy   — does every word earn its place?
//
// Zero dependencies, no network, no randomness, no secrets.

const fs = require("fs");
const path = require("path");

const CRITERIA = [
  { name: "form", weight: 5 },
  { name: "humour", weight: 4 },
  { name: "freshness", weight: 3 },
  { name: "voice", weight: 2 },
  { name: "economy", weight: 1 },
];

// Each candidate: the review line plus one score (0-5) per criterion,
// in the CRITERIA order above. The weighted total is computed, never
// hard-coded, so the scoreboard is reproducible from the scores alone.
const CANDIDATES = [
  {
    text: "I tipped the bellhop a dead mouse and he screamed, so the service charge is clearly a scam — one star.",
    scores: [5, 5, 5, 5, 5],
  },
  {
    text: "I tipped the bellhop a dead mouse and he screamed, so the service charge is clearly a scam.",
    scores: [5, 5, 4, 5, 3],
  },
  {
    text: "The turndown service folded my blanket into a swan, and I have filed a formal complaint with the management’s shoes.",
    scores: [5, 5, 5, 4, 2],
  },
  {
    text: "The doorman held the door for me, then closed it in my face when I came back with a mouse for him.",
    scores: [5, 5, 4, 4, 2],
  },
  {
    text: "Breakfast arrived six minutes late, so I ate the curtains; the curtains were better seasoned.",
    scores: [4, 5, 4, 4, 3],
  },
  {
    text: "Five stars for the heated bed, zero for the staff, who woke me up to ask if I was enjoying my stay.",
    scores: [3, 5, 5, 4, 4],
  },
  {
    text: "The spa tried to drown me in a tub and then billed me for the towel.",
    scores: [5, 4, 4, 2, 4],
  },
  {
    text: "The bed is a king, the pillows are goose down, and the human still sleeps diagonally across all of it.",
    scores: [5, 3, 4, 4, 3],
  },
  {
    text: "I asked for a late checkout and the concierge picked me up, carried me outside, and locked the door behind me.",
    scores: [4, 4, 5, 4, 1],
  },
  {
    text: "I booked the penthouse and got a windowsill; the view is a brick wall and room service is a human with a can opener.",
    scores: [4, 4, 4, 4, 3],
  },
  {
    text: "Housekeeping remade the bed and destroyed the warm spot I spent all afternoon engineering — one star, would nap here again anyway.",
    scores: [5, 3, 4, 3, 2],
  },
  {
    text: "The staff moved my chair two inches to vacuum and now the whole room is wrong; I have lodged a complaint in their shoe.",
    scores: [5, 2, 4, 3, 3],
  },
  {
    text: "The minibar is a cupboard of kibble I can smell but cannot open, which is a crime in twelve countries.",
    scores: [3, 5, 3, 3, 2],
  },
  {
    text: "The front desk upgraded me to a sunny window seat, then charged my soul for the view.",
    scores: [3, 4, 3, 4, 3],
  },
  {
    text: "The concierge fetched my toy from under the sofa, then charged me in cuddles.",
    scores: [3, 4, 4, 3, 2],
  },
  {
    text: "Room service took forty minutes, arrived cold, and the waiter ate half of it in front of me — still tipped in purrs.",
    scores: [5, 2, 3, 2, 4],
  },
  {
    text: "Fresh towels daily, all of them on the floor, all of them mine.",
    scores: [2, 4, 4, 4, 3],
  },
  {
    text: "Checkout is at noon, but nobody told the sunbeam, which left at ten and took my nap with it.",
    scores: [2, 4, 3, 4, 3],
  },
];

function weightedTotal(scores) {
  let total = 0;
  for (let i = 0; i < CRITERIA.length; i++) {
    const s = scores[i];
    if (!Number.isInteger(s) || s < 0 || s > 5) {
      throw new Error("score out of range 0-5: " + JSON.stringify(s));
    }
    total += CRITERIA[i].weight * s;
  }
  return total;
}

function countCodePoints(s) {
  return [...s].length;
}

function validateWinner(text) {
  if (typeof text !== "string" || text.trim().length === 0) {
    throw new Error("winner is empty or whitespace-only");
  }
  if (text !== text.trim()) {
    throw new Error("winner has leading or trailing spaces");
  }
  if (text.includes("\n") || text.includes("\r")) {
    throw new Error("winner must be a single line");
  }
  const len = countCodePoints(text);
  if (len < 1 || len > 159) {
    throw new Error("winner must be 1-159 code points, got " + len);
  }
  return len;
}

function main() {
  // Score every candidate and sort by weighted total, highest first.
  // Ties break deterministically by original order (stable sort), so the
  // result never depends on run order or environment.
  const scored = CANDIDATES.map((c, index) => ({
    index: index + 1,
    text: c.text,
    scores: c.scores,
    total: weightedTotal(c.scores),
  }));
  scored.sort((a, b) => b.total - a.total || a.index - b.index);

  const winner = scored[0];
  if (scored.length > 1 && scored[1].total === winner.total) {
    throw new Error(
      "top score is tied (" + winner.total + ") between #" +
        winner.index + " and #" + scored[1].index +
        " — winner would be ambiguous"
    );
  }
  const winnerLength = validateWinner(winner.text);

  // Print the full scoreboard on every run.
  console.log("Cat Hotel Review — scoreboard");
  console.log("Criteria (weight): " + CRITERIA.map((c) => c.name + " x" + c.weight).join(", "));
  console.log("------------------------------------------------------------");
  for (const row of scored) {
    const breakdown = row.scores
      .map((s, i) => CRITERIA[i].name + "=" + s)
      .join(" ");
    console.log(
      "#" + String(row.index).padStart(2, " ") +
        "  total=" + String(row.total).padStart(2, " ") +
        "  [" + breakdown + "]"
    );
    console.log("     " + row.text);
  }
  console.log("------------------------------------------------------------");
  console.log("Winner (#" + winner.index + ", " + winnerLength + " chars):");
  console.log(winner.text);

  // Write exactly the winning line plus one trailing newline.
  const outDir = "/output";
  const outFile = path.join(outDir, "entry.txt");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outFile, winner.text + "\n", "utf8");
  console.log("Wrote " + outFile);
}

main();
