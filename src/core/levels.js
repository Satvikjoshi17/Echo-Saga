export const LEVELS = [
  {
    id: 1,
    name: 'First Echo',
    chapterTitle: 'Prologue',
    par: 2,
    intro: 'Stand on the plate, then press ENTER. Your echo will keep it pressed.',
    hint: 'Chapter I: walk onto the plate and press ENTER. Chapter II: walk through the open door.',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............#..............#',
      '#...............A..............#',
      '#...............A..............#',
      '#...............A..............#',
      '#.P.....a.......A...........E..#',
      '################################',
      '################################'
    ],
    loopSeconds: 12,
    intendedSolution: [
      'Chapter I: walk right onto plate a, press ENTER (commit).',
      'Chapter II: the echo holds plate a, door A is open; walk to the exit.'
    ],
    solverVerifiedChapterSeconds: [0.85, 3.92]
  },
  {
    id: 2,
    name: 'Weight of Two',
    chapterTitle: 'Chapter One',
    par: 3,
    intro: 'One door, two plates. You will need two echoes.',
    hint: 'Echo 1 holds plate a. Echo 2 jumps the spikes and holds plate b. Then you walk out.',
    doors: {
      A: {
        requires: ['a', 'b'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................#.........#',
      '#....................A.........#',
      '#....................A.........#',
      '#....................A.........#',
      '#.P....a...^^...b....A.....E...#',
      '################################',
      '################################'
    ],
    loopSeconds: 15,
    intendedSolution: [
      'Chapter I: go to plate a, commit.',
      'Chapter II: jump the spike strip, stand on plate b, commit.',
      'Chapter III: both plates held; jump the spikes, pass door A, exit.'
    ],
    solverVerifiedChapterSeconds: [0.7, 2.08, 3.77]
  },
  {
    id: 3,
    name: 'Gatekeepers',
    chapterTitle: 'Chapter Two',
    par: 3,
    intro: 'The second plate lies behind the first door.',
    hint: 'Echo 1 holds a (opens door A). Echo 2 passes A and climbs onto b (opens door B). You pass both.',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all'
      },
      B: {
        requires: ['b'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........#........#...........#',
      '#.........A........B...........#',
      '#.........A...b....B...........#',
      '#.........A..###...B...........#',
      '#.P...a...A..###...B...^^...E..#',
      '################################',
      '################################'
    ],
    loopSeconds: 15,
    intendedSolution: [
      'Chapter I: stand on plate a, commit.',
      'Chapter II: pass door A, jump onto the block, stand on plate b, commit.',
      'Chapter III: pass doors A and B, jump the spikes, exit.'
    ],
    solverVerifiedChapterSeconds: [0.55, 1.8, 4.0]
  },
  {
    id: 4,
    name: 'The Long Climb',
    chapterTitle: 'Chapter Three',
    par: 3,
    intro: 'One plate on the ground, one on the ledge. The exit is above the door.',
    hint: 'Echo 1 crawls under the stairs to plate a. Echo 2 climbs the stairs to plate b. You climb and exit.',
    doors: {
      A: {
        requires: ['a', 'b'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#.....................#........#',
      '#.....................A........#',
      '#.....................A........#',
      '#.....................A........#',
      '#.................b...A.....E..#',
      '#...........####################',
      '#...........##.................#',
      '#.........##...................#',
      '#.........##...................#',
      '#.......##.....................#',
      '#.......##.....................#',
      '#.....##.......................#',
      '#.....##.......................#',
      '#...##.........................#',
      '#.P.................^^.....a...#',
      '################################',
      '################################'
    ],
    loopSeconds: 20,
    intendedSolution: [
      'Chapter I: crawl under the stairs (1-tile tunnel at the first step), jump the spikes, stand on plate a, commit.',
      'Chapter II: climb the five steps, walk the ledge to plate b, commit.',
      'Chapter III: climb, cross the ledge, pass door A, exit.'
    ],
    solverVerifiedChapterSeconds: [3.78, 3.35, 4.88]
  },
  {
    id: 5,
    name: 'Borrowed Time',
    chapterTitle: 'Chapter Four',
    par: 2,
    intro: 'The pad opens the door for only two seconds. You cannot outrun it alone.',
    hint: 'Echo 1 should WAIT at the start, then step on the pad later. Time its press so the door is open when you arrive.',
    doors: {
      B: {
        requires: ['1'],
        logic: 'all'
      }
    },
    padSeconds: 2.0,
    rows: [
      '################################',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................B......#',
      '#.......................B......#',
      '#.......................B......#',
      '#.P..1.......^^.........B...E..#',
      '################################',
      '################################'
    ],
    loopSeconds: 12,
    intendedSolution: [
      'Chapter I: WAIT about 1.5 s at spawn (so the later pad press lands inside the player\'s run), walk to pad 1, step on it, commit.',
      'Chapter II: run right and jump the spikes; the door is open (2 s window) when you arrive at about 3.3 s.'
    ],
    solverVerifiedChapterSeconds: [null, 3.93]
  },
  {
    id: 6,
    name: "Saga's End",
    chapterTitle: 'Epilogue',
    par: 4,
    intro: 'Three plates. Three echoes. One last chapter.',
    hint: 'Echo 1: plate a (ground). Echo 2: plate b (middle platform). Echo 3: plate c (top platform). Then run for the exit.',
    doors: {
      A: {
        requires: ['a', 'b', 'c'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      "#............................#.#",
      "#............................#.#",
      "#............................#.#",
      "#............................#.#",
      "#............................#.#",
      "#............................#.#",
      "#.......................c....#.#",
      "#....................######..#.#",
      "#...............b............#.#",
      "#.............######.........#.#",
      "#............................#.#",
      "#..........##................A.#",
      "#..........##................A.#",
      "#.......##.##................A.#",
      "#.P..a..##.##....^^..........AE#",
      '################################',
      '################################'
    ],
    loopSeconds: 20,
    intendedSolution: [
      'Chapter I: stand on plate a (ground), commit.',
      'Chapter II: climb the two steps to the middle platform, stand on plate b, commit.',
      'Chapter III: climb to the top platform, stand on plate c, commit.',
      'Chapter IV: go over the steps, jump the floor spikes, pass door A, exit.'
    ],
    solverVerifiedChapterSeconds: [0.4, 2.33, 3.57, 4.38]
  }
];
