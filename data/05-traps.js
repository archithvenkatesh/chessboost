// Trap collections: independent lines (multi), not a repertoire tree
module.exports = [
{
  id: 'traps-white', name: 'Traps & tricks for White', side: 'w', group: 'traps', eco: 'Various', level: 1,
  style: ['Tactics', 'Traps'],
  blurb: 'The classic traps every club player should know — the Fried Liver, Légal’s mate, the Caro-Kann smothered mate and how to punish the Damiano and Blackburne Shilling.',
  about: 'Traps aren’t a repertoire, but they teach patterns you’ll use forever: attacks on f7, pins against the king, smothered mates and overloaded defenders. Each line shows the trap AND what the opponent should have played.',
  ideas: ['f7 is the weakest square in Black’s camp early on.', 'A pinned piece isn’t really defending.', 'Knights deliver smothered mates when the king is boxed in.', 'Punish early pawn grabs with fast development.'],
  thumb: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5',
  multi: true,
  lines: [
    { name: 'Fried Liver Attack', tag: 'Trap', trap: true, pgn: `
      e4 {Take the center.} e5 Nf3 {Develop with an attack on e5.} Nc6
      Bc4 {Aim at f7.}
      Nf6 {The Two Knights Defense.}
      Ng5 {Attack f7 twice.}
      d5 {Black blocks the bishop. (5...Na5! is the correct follow-up after exd5.)}
      exd5 {Take: now ...Nxd5 is a mistake.}
      Nxd5 {Natural — but it walks into the Fried Liver.}
      Nxf7 {Sacrifice the knight on f7 and drag the king out!}
      Kxf7
      Qf3+ {Check, hitting d5 too.}
      Ke6 {The only way to keep the d5 knight.}
      Nc3 {Pile up on the pinned d5 knight. Black’s king is stuck in the center for the rest of the game.}`,
      plan: 'Follow up with d4, O-O and Re1 or Bg5. Black’s king can’t find shelter, and you’ll often win back the material with interest.' },
    { name: 'Légal’s mate', tag: 'Trap', trap: true, pgn: `
      e4 e5 Nf3
      d6 {Philidor’s Defense.}
      Bc4 {Aim at f7.}
      Bg4 {Black pins your knight.}
      Nc3 {Develop.}
      g6 {A careless move.}
      Nxe5 {The knight is “pinned” — but leaving the queen hanging is the point!}
      Bxd1 {Black grabs the queen...}
      Bxf7+ {...and walks into mate.}
      Ke7
      Nd5# {Checkmate with three minor pieces.}`,
      plan: 'The lesson: a pin to the queen isn’t absolute. If Black had played 5...dxe5, you’d play Qxg4 and be a pawn up.' },
    { name: 'Caro-Kann smothered mate', tag: 'Trap', trap: true, pgn: `
      e4 {Take the center.} c6 d4 {Build the full center.} d5 Nc3 {Defend e4 with a piece.} dxe4
      Nxe4 {Recapture.}
      Nd7 {The Karpov setup.}
      Qe2 {A sneaky queen move: it sets up a pin on the e-file.}
      Ngf6 {Natural... and a blunder.}
      Nd6# {Smothered mate! The e7 pawn is pinned and can’t capture.}`,
      plan: 'Black should play 5...Ndf6 or ...e6. The pattern — a knight mate when the king is surrounded by its own pieces — comes up again and again.' },
    { name: 'Punish the Damiano: 2...f6?', tag: 'Trap', trap: true, pgn: `
      e4 e5 Nf3
      f6 {The Damiano Defense: it weakens Black’s king.}
      Nxe5 {Sacrifice the knight!}
      fxe5 {Accepting is a mistake. (3...Qe7! limits the damage.)}
      Qh5+ {Check.}
      Ke7 {4...g6 5.Qxe5+ wins the rook on h8.}
      Qxe5+ {Check, centralizing.}
      Kf7
      Bc4+ {Bring another piece with check.}
      d5
      Bxd5+ {Check again.}
      Kg6
      h4 {Threatening h5+ with a mating attack.}`,
      plan: 'Black’s king is helpless. h5+, Qf5+ and d4+ ideas finish the job quickly.' },
    { name: 'Refute the Blackburne Shilling', tag: 'Punish it', pgn: `
      e4 e5 Nf3 Nc6 Bc4
      Nd4 {The Blackburne Shilling Gambit. Don’t take on e5!}
      Nxd4 {Trade instead: 4.Nxe5?? Qg5! is Black’s trap.}
      exd4
      O-O {Castle; Black’s d4 pawn is overextended.}
      Bc5
      c3 {Open lines while you lead in development.}`,
      plan: 'After ...dxc3 Nxc3 you have a big lead in development and the center. d4 and e5 push Black back.' },
  ]
},
{
  id: 'traps-black', name: 'Traps & tricks for Black', side: 'b', group: 'traps', eco: 'Various', level: 1,
  style: ['Tactics', 'Traps'],
  blurb: 'Englund, Lasker, Elephant, Budapest, Stafford, Noah’s Ark and the Blackburne Shilling: the famous traps — and the patterns behind them.',
  about: 'Each line shows how a natural-looking White move gets punished. Several of these openings are objectively dubious, so the notes tell you what happens when White plays correctly. Use them to learn patterns, not as a full repertoire.',
  ideas: ['Pins against the king are absolute: pinned pieces can’t defend.', 'Underpromotion to a knight can be the only winning move.', 'Bishops get trapped by pawns on the queenside.', 'Queens on the back rank are vulnerable to checks.'],
  thumb: 'd4 e5 dxe5 Nc6',
  multi: true,
  lines: [
    { name: 'Englund Gambit trap', tag: 'Trap', trap: true, pgn: `
      d4
      e5 {The Englund Gambit — dubious, but full of tricks.}
      dxe5
      Nc6 {Attack e5.}
      Nf3
      Qe7 {Pressure e5 again and set the trap.}
      Bf4
      Qb4+ {Fork: check plus an attack on b2.}
      Bd2
      Qxb2 {Grab the pawn; the rook on a1 is in danger.}
      Bc3 {The natural move — and a blunder.}
      Bb4 {Pin the bishop!}
      Qd2 {White defends.}
      Bxc3 {Remove the defender.}
      Qxc3
      Qc1# {Checkmate on the back rank.}`,
      plan: 'Against correct play (6.Nc3! or 5.Qd2) the Englund is objectively worse for Black. Know the trap, but don’t bet your rating on it.' },
    { name: 'Lasker trap (Albin)', tag: 'Trap', trap: true, pgn: `
      d4 d5 c4
      e5 {The Albin Countergambit.}
      dxe5
      d4 {The d-pawn cramps White.}
      e3 {Natural but careless.}
      Bb4+ {Check.}
      Bd2
      dxe3 {Attack!}
      Bxb4 {White grabs the bishop...}
      exf2+ {...but this pawn is unstoppable.}
      Ke2
      fxg1=N+ {Underpromote to a knight with check! Promoting to a queen would allow Qxd8+.}
      Ke1 {(8.Rxg1 Bg4+ wins the queen.)}
      Qh4+ {Check.}
      Kd2
      Nc6 {Bring the last piece in. White’s king is doomed.}`,
      plan: 'You’ll regain material and mate the king or win the queen. A famous underpromotion — remember the knight!' },
    { name: 'Elephant trap (QGD)', tag: 'Trap', trap: true, pgn: `
      d4 d5 {Claim the center.} c4 e6 {Solid support for d5.} Nc3 Nf6 {Develop.} Bg5
      Nbd7 {This seems to hang d5 — it’s a trap.}
      cxd5
      exd5 {Recapture: now Nxd5 looks tempting.}
      Nxd5 {White thinks the f6 knight is pinned.}
      Nxd5 {Take anyway!}
      Bxd8 {White grabs the queen...}
      Bb4+ {...but this check wins it back.}
      Qd2
      Bxd2+ {Trade on d2 with check.}
      Kxd2
      Kxd8 {You’re a full piece up.}`,
      plan: 'You’re up a knight for a pawn. Simplify and convert.' },
    { name: 'Budapest: Kieninger trap', tag: 'Trap', trap: true, pgn: `
      d4
      Nf6 {Develop.}
      c4
      e5 {The Budapest Gambit.}
      dxe5
      Ng4 {Attack e5.}
      Bf4
      Nc6 {Pile up on e5.}
      Nf3
      Bb4+ {Develop with check.}
      Nbd2
      Qe7 {Set up the pin on the e-file.}
      a3 {White attacks the bishop.}
      Ngxe5 {Ignore it!}
      axb4 {White takes the bishop...}
      Nd3# {Smothered mate! The e2 pawn is pinned.}`,
      plan: 'If White doesn’t take, ...Nxf3+ and ...Bxd2+ win back the pawn with a good game.' },
    { name: 'Stafford Gambit trap', tag: 'Trap', trap: true, pgn: `
      e4 e5 {Meet e4 in the center.} Nf3
      Nf6 {The Petrov move order.}
      Nxe5
      Nc6 {The Stafford Gambit.}
      Nxc6
      dxc6 {Open lines for your bishops.}
      d3
      Bc5 {Aim at f2.}
      Bg5 {Natural — and a blunder.}
      Nxe4 {Sacrifice the queen!}
      Bxd8
      Bxf2+ {Check.}
      Ke2
      Bg4# {Checkmate!}`,
      plan: 'Against correct play (5.d3 Bc5 6.Be2!) the Stafford is objectively worse for Black, so use it as a surprise, not a lifelong repertoire.' },
    { name: 'Noah’s Ark trap (Ruy Lopez)', tag: 'Trap', trap: true, pgn: `
      e4 e5 Nf3 Nc6 {Develop and defend e5.} Bb5
      a6 {Ask the bishop.}
      Ba4
      d6 {The Steinitz Deferred.}
      d4
      b5 {Push the bishop to b3.}
      Bb3
      Nxd4 {Trade knights.}
      Nxd4
      exd4 {Recapture.}
      Qxd4 {White grabs back the pawn — a mistake.}
      c5 {Hit the queen.}
      Qd5
      Be6 {Hit it again.}
      Qc6+
      Bd7 {Repeat the attack.}
      Qd5
      c4 {The b3 bishop is trapped — “Noah’s Ark”.}`,
      plan: 'You win a bishop for two pawns. Keep the queens on and develop calmly.' },
    { name: 'Blackburne Shilling trap', tag: 'Trap', trap: true, pgn: `
      e4 e5 Nf3 Nc6 Bc4
      Nd4 {The Blackburne Shilling Gambit (objectively bad: 4.Nxd4! is good for White).}
      Nxe5 {White grabs the pawn.}
      Qg5 {Fork: e5 and g2.}
      Nxf7
      Qxg2 {Attack the rook.}
      Rf1
      Qxe4+ {Check.}
      Be2
      Nf3# {Smothered mate.}`,
      plan: 'A famous trap that only works if White grabs e5. Against 4.Nxd4 or 4.c3, Black is just worse.' },
  ]
},
];
