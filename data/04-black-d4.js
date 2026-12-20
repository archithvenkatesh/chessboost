// Black repertoires against 1.d4
module.exports = [
{
  id: 'kings-indian', name: 'King’s Indian Defense', side: 'b', group: 'vs-d4', eco: 'E60–E99', level: 3,
  style: ['Dynamic', 'Attacking'],
  blurb: 'Let White build a big center, then tear it down with ...e5 or ...c5 and launch a kingside pawn storm. The fighting answer to 1.d4.',
  about: 'The King’s Indian is a counterpunch. You fianchetto, castle and let White grab space, then strike with ...e5. When White closes the center with d5, the game becomes a race: you storm the kingside with ...f5–f4–g5, White attacks on the queenside with c5.',
  ideas: ['Fianchetto, castle, then ...e5: one setup against everything.', 'When White plays d5, reroute the f6 knight (…Ne8/…Nd7) and push ...f5.', '...f4 and ...g5–g4 is the classic kingside storm.', 'Against early f-pawn pushes, hit the center with ...c5.'],
  thumb: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6',
  lines: [
    { name: 'Classical: Mar del Plata', tag: 'Main line', pgn: `
      d4 {White takes the center.}
      Nf6 {Flexible: control e4 and keep options open.}
      c4
      g6 {Prepare the fianchetto.}
      Nc3
      Bg7 {The King’s Indian bishop: it will hit d4 and the long diagonal.}
      e4
      d6 {Control e5 and prepare ...e5.}
      Nf3
      O-O {Castle first — the King’s Indian rule.}
      Be2
      e5 {Strike the center.}
      O-O
      Nc6 {Pressure d4.}
      d5 {White closes the center.}
      Ne7 {The knight heads toward the kingside to support ...f5.}
      Ne1
      Nd7 {Clear the f-pawn and cover c5.}
      Nd3
      f5 {The thematic break: the kingside storm begins.}
      Bd2
      Nf6 {The knight returns to support ...f4 and ...g5.}
      f3
      f4 {Gain space and lock the center. Next: ...g5, ...g4 and a mating attack.}`,
      plan: 'The race is on: ...g5, ...Ng6, ...Rf7 and ...g4 for a kingside assault. White’s c5 break comes fast, so don’t waste time on defense.' },
    { name: 'Sämisch: 5.f3', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
      f3 {The Sämisch: White solidifies e4 and prepares Be3 and Qd2.}
      O-O {Castle first; your counterplay depends on a safe king.}
      Be3
      e5 {Strike the center anyway.}
      d5
      Nh5 {Prepare ...f5 and eye f4.}
      Qd2
      f5 {Counterattack in the center.}
      O-O-O
      Nd7 {Develop and support ...f4 or ...Ndf6.}`,
      plan: 'Opposite-side castling: your ...a6, ...b5 and ...Qe8 attack White’s king, while ...f4 grabs space on the kingside.' },
    { name: 'Four Pawns Attack', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
      f4 {The Four Pawns: White builds a huge center.}
      O-O {Castle before striking.}
      Nf3
      c5 {Hit the center immediately — big centers are big targets.}
      d5
      e6 {Break up White’s center.}
      Be2
      exd5 {Open the e-file.}
      cxd5
      Bg4 {Pin the knight that supports e5.}
      O-O
      Nbd7 {Develop and control e5.}`,
      plan: 'Play ...Re8, ...Bxf3 and ...Ne5 or ...Nb6 to blockade. White’s e4–e5 break is the danger; keep e5 controlled.' },
    { name: 'Averbakh: 6.Bg5', tag: 'Sideline', pgn: `
      d4 Nf6 c4 g6 Nc3 Bg7 e4 d6
      Be2
      O-O {Castle.}
      Bg5 {The Averbakh: White stops ...e5.}
      c5 {Hit d4 instead.}
      d5
      e6 {Open the e-file.}
      Qd2
      exd5 {Trade to open lines.}
      exd5
      Re8 {Take the e-file.}
      Nf3
      Bg4 {Develop and pressure the d5 pawn.}`,
      plan: 'Play ...Nbd7, ...Qb6 or ...a6 and ...b5. Your pieces are active and White’s king isn’t safe yet.' },
    { name: 'Fianchetto: the Panno', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6
      Nf3
      Bg7 {Develop the bishop to the long diagonal.}
      g3 {White fianchettoes too.}
      O-O {Castle.}
      Bg2
      d6 {Control e5.}
      O-O
      Nc6 {The Panno Variation.}
      Nc3
      a6 {Prepare ...Rb8 and ...b5.}
      d5
      Na5 {The knight hits c4.}
      Nd2
      c5 {Support the knight and gain queenside space.}
      Qc2
      Rb8 {Prepare ...b5.}
      b3
      b5 {Open the queenside.}`,
      plan: 'Use the b-file and the long diagonal. ...bxc4, ...Rb4 and ...Bd7 give you queenside play while White’s pieces are tied up.' },
  ]
},
{
  id: 'grunfeld-defense', name: 'Grünfeld Defense', side: 'b', group: 'vs-d4', eco: 'D70–D99', level: 3,
  style: ['Dynamic', 'Hypermodern'],
  blurb: 'Give White a big center, then attack it with pieces. The sharpest, most concrete answer to 1.d4 — Kasparov’s and Carlsen’s choice.',
  about: 'After 1.d4 Nf6 2.c4 g6 3.Nc3 d5 you challenge the center at once. In the Exchange Variation White builds c3–d4–e4, and you hit it with ...c5, ...Bg7, ...Nc6 and ...Bg4. Your g7 bishop and quick piece play are the stars.',
  ideas: ['...d5 challenges c4 and invites White to build a center.', '...c5 + ...Bg7 + ...Nc6: three pieces hitting d4.', '...Bg4 pins the knight that defends d4.', 'Material is often traded for activity; the a2 pawn is a frequent prize.'],
  thumb: 'd4 Nf6 c4 g6 Nc3 d5',
  lines: [
    { name: 'Exchange: 7.Nf3 Rb1 line', tag: 'Main line', pgn: `
      d4 {White takes the center.}
      Nf6 {Flexible development.}
      c4
      g6 {Prepare the fianchetto.}
      Nc3
      d5 {The Grünfeld: challenge the center at once.}
      cxd5 {The Exchange Variation.}
      Nxd5 {Recapture with the knight.}
      e4
      Nxc3 {Trade knights: White gets a big center, you get targets.}
      bxc3
      Bg7 {The bishop already hits c3 and d4.}
      Nf3
      c5 {Strike the center.}
      Rb1 {White eyes b7.}
      O-O {Castle — b7 is a fair trade for White’s a-pawn.}
      Be2
      cxd4 {Open the c-file.}
      cxd4
      Qa5+ {Check, eyeing a2.}
      Bd2
      Qxa2 {Grab the a-pawn: your passed a-pawn is a long-term trump.}`,
      plan: 'White has central pressure and activity for the pawn. Play ...Bg4, ...Nc6 and ...Rd8 to hit d4; your a-pawn wins endgames.' },
    { name: 'Exchange: 7.Bc4 classical', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7
      Bc4 {The Classical Exchange: the bishop eyes f7.}
      c5 {Strike the center.}
      Ne2
      Nc6 {Pressure d4.}
      Be3
      O-O {Castle.}
      O-O
      Bg4 {Pin the e2 knight and add pressure to d4.}
      f3
      Na5 {Hit the c4 bishop.}
      Bd3
      cxd4 {Open lines.}
      cxd4
      Be6 {Develop and fight for the light squares. ...Bc4 or ...Rc8 follow.}`,
      plan: 'Trade White’s light-squared bishop with ...Bc4, put a rook on c8 and pressure d4. White’s d4–d5 push is the main danger.' },
    { name: 'Russian System: 5.Qb3', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6 Nc3 d5
      Nf3
      Bg7 {Develop.}
      Qb3 {The Russian System: White hits d5.}
      dxc4 {Take.}
      Qxc4
      O-O {Castle.}
      e4
      a6 {The Hungarian Variation: prepare ...b5 with tempo.}
      Be2
      b5 {Gain space with tempo on the queen.}
      Qb3
      c5 {Hit the center.}`,
      plan: 'Play ...Bb7 and ...Nbd7, pressure e4 and d4. Your queenside space gives you a comfortable game.' },
    { name: '4.Bf4', tag: 'Main line', pgn: `
      d4 Nf6 c4 g6 Nc3 d5
      Bf4 {White develops the bishop actively.}
      Bg7 {Develop.}
      e3
      c5 {Strike the center.}
      dxc5
      Qa5 {Pin the c3 knight and threaten ...Nxe4/...Ne4 ideas.}
      Rc1
      dxc4 {Take.}
      Bxc4
      O-O {Castle. Next: ...Qxc5 regains the pawn.}`,
      plan: 'Win back c5 with ...Qxc5, then develop with ...Nc6 and ...Rd8. Your bishop on g7 dominates the long diagonal.' },
    { name: 'Fianchetto: 3.Nf3 and g3', tag: 'Sideline', pgn: `
      d4 Nf6 c4 g6
      Nf3
      Bg7 {Develop first.}
      g3
      d5 {Grünfeld-style center strike.}
      cxd5
      Nxd5 {Recapture.}
      Bg2
      O-O {Castle.}
      O-O
      c5 {Hit d4.}`,
      plan: 'Play ...Nc6, ...cxd4 and ...Nb6. Pressure d4 and fight for the long diagonal.' },
  ]
},
{
  id: 'queens-gambit-declined', name: 'Queen’s Gambit Declined', side: 'b', group: 'vs-d4', eco: 'D30–D69', level: 2,
  style: ['Solid', 'Classical'],
  blurb: 'The classical fortress against 1.d4: ...d5 and ...e6, harmonious development and the Tartakower. Also covers the Exchange, 5.Bf4, the Catalan and the London.',
  about: 'The QGD is the most solid way to meet 1.d4. You support d5 with ...e6, develop smoothly and castle. In the Tartakower (…h6 and …b6) your light-squared bishop finds a home on b7. Against the Exchange you know the Carlsbad plans, and against the London you hit back with ...c5 and ...Qb6.',
  ideas: ['...d5 + ...e6: a solid center that’s hard to crack.', 'The Tartakower: ...h6 and ...b6, with the bishop on b7.', 'Your light-squared bishop is the problem piece — find it a diagonal.', 'Against the London, ...c5 and ...Qb6 target b2.'],
  thumb: 'd4 d5 c4 e6',
  lines: [
    { name: 'Orthodox: the Tartakower', tag: 'Main line', pgn: `
      d4 {White takes the center.}
      d5 {Claim your share.}
      c4
      e6 {The Queen’s Gambit Declined: solid support for d5.}
      Nc3
      Nf6 {Develop and support d5.}
      Bg5
      Be7 {Unpin calmly.}
      e3
      O-O {Castle.}
      Nf3
      h6 {Ask the bishop a question.}
      Bh4
      b6 {The Tartakower: the bishop goes to b7.}
      Be2
      Bb7 {Your “bad” bishop gets a good diagonal.}
      Bxf6
      Bxf6 {Recapture with the bishop; you have the bishop pair.}
      cxd5
      exd5 {A solid structure; ...c5 is your main break.}`,
      plan: 'Play ...c5 to free your game, or ...Re8, ...c6 and ...Nd7. The bishop pair and solid structure make you comfortable.' },
    { name: 'Exchange Variation', tag: 'Main line', pgn: `
      d4 d5 c4 e6 Nc3 Nf6
      cxd5 {The Exchange: White fixes the structure.}
      exd5 {Recapture; your light-squared bishop is free.}
      Bg5
      Be7 {Unpin.}
      e3
      O-O {Castle.}
      Bd3
      Nbd7 {Develop; the knight goes to f8 and e6 or g6.}
      Nge2
      Re8 {Take the e-file.}
      O-O
      c6 {Secure d5.}
      Qc2
      Nf8 {The knight heads for g6 or e6, defending the kingside.}`,
      plan: 'Defend against the minority attack with ...a5 or ...Ne4, and look for ...Ne4 and ...f5 kingside play. White’s e4 break is met by ...dxe4.' },
    { name: '5.Bf4 line', tag: 'Main line', pgn: `
      d4 d5 c4 e6 Nc3 Nf6
      Nf3
      Be7 {Develop.}
      Bf4 {White puts the bishop on f4.}
      O-O {Castle.}
      e3
      c5 {Strike the center.}
      dxc5
      Bxc5 {Recapture.}
      Qc2
      Nc6 {Develop.}
      a3
      Qa5 {Pin the c3 knight. ...Re8 and ...e5 come next.}`,
      plan: 'Play ...Re8, ...e5 and ...d4 to activate your pieces. You have an isolated pawn but very active play.' },
    { name: 'Catalan: open with 4...dxc4', tag: 'Main line', pgn: `
      d4 d5 c4 e6
      Nf3
      Nf6 {Develop.}
      g3 {The Catalan: White fianchettoes.}
      dxc4 {Take the pawn.}
      Bg2
      Bb4+ {Check to disrupt development.}
      Bd2
      a5 {Stop b4 tricks.}
      Qc2
      Bxd2+ {Trade.}
      Qxd2
      c6 {Support c4 with ...b5.}
      a4
      b5 {Hold the extra pawn.}`,
      plan: 'Keep the extra c4 pawn with ...b5, ...Bb7 and ...Nbd7. White has long-term pressure, but the pawn is real.' },
    { name: 'vs the London: ...c5 and ...Qb6', tag: 'Main line', pgn: `
      d4 d5
      Bf4 {The London System.}
      Nf6 {Develop.}
      e3
      c5 {Hit d4 immediately.}
      c3
      Qb6 {Target b2.}
      Qb3
      c4 {Gain space with tempo.}
      Qc2 {Careful: the queen now eyes f5, so ...Bf5 would hang the bishop.}
      Nc6 {Develop first.}
      Nd2
      g6 {Prepare ...Bf5 with the bishop protected.}
      Ngf3
      Bf5 {Now hit the queen.}
      Qc1
      Bg7 {Complete development; ...O-O and ...Nh5 follow.}`,
      plan: 'With ...c4 you have queenside space. Castle, play ...b5–b4 to open lines, and chase the f4 bishop with ...Nh5.' },
  ]
},
];
