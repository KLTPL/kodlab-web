// The rules of the little draughts board (draughts.js), and the bot that plays on it. Men go forward and take in every
// direction; a king goes as far as the way is clear; taking goes on for as long as there is something to take. Nobody
// has to take. Pieces are { side, king, square }: side 1 goes down the board, side -1, the bot, up it.

export const ROWS = 5;
const DIAGONALS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
const FAR = 20; // farther than any board
/** What a piece is worth to the bot: a man, a king, and each row on the way to being crowned. */
const [MAN, KING, STEP] = [100, 260, 4];

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const at = (pieces, square) => pieces.find((piece) => same(piece.square, square));
const lastRow = (side) => (side > 0 ? ROWS - 1 : 0);

/** `cols` is the [first, last] column in play. A piece may stand outside the board: it can only come in. */
const onBoard = ([col, row], cols) => col >= cols[0] && col <= cols[1] && row >= 0 && row < ROWS;

/** Every way to go on taking from `from`, as far as each goes. */
function takes(piece, from, pieces, cols, path = [], taken = []) {
  const ways = [];
  for (const [dx, dy] of DIAGONALS) {
    for (let far = 1; far <= (piece.king ? FAR : 1); far += 1) {
      const square = [from[0] + dx * far, from[1] + dy * far];
      if (!onBoard(square, cols)) break;
      const hit = at(pieces, square);
      if (!hit || hit === piece) continue;
      const land = [square[0] + dx, square[1] + dy];
      const blocker = at(pieces, land);
      // A piece already taken leaves the board only once the move is over, and is not taken twice.
      if (hit.side === piece.side || taken.includes(hit) || !onBoard(land, cols) || (blocker && blocker !== piece)) break;
      ways.push(...takes(piece, land, pieces, cols, [...path, land], [...taken, hit]));
      break;
    }
  }
  if (ways.length === 0 && taken.length > 0) return [{ piece, path, taken }];
  return ways;
}

function steps(piece, pieces, cols) {
  const ways = [];
  for (const [dx, dy] of DIAGONALS) {
    if (!piece.king && dy !== piece.side) continue;
    for (let far = 1; far <= (piece.king ? FAR : 1); far += 1) {
      const square = [piece.square[0] + dx * far, piece.square[1] + dy * far];
      if (!onBoard(square, cols) || at(pieces, square)) break;
      ways.push({ piece, path: [square], taken: [] });
    }
  }
  return ways;
}

/** Every move `side` has: { piece, path: the squares it lands on, taken: the pieces it takes }. */
export function movesOf(side, pieces, cols) {
  return pieces.filter((piece) => piece.side === side)
    .flatMap((piece) => [...takes(piece, piece.square, pieces, cols), ...steps(piece, pieces, cols)]);
}

/** Whether the move ends on the far row with a man, who becomes a king. */
export const crowns = ({ piece, path }) => !piece.king && path.at(-1)[1] === lastRow(piece.side);

/** The board after a move, as a new list; the given one stays as it is. */
export function after(move, pieces) {
  return pieces.filter((piece) => !move.taken.includes(piece))
    .map((piece) => (piece === move.piece ? { ...piece, square: move.path.at(-1), king: piece.king || crowns(move) } : piece));
}

function worth(side, pieces) {
  return pieces.reduce((sum, piece) => {
    const way = Math.abs(lastRow(piece.side) - piece.square[1]);
    return sum + (piece.king ? KING : MAN - way * STEP) * (piece.side === side ? 1 : -1);
  }, 0);
}

function best(side, pieces, cols, depth) {
  const moves = movesOf(side, pieces, cols);
  if (depth === 0) return { value: worth(side, pieces) };
  // Nowhere to go is a lost game, the worse the sooner it comes.
  if (moves.length === 0) return { value: -10000 - depth };
  return moves.map((move) => ({ move, value: -best(-side, after(move, pieces), cols, depth - 1).value }))
    .reduce((a, b) => (b.value > a.value ? b : a));
}

/**
 * The move a player who thinks `depth` moves ahead would make, or undefined when `side` has none. At 2, the bot's, it
 * sees the best answer to its move but not what it would do then: it can be beaten.
 */
export const think = (side, pieces, cols, depth = 2) => best(side, pieces, cols, depth).move;
