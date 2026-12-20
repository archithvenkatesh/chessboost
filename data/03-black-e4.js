// Black repertoires against 1.e4
module.exports = [
{
  id: 'caro-kann', name: 'Caro-Kann Defense', side: 'b', group: 'vs-e4', eco: 'B12–B19', level: 1,
  style: ['Solid', 'Positional'],
  blurb: 'The rock-solid answer to 1.e4: an unbreakable pawn chain, a light-squared bishop that gets out before ...e6, and endgames that favor you.',
  about: '1...c6 prepares ...d5 with pawn support. Unlike the French, your light-squared bishop escapes to f5 or g4 before ...e6 closes the door. You get one clear plan against each of White’s main tries: the Advance, the Classical, the Exchange, the Panov and the Two Knights.',
  ideas: ['...c6 + ...d5 challenges e4 with full pawn support.', 'Develop the c8 bishop BEFORE playing ...e6.', 'Against the Advance, ...c5 hits the base of White’s chain.', 'Trade into endgames without fear: your structure is the healthier one.'],
  thumb: 'e4 c6 d4 d5',
  lines: [
    { name: 'Advance: Short Variation', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      c6 {The Caro-Kann: prepare ...d5 with a pawn behind it.}
      d4
      d5 {Strike at the center right away.}
      e5 {The Advance Variation: White grabs space.}
      Bf5 {The whole point of the Caro-Kann: the bishop gets out before ...e6.}
      Nf3 {The calm Short Variation: simple development.}
      e6 {Now ...e6 is perfect — the bishop is already outside the chain.}
      Be2
      c5 {Hit the base of White’s pawn chain.}
      O-O
      Nc6 {Pile up on d4.}
      c3 {White supports d4.}
      cxd4 {Release the tension: the c-file opens for your rook.}
      cxd4
      Nge7 {The knight heads for f5 (or c8–b6) to hit d4 once more.}`,
      plan: 'Your setup is ideal: ...Nf5 or ...Nc8–b6, ...Be7, ...O-O and ...Rc8. Pressure d4, use the c-file, and consider ...f6 to challenge e5 later.' },
    { name: 'Advance: Tal Variation 4.h4', tag: 'Main line', pgn: `
      e4 c6 d4 d5 e5 Bf5
      h4 {The Tal Variation: White chases your bishop with pawns.}
      h5 {Stop h4–h5 so your bishop keeps its post.}
      c4 {White hits d5 to open the center.}
      e6 {Solid support for d5.}
      Nc3
      Ne7 {The knight heads for f5 or c6 and protects d5.}
      Nge2
      dxc4 {Take while White’s pieces are tangled.}
      Ng3 {White attacks your bishop.}
      Bg6 {The bishop retreats, still guarding h5.}
      Bxc4
      Nd7 {Develop and prepare ...Nb6 or ...Nf5. Your structure is solid and h4 has weakened White’s kingside.}`,
      plan: 'Play ...Nb6 to hit the c4 bishop, ...Nf5 to blockade, and castle long or keep the king in the center. White’s h4 and e5 pawns are long-term targets.' },
    { name: 'Classical: 4...Bf5', tag: 'Main line', pgn: `
      e4 c6 d4 d5
      Nc3 {The main line: White defends e4 with a piece.}
      dxe4 {Release the tension; White’s knight comes to e4 where you can hit it.}
      Nxe4
      Bf5 {The Classical Variation: develop the bishop with tempo on the e4 knight.}
      Ng3
      Bg6 {The bishop drops back but stays on the diagonal.}
      h4 {White threatens h5 to trap your bishop.}
      h6 {Give the bishop the h7 square.}
      Nf3
      Nd7 {Stop Ne5, which would hit your g6 bishop.}
      h5
      Bh7 {The bishop stays on the b1–h7 diagonal, safe from the pawns.}
      Bd3
      Bxd3 {Trade off White’s best attacking bishop.}
      Qxd3
      e6 {Solid: the classic Caro structure.}
      Bd2
      Ngf6 {Develop toward the center.}
      O-O-O
      Be7 {Calm development. Next: ...c5 or ...Qc7 and ...O-O-O.}`,
      plan: 'White has space, but your position has no weaknesses. Typical plans: ...Qc7, ...O-O-O and ...c5, or ...O-O with ...c5 and ...Qb6. Trade pieces and aim for the endgame.' },
    { name: 'Exchange Variation', tag: 'Main line', pgn: `
      e4 c6 d4 d5
      exd5 {The Exchange Variation.}
      cxd5 {Recapture with the c-pawn: you get a half-open c-file.}
      Bd3
      Nc6 {Develop with pressure on d4.}
      c3
      Nf6 {Develop and control e4.}
      Bf4
      Bg4 {Develop the light-squared bishop actively — always the Caro-Kann’s goal.}
      Qb3 {White hits b7 and d5.}
      Qd7 {Guard b7 along the seventh rank.}
      Nd2
      e6 {Now the dark-squared bishop is free.}
      Ngf3
      Bxf3 {Give up the bishop to reach a good structure.}
      Nxf3
      Bd6 {Offer to trade White’s strong f4 bishop; the queen on d7 still guards b7.}`,
      plan: 'After Bxd6 Qxd6, castle and play ...Rab8 to cover b7 (if White grabs it first, ...Rb8 hits the queen and ...Rxb2 wins the pawn back). Then the minority attack: ...b5–b4 creates a weakness on c3.' },
    { name: 'Panov-Botvinnik Attack', tag: 'Main line', pgn: `
      e4 c6 d4 d5 exd5 cxd5
      c4 {The Panov: White accepts an isolated pawn in exchange for active play.}
      Nf6 {Develop and pressure d5.}
      Nc3
      e6 {Solid: blockade the d-pawn and target it later.}
      Nf3
      Be7 {Prepare to castle.}
      cxd5
      Nxd5 {Recapture with the knight — it’s a perfect blockader.}
      Bd3
      Nc6 {Pressure on d4.}
      O-O
      O-O {Both kings safe; now target the isolated pawn.}
      Re1
      Bf6 {Pile up on d4.}`,
      plan: 'Blockade the isolated pawn on d5, trade minor pieces and target d4 with ...Nce7–f5, ...b6 and ...Bb7. In the endgame, the isolated pawn is a weakness.' },
    { name: 'Two Knights: 2.Nc3 d5 3.Nf3', tag: 'Sideline', pgn: `
      e4 c6
      Nc3 {White develops first.}
      d5 {Still strike the center.}
      Nf3 {The Two Knights Variation.}
      Bg4 {Pin the knight — you’re happy to trade bishop for knight and keep a solid structure.}
      h3
      Bxf3 {Take before White can gain time.}
      Qxf3
      e6 {Solid: d5 is supported and your dark bishop is free.}
      d4
      Nf6 {Develop and hit e4.}
      Bd3
      dxe4 {Release the tension.}
      Nxe4
      Nxe4 {Trade knights to reduce White’s attacking force.}
      Qxe4
      Nd7 {Calm development; ...Nf6 or ...Qd5 follow.}`,
      plan: 'White has the bishop pair, but your position is very solid. Play ...Nf6, ...Be7 and ...O-O, then ...c5 or ...Qd5 to challenge the center.' },
  ]
},
{
  id: 'french-defense', name: 'French Defense', side: 'b', group: 'vs-e4', eco: 'C00–C19', level: 2,
  style: ['Solid', 'Counterattacking'],
  blurb: 'Build a solid wall with ...e6 and ...d5, then strike the base of White’s center with ...c5 and ...f6. One clear plan against every main line.',
  about: 'The French accepts a little less space in exchange for a very solid position and clear targets. White’s pawn chain (d4, e5) has a base you can attack with ...c5 and a head you can attack with ...f6. Your light-squared bishop is the problem piece — know when to trade it.',
  ideas: ['...e6 + ...d5 challenges e4 from a solid base.', '...c5 hits the base of White’s chain; ...f6 hits its head.', 'Pressure d4 with ...Nc6, ...Qb6 and ...Nf5 (or ...Ne7–f5).', 'Your light-squared bishop is often traded off or rerouted via d7–e8–h5.'],
  thumb: 'e4 e6 d4 d5',
  lines: [
    { name: 'Advance Variation', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      e6 {The French: prepare ...d5 from a solid base.}
      d4
      d5 {Challenge e4 immediately.}
      e5 {The Advance: White gains space.}
      c5 {Hit the base of White’s chain at once.}
      c3 {White props up d4.}
      Nc6 {More pressure on d4.}
      Nf3
      Qb6 {The queen joins the attack on d4 and eyes b2.}
      Bd3 {White develops — and offers a pawn (the Milner-Barry Gambit).}
      cxd4 {Release the tension first.}
      cxd4
      Bd7 {Develop and connect; ...Nb4 ideas are in the air.}
      O-O {White gambits d4.}
      Nxd4 {Take it! This gambit is risky for White.}
      Nxd4
      Qxd4 {You’re a pawn up.}
      Nc3 {White threatens Nb5.}
      a6 {Stop Nb5. Next come ...Ne7–c6 and quiet consolidation.}`,
      plan: 'You’re a pawn up. Don’t grab more: play ...Ne7, ...Nc6, ...Qb6 or ...Qh4 as needed, and castle when it’s safe. White has some initiative but no forced win.' },
    { name: 'Classical: 4.e5 (Steinitz)', tag: 'Main line', pgn: `
      e4 e6 d4 d5
      Nc3 {White defends e4 with a piece.}
      Nf6 {The Classical French: hit e4 again.}
      e5 {The Steinitz: White gains space with tempo.}
      Nfd7 {The knight steps back, ready to hit e5 with ...c5 and ...f6.}
      f4 {White builds a big pawn chain.}
      c5 {Strike the base immediately.}
      Nf3
      Nc6 {Pile up on d4.}
      Be3
      cxd4 {Open the c-file.}
      Nxd4
      Bc5 {Pin the d4 knight against the e3 bishop.}
      Qd2
      O-O {Castle short; your counterplay comes on the queenside.}
      O-O-O
      a6 {Prepare ...b5 for a queenside pawn storm against White’s king.}`,
      plan: 'A race: push ...b5–b4 against White’s king while White pushes on the kingside. Trade on d4 at the right moment and use the open c-file.' },
    { name: 'Classical: 4.Bg5', tag: 'Main line', pgn: `
      e4 e6 d4 d5 Nc3 Nf6
      Bg5 {White pins your knight.}
      Be7 {Unpin calmly.}
      e5
      Nfd7 {The knight retreats, preparing ...c5.}
      Bxe7
      Qxe7 {Recapture with the queen; it eyes the dark squares.}
      f4
      O-O {Castle — your king is safe and ...c5 is next.}
      Nf3
      c5 {Hit the base of the chain.}`,
      plan: 'Develop with ...Nc6, pressure d4 and open the c-file. White’s dark squares are weak without the e7/g5 bishops.' },
    { name: 'Exchange Variation', tag: 'Sideline', pgn: `
      e4 e6 d4 d5
      exd5 {The Exchange: symmetrical pawns.}
      exd5 {Recapture; your light-squared bishop is now free!}
      Bd3
      Bd6 {Mirror development.}
      Nf3
      Ne7 {The knight goes to e7 so the f-pawn stays free and ...Bf5 is possible.}
      O-O
      O-O {Castle; the position is symmetrical and safe.}
      Re1
      Bf5 {Trade off White’s best bishop.}
      Bxf5
      Nxf5 {A comfortable equal position with active pieces.}`,
      plan: 'Play ...Nc6 (or ...Nd7), ...Qd7 and ...Rae8. Equal and easy to play — trade into a pleasant endgame or play for ...c5.' },
    { name: 'Tarrasch: 3.Nd2', tag: 'Main line', pgn: `
      e4 e6 d4 d5
      Nd2 {The Tarrasch: the knight avoids pins on c3.}
      Nf6 {Hit e4.}
      e5
      Nfd7 {Retreat and prepare ...c5.}
      Bd3
      c5 {Strike the base.}
      c3
      Nc6 {Pressure d4.}
      Ne2
      cxd4 {Open the c-file.}
      cxd4
      f6 {Now hit the head of the chain too.}
      exf6
      Nxf6 {Your pieces are active and e5 is a great square for you.}
      Nf3
      Bd6 {Develop and control e5.}
      O-O
      O-O {Both kings are safe; ...Qc7 and ...e5 are your plans.}`,
      plan: 'You have an isolated e6/d5 pawn duo but active pieces. Aim for ...e5 to free your game, use the f-file, and put pressure on d4.' },
    { name: 'King’s Indian Attack: 2.d3', tag: 'Sideline', pgn: `
      e4 e6
      d3 {The King’s Indian Attack: White avoids theory.}
      d5 {Grab the center.}
      Nd2
      Nf6 {Develop.}
      Ngf3
      c5 {Gain queenside space.}
      g3
      Nc6 {Develop and control d4 and e5.}
      Bg2
      Be7 {Simple development.}
      O-O
      O-O {Castle before starting queenside play.}
      Re1
      b5 {Play on the queenside, where you have more space.}`,
      plan: 'Push ...b4, ...a5–a4 on the queenside while White prepares e5 and a kingside attack. Be quick: your attack comes first.' },
  ]
},
{
  id: 'scandinavian', name: 'Scandinavian Defense', side: 'b', group: 'vs-e4', eco: 'B01', level: 1,
  style: ['Active', 'Low theory'],
  blurb: 'Hit e4 on move one and force the game onto your terms. Develop with ...Qa5, ...Nf6, ...c6 and ...Bf5 for a solid, active position.',
  about: '1...d5 challenges e4 immediately. After 2.exd5 Qxd5 3.Nc3 the queen goes to a5, where it’s safe and pins down White’s queenside. Your setup is always the same: ...Nf6, ...c6, ...Bf5 (or ...Bg4) and ...e6 — a Caro-Kann structure with your bishop outside the chain.',
  ideas: ['1...d5 forces the issue on move one: White can’t build the ideal center.', 'Qa5 is a safe square that pins down c3 and watches the queenside.', '...c6 gives the queen a retreat and secures d5.', 'Develop the light-squared bishop before ...e6.'],
  thumb: 'e4 d5 exd5 Qxd5 Nc3 Qa5',
  lines: [
    { name: 'Main line: 3...Qa5 4.d4', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      d5 {The Scandinavian: challenge e4 right away.}
      exd5
      Qxd5 {Recapture with the queen. It looks early, but Qa5 gives it a safe home.}
      Nc3 {White gains time on your queen.}
      Qa5 {The safest square: out of harm’s way and pinning down c3.}
      d4
      Nf6 {Develop and control e4 and d5.}
      Nf3
      c6 {Give the queen a retreat on c7 or d8 and secure d5.}
      Bc4
      Bf5 {Develop the bishop outside the chain before ...e6.}
      Bd2 {White sets up a Nd5 discovered attack on your queen — watch it.}
      e6 {Solid. If Nd5, ...Qd8 defuses everything.}
      Qe2
      Bb4 {Pin the c3 knight and keep White from playing Nd5.}`,
      plan: 'Castle short or long depending on White’s setup, play ...Nbd7 and ...O-O, and aim for ...c5 or ...e5 breaks. Your position is solid and harmonious.' },
    { name: '4.Bc4', tag: 'Main line', pgn: `
      e4 d5 exd5 Qxd5 Nc3 Qa5
      Bc4 {White develops the bishop first.}
      Nf6 {Develop.}
      d3
      c6 {Secure d5 and give the queen room.}
      Bd2 {Watch out for Nd5 discovered attacks.}
      Bf5 {Develop; if Nd5, ...Qd8 is fine.}
      Nge2
      e6 {Solid. ...Bb4 or ...Nbd7 and ...Be7 come next.}`,
      plan: 'Same setup as always: ...Nbd7, ...Be7 or ...Bb4, and ...O-O. Watch for discovered attacks on your queen.' },
    { name: '3.Nf3: no Nc3', tag: 'Main line', pgn: `
      e4 d5 exd5 Qxd5
      Nf3 {White doesn’t hit the queen.}
      Nf6 {Develop.}
      d4
      Bf5 {Develop the bishop before ...e6.}
      Be2
      e6 {Solid; your queen is still well placed on d5.}
      O-O
      c6 {Give the queen a retreat square and support d5 — the most popular choice here.}
      c4 {White kicks the queen.}
      Qd8 {Back home, where it’s safe; your structure is a solid Caro-Kann/Slav setup.}
      Nc3
      Be7 {Develop; ...O-O and ...Nbd7 come next.}`,
      plan: 'Castle, play ...Nbd7 and ...Qc7, and aim for ...c5 or ...Bg4 pressure on d4. Solid and easy to play.' },
    { name: '2.e5: the Advance', tag: 'Sideline', pgn: `
      e4 d5
      e5 {White avoids the exchange.}
      Bf5 {Develop the bishop outside the chain — a Caro-Kann Advance with an extra tempo for you.}
      d4
      e6 {Solid: the bishop is already out, so ...e6 costs nothing.}
      Nf3
      c5 {Hit the base of the chain.}
      c3
      Nc6 {Pressure d4.}
      Be2
      Qb6 {Pile up on d4 and b2.}`,
      plan: 'A French-like position with your light-squared bishop on the good side of the chain. Pressure d4 and use the c-file.' },
    { name: '2.Nc3: the push 2...d4', tag: 'Sideline', pgn: `
      e4 d5
      Nc3 {White sidesteps the exchange.}
      d4 {Gain space with tempo.}
      Nce2
      e5 {Build a big center.}
      Ng3
      Be6 {Develop and stop Bc4.}
      c3
      c5 {Support d4.}`,
      plan: 'You have more space in the center. Develop with ...Nc6, ...Nf6 and ...Bd6; your pawns on c5, d4 and e5 cramp White.' },
  ]
},
{
  id: 'sicilian-najdorf', name: 'Sicilian Najdorf', side: 'b', group: 'vs-e4', eco: 'B90–B99', level: 3,
  style: ['Sharp', 'Counterattacking'],
  blurb: 'Fischer’s and Kasparov’s weapon. 5...a6 keeps every option open and fights for the win. Includes answers to the Alapin, Moscow and Smith-Morra.',
  about: 'The Najdorf trades a center pawn for a flank pawn to create an imbalanced fight. 5...a6 is a flexible waiting move: it stops Nb5 and Bb5 and prepares ...e5 or ...e6 depending on White’s setup. You’ll learn the key structures against the English Attack, 6.Bg5, 6.Be2 and 6.Bc4, plus the anti-Sicilians you meet in club play.',
  ideas: ['...cxd4 gives you a central majority and the half-open c-file.', '...a6 stops Nb5/Bb5 and prepares ...b5.', '...e5 grabs space and kicks the d4 knight.', 'Your counterplay comes on the queenside: ...b5–b4, ...Rc8 and the exchange sac on c3.'],
  thumb: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6',
  lines: [
    { name: 'English Attack: 6.Be3 e5', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      c5 {The Sicilian: fight for d4 from the side and create an imbalance.}
      Nf3
      d6 {Control e5 and prepare ...Nf6.}
      d4
      cxd4 {Trade a flank pawn for a center pawn.}
      Nxd4
      Nf6 {Develop with tempo on e4.}
      Nc3
      a6 {The Najdorf: stop Nb5 and Bb5, and keep every option open.}
      Be3 {The English Attack setup.}
      e5 {Kick the knight and grab central space.}
      Nb3
      Be6 {Control d5 and prepare ...Nbd7.}
      f3
      Be7 {Develop and prepare to castle.}
      Qd2
      O-O {Castle short; your attack comes on the queenside.}
      O-O-O
      Nbd7 {Covers e5 and supports ...b5.}
      g4
      b5 {Start the queenside pawn storm.}
      g5
      b4 {Counterattack the c3 knight instead of moving the f6 knight.}`,
      plan: 'A pure race. Your ...a5–a4 and ...b4 hit White’s king; White pushes g5 and h4. Sacrifices on c3 (...Rxc3) are a typical Najdorf weapon.' },
    { name: '6.Bg5: the old main line', tag: 'Main line', pgn: `
      e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
      Bg5 {White pins your f6 knight.}
      e6 {Solid: support d5 and unpin with ...Be7 next.}
      f4
      Be7 {Break the pin.}
      Qf3
      Qc7 {Connect, eye c3 and e5.}
      O-O-O
      Nbd7 {Covers e5 and f6.}
      g4
      b5 {Your queenside attack begins.}`,
      plan: 'Push ...b4 to drive away the c3 knight, play ...Bb7 to hit e4, and castle short only when it’s safe. Speed is everything.' },
    { name: '6.Be2: the Opocensky', tag: 'Main line', pgn: `
      e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
      Be2 {A calm, classical setup.}
      e5 {Grab space and kick the knight.}
      Nb3
      Be7 {Develop and prepare to castle.}
      O-O
      O-O {Castle.}
      Be3
      Be6 {Control d5.}
      Qd2
      Nbd7 {Covers e5 and prepares ...b5.}
      a4
      Qc7 {Eye the c-file. ...Rac8 and ...Rfd8 follow.}`,
      plan: 'Play ...Rac8 and ...Rfd8, then ...d5 when it works. Your d6 pawn is backward but well protected; d5 is the key square.' },
    { name: '6.Bc4: the Sozin', tag: 'Main line', pgn: `
      e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
      Bc4 {White aims at e6 and f7.}
      e6 {Blunt the bishop.}
      Bb3
      b5 {Gain space and prepare ...Bb7.}
      O-O
      Be7 {Develop and get ready to castle.}
      Qf3 {White hits your rook on a8.}
      Qc7 {Defend the rook along the diagonal and the c-file.}
      Qg3 {White eyes g7.}
      O-O {Castle — the g7 pawn is defended.}
      Bh6
      Ne8 {Defend g7 calmly. Next: ...Bd7, ...Nc6 and queenside play.}`,
      plan: 'Consolidate with ...Kh8 or ...Bd7, then expand with ...b4 and ...Nc6. Your structure is solid and White’s attack runs out of steam.' },
    { name: 'Alapin: 2.c3', tag: 'Anti-Sicilian', pgn: `
      e4 c5
      c3 {The Alapin: White prepares d4.}
      Nf6 {Hit e4 at once.}
      e5
      Nd5 {Centralize the knight.}
      d4
      cxd4 {Take: White will recapture with the c-pawn.}
      Nf3
      Nc6 {Develop and pressure d4.}
      cxd4
      d6 {Hit e5.}
      Bc4
      Nb6 {Gain time on the bishop.}
      Bb5
      dxe5 {Open the position.}
      Nxe5
      Bd7 {Challenge the bishop; you’re fine.}`,
      plan: 'Trade off White’s active pieces, play ...e6 and ...Be7, and target the isolated d4 pawn.' },
    { name: 'Moscow: 3.Bb5+', tag: 'Anti-Sicilian', pgn: `
      e4 c5 Nf3 d6
      Bb5+ {The Moscow Variation: White trades off the light-squared bishops.}
      Bd7 {Block and offer the trade.}
      Bxd7+
      Qxd7 {Recapture with the queen.}
      O-O
      Nc6 {Develop.}
      c3
      Nf6 {Develop and hit e4.}
      Re1
      e6 {Solid.}
      d4
      cxd4 {Trade on d4 to open the c-file.}
      cxd4
      d5 {Strike the center.}
      e5
      Ne4 {The knight jumps into e4 — a great outpost.}`,
      plan: 'A French Advance without your bad bishop. Play ...Be7, ...O-O and ...f6 to break the center.' },
    { name: 'Smith-Morra Gambit', tag: 'Anti-Sicilian', pgn: `
      e4 c5
      d4 {White wants to gambit a pawn.}
      cxd4 {Take it.}
      c3
      dxc3 {Accept the gambit; you’ll give back nothing if you develop correctly.}
      Nxc3
      Nc6 {Develop.}
      Nf3
      d6 {Control e5.}
      Bc4
      e6 {Blunt the bishop.}
      O-O
      Nf6 {Develop toward the center.}
      Qe2
      Be7 {Develop and castle soon.}
      Rd1
      e5 {Block the d-file and stop e4–e5 tricks.}
      h3
      O-O {Castle. You’re a pawn up with a solid position.}`,
      plan: 'You’re a pawn up. Develop with ...Be6 and ...Rc8, trade pieces and keep everything protected. Avoid ...Nd4?? tricks only if they don’t lose material.' },
  ]
},
{
  id: 'sicilian-kan', name: 'Sicilian Kan', side: 'b', group: 'vs-e4', eco: 'B41–B43', level: 2,
  style: ['Flexible', 'Counterattacking'],
  blurb: 'A low-theory, flexible Sicilian: ...e6 and ...a6 keep your pieces fluid, then the Hedgehog squeeze or quick queenside play.',
  about: 'In the Kan you delay committing your pieces. ...e6 and ...a6 control key squares (d5, b5) and let you decide later between ...Qc7, ...Nf6, ...Bc5 and the Hedgehog setup with ...b6 and ...Bb7. It’s a Sicilian you can learn quickly but play for life.',
  ideas: ['...e6 + ...a6 control d5 and b5 and keep options open.', '...Qc7 eyes c3, e5 and h2.', 'The Hedgehog setup (...b6, ...Bb7, ...d6) waits for the right ...b5 or ...d5 break.', 'Against c4 setups, ...Qc7 and ...b6 keep everything compact.'],
  thumb: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6',
  lines: [
    { name: '5.Bd3: the main line', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      c5 {The Sicilian.}
      Nf3
      e6 {Control d5 and keep the f8 bishop flexible.}
      d4
      cxd4 {Trade a flank pawn for a center pawn.}
      Nxd4
      a6 {The Kan: stop Nb5 and Bb5 and keep every option open.}
      Bd3 {White protects e4 and prepares c4.}
      Nf6 {Develop.}
      O-O
      Qc7 {Eye e5 and h2.}
      Qe2
      d6 {Control e5.}
      c4 {White builds a Maróczy-type bind.}
      g6 {Fianchetto: your bishop will hit d4 and the long diagonal.}
      Nc3
      Bg7 {The bishop takes the long diagonal.}
      Nf3
      O-O {Castle. Your setup is flexible and solid.}`,
      plan: 'Play ...Nc6, ...Bd7 and ...b5 or ...e5. The g7 bishop makes White’s d4 and e5 squares hard to use.' },
    { name: '5.c4: the Maróczy setup', tag: 'Main line', pgn: `
      e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6
      c4 {White grabs space.}
      Nf6 {Develop and hit e4.}
      Nc3
      Qc7 {Flexible: eye c4 and e5.}
      a3
      b6 {The Hedgehog setup begins.}
      Be2
      Bb7 {Pressure on e4.}
      O-O
      d6 {Complete the hedgehog.}
      f3
      Nbd7 {Covers e5 and c5. ...Be7 and ...O-O follow.}`,
      plan: 'The Hedgehog: be patient, complete development, then break with ...b5 or ...d5 at the right moment.' },
    { name: '5.Nc3: the Kan with Nc3', tag: 'Main line', pgn: `
      e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6
      Nc3 {Natural development.}
      Qc7 {Eye c3, e5 and h2.}
      Bd3
      Nf6 {Develop.}
      O-O
      Bc5 {Hit the d4 knight.}
      Nb3
      Be7 {The bishop returns, having gained time.}
      f4
      d6 {Control e5.}`,
      plan: 'Play ...Nc6, ...b5 and ...Bb7. Your king castles short when White’s attack is contained.' },
    { name: 'Alapin: 2.c3', tag: 'Anti-Sicilian', pgn: `
      e4 c5 Nf3 e6
      c3 {White wants d4 with a pawn.}
      d5 {Strike the center at once.}
      exd5
      exd5 {Free your c8 bishop.}
      d4
      Nc6 {Pressure d4.}
      Be2
      Nf6 {Develop.}
      O-O
      Be7 {Calm development; equal and comfortable.}`,
      plan: 'Castle, play ...cxd4 at the right moment to give White an isolated pawn, and develop with ...Bg4 or ...Be6.' },
  ]
},
{
  id: 'alekhine-defense', name: 'Alekhine Defense', side: 'b', group: 'vs-e4', eco: 'B02–B05', level: 2,
  style: ['Hypermodern', 'Provocative'],
  blurb: 'Provoke White’s pawns forward with 1...Nf6, then attack the overextended center. Original, practical and underestimated.',
  about: '1...Nf6 attacks e4 immediately and invites e4–e5. White gains space with tempo, but every advanced pawn is also a target. You strike back with ...d6, ...Bg4, ...Nc6 and ...e6, hitting the center from all sides.',
  ideas: ['Provoke White’s pawns forward, then attack them.', '...d6 challenges the e5 pawn immediately.', '...Bg4 pins the f3 knight, which defends d4 and e5.', 'In the Four Pawns, ...dxe5, ...Nc6 and ...Bf5 hit the center from all sides.'],
  thumb: 'e4 Nf6 e5 Nd5',
  lines: [
    { name: 'Modern: 4.Nf3', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      Nf6 {The Alekhine: attack e4 and provoke the pawn forward.}
      e5
      Nd5 {The knight sits in the center.}
      d4
      d6 {Challenge e5 immediately.}
      Nf3
      Bg4 {Pin the knight that defends e5 and d4.}
      Be2
      e6 {Solid; open the f8 bishop.}
      O-O
      Be7 {Prepare to castle.}
      h3
      Bh5 {Keep the pin.}
      c4
      Nb6 {The knight retreats to b6, eyeing c4.}
      Nc3
      O-O {Castle. Next: ...d5 or ...Nc6 and ...dxe5.}`,
      plan: 'Pressure the center with ...Nc6, ...dxe5 and ...Bf6 or ...d5 to fix it, then attack the c4 pawn with ...Na5 or ...Nc6–a5.' },
    { name: 'Exchange: 4.c4 5.exd6', tag: 'Main line', pgn: `
      e4 Nf6 e5 Nd5 d4 d6
      c4 {White kicks the knight.}
      Nb6 {Retreat to b6, where the knight eyes c4 and d5.}
      exd6 {The Exchange Variation.}
      cxd6 {Recapture toward the center; a Sicilian-like structure.}
      Nc3
      g6 {Fianchetto: the bishop will hit d4.}
      Be3
      Bg7 {Long diagonal.}
      Rc1
      O-O {Castle. ...Nc6, ...e5 and ...Bf5 follow.}`,
      plan: 'Pressure d4 with ...Nc6, ...e5 and ...Bg4. White’s c4 pawn is also a target for ...Na5 or ...Nb6.' },
    { name: 'Four Pawns Attack', tag: 'Main line', pgn: `
      e4 Nf6 e5 Nd5 d4 d6 c4 Nb6
      f4 {The Four Pawns Attack: White builds a massive center.}
      dxe5 {Open the center.}
      fxe5
      Nc6 {Pressure e5 and d4.}
      Be3
      Bf5 {Develop actively.}
      Nc3
      e6 {Solid; open the f8 bishop.}
      Nf3
      Be7 {Prepare ...O-O and ...f6 to attack the center.}`,
      plan: 'Castle, then hit the center with ...f6 or ...Bg4 and ...Nb4. White’s big center is also a big target.' },
    { name: '2.Nc3: the Scandinavian twist', tag: 'Sideline', pgn: `
      e4 Nf6
      Nc3 {White protects e4.}
      d5 {Strike the center.}
      e5
      d4 {Counterattack with tempo!}
      exf6
      dxc3 {Recapture.}
      fxg7
      cxd2+ {Check — take another pawn with tempo.}
      Bxd2
      Bxg7 {Material is level and the position is open.}`,
      plan: 'An open position with equal material. Develop quickly with ...Nc6, ...Bf5 and ...Qd7, and castle long.' },
  ]
},
{
  id: 'petrov-defense', name: 'Petrov Defense', side: 'b', group: 'vs-e4', eco: 'C42–C43', level: 2,
  style: ['Solid', 'Symmetrical'],
  blurb: 'Meet 1.e4 e5 2.Nf3 with a counterattack instead of a defense. Rock-solid at every level — and you skip the Ruy Lopez and Italian entirely.',
  about: '2...Nf6 counterattacks e4 instead of defending e5. After 3.Nxe5 d6 4.Nf3 Nxe4 you reach a symmetrical, healthy position where precise development equalizes. You also learn the answers to 3.d4, 3.Nc3 and the Four Knights.',
  ideas: ['Counterattack e4 instead of defending e5.', 'Never 3...Nxe4? 4.Qe2!: kick the e5 knight first with ...d6.', 'The e4 knight is your trump; support it with ...d5.', 'In the Four Knights lines, ...Bb4 and ...d5 give you active play.'],
  thumb: 'e4 e5 Nf3 Nf6',
  lines: [
    { name: 'Classical: 3.Nxe5 d6', tag: 'Main line', pgn: `
      e4 {White takes the center.}
      e5 {Mirror.}
      Nf3
      Nf6 {The Petrov: counterattack e4.}
      Nxe5
      d6 {Kick the knight first. Never 3...Nxe4? 4.Qe2!, when your knight is pinned and you lose material.}
      Nf3
      Nxe4 {Now take the pawn.}
      d4
      d5 {Support the e4 knight with a pawn.}
      Bd3
      Nc6 {Develop and hit d4.}
      O-O
      Be7 {Prepare to castle.}
      c4 {White hits d5.}
      Nb4 {Hit the d3 bishop.}
      Be2
      O-O {Castle.}
      Nc3
      Bf5 {Develop and support the e4 knight.}
      a3
      Nxc3 {Trade before the b4 knight is chased away.}
      bxc3
      Nc6 {Return to the center. Equal and solid.}`,
      plan: 'Play ...dxc4 at the right moment, ...Re8 and ...Bf6, and aim at White’s hanging pawns.' },
    { name: '5.Nc3: long castling', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4
      Nc3 {White offers a knight trade.}
      Nxc3 {Trade.}
      dxc3
      Be7 {Develop.}
      Be3
      O-O {Castle short — your king is safe from White’s attack.}
      Qd2
      Nd7 {The knight goes to f6.}
      O-O-O
      Nf6 {Defend your king and prepare ...c5 or ...Re8.}`,
      plan: 'White attacks on the kingside; you counter with ...c5, ...b5 and ...Qa5. The position is roughly equal.' },
    { name: '3.d4', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nf6
      d4 {White opens the center.}
      Nxe4 {Take e4 at once.}
      Bd3
      d5 {Support the knight.}
      Nxe5
      Nd7 {Challenge the e5 knight.}
      Nxd7
      Bxd7 {Recapture; your pieces are active.}
      O-O
      Bd6 {Develop and eye h2.}
      c4
      c6 {Support d5.}
      cxd5
      cxd5 {Recapture and keep a strong center.}
      Nc3
      Nxc3 {Trade.}
      bxc3
      O-O {Castle. Equal and active.}`,
      plan: 'Play ...Qc7 or ...Qh4 and ...Rae8. White’s c3/d4 pawns can become targets.' },
    { name: '3.Nc3: Scotch Four Knights', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nf6
      Nc3 {White transposes to a Four Knights.}
      Nc6 {Develop.}
      d4
      exd4 {Take.}
      Nxd4
      Bb4 {Pin the c3 knight and pressure e4.}
      Nxc6
      bxc6 {Recapture toward the center.}
      Bd3
      d5 {Strike the center.}
      exd5
      cxd5 {Your center is restored.}
      O-O
      O-O {Castle.}
      Bg5
      c6 {Solid; ...Be7 and ...h6 come next.}`,
      plan: 'Equal: develop with ...Bd6 or ...Be7, ...h6 and ...Re8. Your center is a strength.' },
    { name: '4.Bb5: Spanish Four Knights', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nf6 Nc3 Nc6
      Bb5 {The Spanish Four Knights.}
      Bb4 {Mirror White’s development.}
      O-O
      O-O {Castle.}
      d3
      d6 {Solid.}
      Bg5
      Bxc3 {Trade the knight before it reaches d5.}
      bxc3
      Qe7 {Unpin and guard e5.}
      Re1
      Nd8 {Reroute the knight to e6 to challenge the g5 bishop.}
      d4
      Ne6 {Hit the g5 bishop.}`,
      plan: 'Play ...c5 or ...Rd8 and ...c6. White has the bishop pair, but your position is solid and easy to play.' },
  ]
},
];
