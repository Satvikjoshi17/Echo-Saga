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
  },
  {
    id: 7,
    act: 2,
    echoPlatforms: true,
    name: 'Leap of Faith',
    chapterTitle: 'Act II: Hard-Light',
    par: 2,
    loopSeconds: 12,
    intro: 'Hard-Light Echoes are solid on top! Jump over the spikes and press ENTER mid-air to freeze a bridge.',
    hint: 'Chapter I: jump over the spikes and press ENTER at your highest point. Chapter II: leap off your frozen echo!',
    doors: {},
    padSeconds: 0,
    rows: [
      '################################',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P.......^^^^^^............E..#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: run right, jump out over the 6-tile spike chasm, and press ENTER in mid-air near the apex. The echo freezes there as a floating Hard-Light platform.',
      "Chapter II: wait briefly or run right, jump onto Echo 1's head above the spikes, then jump from Echo 1 onto the safe floor and reach the exit."
    ]
  },
  {
    id: 8,
    act: 2,
    echoPlatforms: true,
    name: 'Sky Elevator',
    chapterTitle: 'Act II: Ascension',
    par: 3,
    loopSeconds: 16,
    intro: 'The sky vault is too high to jump alone. Use an echo as an elevator or mid-air step.',
    hint: 'Echo 1 holds plate a. Echo 2 jumps below the ledge edge and commits mid-air (or waits then jumps to lift you!). Chapter III rides up and exits.',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................#......#',
      '#.......................A......#',
      '#.......................A......#',
      '#.......................A......#',
      '#.......................A...E..#',
      '#................###############',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P.....a......................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: stand on plate a (opens Door A on the sky ledge), commit.',
      'Chapter II: move below the left edge of the sky ledge (around col 15), jump up and commit mid-air (or wait 1.5s then jump to act as a live elevator).',
      'Chapter III: jump onto / ride Echo 2 up onto the 5-tile-high sky ledge, pass Door A, and exit.'
    ]
  },
  {
    id: 9,
    act: 2,
    echoPlatforms: true,
    name: 'The Grand Bridge',
    chapterTitle: 'Final Chronicle',
    par: 4,
    loopSeconds: 18,
    intro: 'Bridge, keyholder, timekeeper, runner. Unite every echo mechanic for the final chapter.',
    hint: 'Echo 1: freeze mid-air over spikes. Echo 2: cross Echo 1 to plate a. Echo 3: wait ~2.5s then jump up to hit pad 1. Chapter IV: dash to the exit!',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all'
      },
      B: {
        requires: ['1'],
        logic: 'all'
      }
    },
    padSeconds: 2.0,
    rows: [
      '################################',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................#....#...#',
      '#.....................A....B...#',
      '#....1................A....B...#',
      '#...###...............A....B...#',
      '#.P......^^^^^^...a...A....B.E.#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: run under the pad alcove, jump over the 6-tile spike chasm, press ENTER mid-air to freeze a Hard-Light bridge.',
      'Chapter II: run under the alcove, bounce off Echo 1 across the spikes, stand on plate a (opens Door A), commit.',
      'Chapter III: wait ~2.5s at spawn, then jump onto the alcove and press timed pad 1 (opens Door B for 2.0s right as the runner arrives), commit.',
      'Chapter IV: run under the alcove, vault across Echo 1, dash through Door A and timed Door B into the Exit.'
    ]
  },
  {
    id: 10,
    act: 3,
    echoPlatforms: true,
    echoBounce: true,
    name: 'Springboard',
    chapterTitle: 'Act III: Chrono-Bounce',
    par: 2,
    loopSeconds: 14,
    intro: 'Hold JUMP as you land on an echo to trigger a Chrono-Bounce and launch 5 tiles high!',
    hint: 'Chapter I: walk to the middle beneath the sky ledge and press ENTER. Chapter II: jump onto Echo 1 while holding JUMP!',
    doors: {},
    padSeconds: 0,
    rows: [
      '################################',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#...........................E..#',
      '#.................##############',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P............................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: run to col 13 beneath the left edge of the sky ledge, commit.',
      'Chapter II: run right, jump onto Echo 1 while holding JUMP to Chrono-Bounce onto the 5-tile-high ledge, then walk to Exit.'
    ]
  },
  {
    id: 11,
    act: 3,
    echoPlatforms: true,
    echoBounce: true,
    name: 'Twin Vaults',
    chapterTitle: 'Act III: Resonance',
    par: 3,
    loopSeconds: 16,
    intro: 'Unite plate-holding echoes with a Chrono-Bounce launch to breach the sealed sky vault.',
    hint: 'Echo 1 holds plate a. Echo 2 waits at col 13 as a springboard. Chapter III: hold JUMP onto Echo 2 and pass Door A!',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................A.......#',
      '#......................A.......#',
      '#......................A.......#',
      '#......................A....E..#',
      '#................###############',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P....a.......................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: stand on plate a (opens Door A), commit.',
      'Chapter II: run to col 13 below the sky ledge, commit.',
      'Chapter III: run right, hold JUMP onto Echo 2 to Chrono-Bounce onto the sky ledge, pass Door A, and exit.'
    ]
  },
  {
    id: 12,
    act: 3,
    echoPlatforms: true,
    echoBounce: true,
    name: 'Chrono Apex',
    chapterTitle: 'Act III Finale',
    par: 3,
    loopSeconds: 18,
    intro: 'Time the chrono pad, set your springboard, and soar through the final gate before it seals.',
    hint: 'Echo 1 waits ~2s then steps on timed pad 1. Echo 2 stands at col 13. Chapter III: Chrono-Bounce up and dash through Door B!',
    doors: {
      B: {
        requires: ['1'],
        logic: 'all'
      }
    },
    padSeconds: 2.5,
    rows: [
      '################################',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................#.......#',
      '#......................B.......#',
      '#......................B.......#',
      '#......................B.......#',
      '#......................B....E..#',
      '#................###############',
      '#..............................#',
      '#..............................#',
      '#..............................#',
      '#.P.....1......................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: wait ~2.0s at spawn, then run onto timed pad 1 (opens Door B for 2.5s as the runner arrives), commit.',
      'Chapter II: run to col 13 beneath the sky ledge, commit.',
      'Chapter III: run right, hold JUMP onto Echo 2 to Chrono-Bounce onto the apex ledge, dash through Door B into Exit.'
    ]
  },
  {
    id: 13,
    act: 4,
    echoPlatforms: true,
    echoBounce: true,
    name: 'Phase Gate',
    chapterTitle: 'Act IV: Phase-Shift',
    par: 2,
    loopSeconds: 14,
    intro: 'Phase Gates start OPEN and slam SHUT when triggered. Cross Gate A before your echo seals it!',
    hint: 'Chapter I: wait ~2.5s at spawn, then step on plate a. Chapter II: rush past Gate A early, then wait for Gate B to open!',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all',
        inverted: true
      },
      B: {
        requires: ['a'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................#.....#.......#',
      '#................A.....B.......#',
      '#................A.....B.......#',
      '#................A.....B.......#',
      '#.P....a.........A.....B....E..#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: wait ~2.5s at spawn, then step onto plate a (seals Phase Gate A and opens Gate B), commit.',
      'Chapter II: run right immediately past open Gate A, pause before Gate B until Echo 1 hits plate a, then walk to Exit.'
    ]
  },
  {
    id: 14,
    act: 4,
    echoPlatforms: true,
    echoBounce: true,
    name: 'Chrono Lock',
    chapterTitle: 'Act IV: Inversion',
    par: 3,
    loopSeconds: 16,
    intro: 'Cross the Phase Gate before it seals, then Chrono-Bounce up to the upper vault.',
    hint: 'Echo 1 waits ~2.5s then steps on plate a. Echo 2 stands at col 18. Chapter III: pass Gate A early and bounce onto the sky ledge!',
    doors: {
      A: {
        requires: ['a'],
        logic: 'all',
        inverted: true
      },
      B: {
        requires: ['a'],
        logic: 'all'
      }
    },
    padSeconds: 0,
    rows: [
      '################################',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........B.......#',
      '#.............#........B.......#',
      '#.............#........B.......#',
      '#.............#........B....E..#',
      '#.............#...##############',
      '#.............A................#',
      '#.............A................#',
      '#.............A................#',
      '#.P....a......A................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: wait ~2.5s then step on plate a (seals A, opens B), commit.',
      'Chapter II: run right past open Gate A to col 17, commit as springboard.',
      'Chapter III: rush past Gate A, hold JUMP onto Echo 2 to Chrono-Bounce up to row 11, pass open Gate B, and exit.'
    ]
  },
  {
    id: 15,
    act: 4,
    echoPlatforms: true,
    echoBounce: true,
    name: 'The Grand Paradox',
    chapterTitle: 'Final Paradox',
    par: 3,
    loopSeconds: 18,
    intro: 'One timed pad governs both Phase Gate A and Sky Gate B. Master time itself for the finale.',
    hint: 'Echo 1 waits ~2.5s then hits timed pad 1 (2.5s). Echo 2 waits at col 17. Chapter III: cross A early, then bounce through B!',
    doors: {
      A: {
        requires: ['1'],
        logic: 'all',
        inverted: true
      },
      B: {
        requires: ['1'],
        logic: 'all'
      }
    },
    padSeconds: 2.5,
    rows: [
      '################################',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........#.......#',
      '#.............#........B.......#',
      '#.............#........B.......#',
      '#.............#........B.......#',
      '#.............#........B....E..#',
      '#.............#...##############',
      '#.............A................#',
      '#.............A................#',
      '#.............A................#',
      '#.P.....1.....A................#',
      '################################',
      '################################'
    ],
    intendedSolution: [
      'Chapter I: wait ~2.5s at spawn, then step onto timed pad 1 (2.5s window), commit.',
      'Chapter II: run past open Gate A to col 17, commit as springboard.',
      'Chapter III: rush past open Gate A, Chrono-Bounce off Echo 2 up to row 11, dash through timed Gate B into Exit.'
    ]
  }
];
