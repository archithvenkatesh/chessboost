// White repertoires with 1.d4, 1.c4 and 1.Nf3
module.exports = [
{
  id: 'london-system', name: 'London System', side: 'w', group: 'd4', eco: 'D02, A46, A48', level: 1,
  style: ['System', 'Solid'],
  blurb: 'One setup against everything: d4, Bf4, e3, c3, Nbd2, Bd3. Low theory, sturdy positions and a ready-made kingside plan.',
  about: 'The London’s power is consistency. You build the same pyramid — pawns on c3, d4 and e3 with your dark-squared bishop outside the chain on f4 — then choose between an Ne5 + f4 attack or a slow squeeze depending on what Black does.',
  ideas: ['Bf4 comes out BEFORE e3, so the bishop isn’t locked in.', 'The c3–d4–e3 pyramid gives Black nothing to bite on.', 'Know the ...Qb6 trick against b2: Qb3 or Qc1 handles it.', 'Ne5 + f4 is the attacking setup; h3 gives the bishop a retreat.'],
  thumb: 'd4 d5 Bf4 Nf6 e3',
  lines: [
    { name: 'vs ...d5 and ...e6: the Ne5 + f4 attack', tag: 'Main line', pgn: `
      d4 {Take the center with the queen’s pawn.}
      d5
      Bf4 {The London bishop comes out first — before e3 locks it in.} [=Nf3]
      Nf6
      e3 {Build the base of the pyramid and open the f1 bishop.}
      e6
      Nf3 {Develop toward e5 and protect d4.}
      c5 {Black’s most principled plan: hit the center.}
      c3 {Complete the pyramid; d4 is rock-solid.}
      Nc6
      Nbd2 {The knight supports e4 and keeps c3 company.}
      Bd6 {Black challenges your best bishop.}
      Bg3 {Keep the bishop. If ...Bxg3, hxg3 opens the h-file for your rook.}
      O-O
      Bd3 {The bishop aims at h7 — Black’s king is now the target.}
      b6 {Black prepares ...Bb7.}
      Ne5 {Jump into e5, supported by d4, eyeing c6, d7 and f7.}
      Bb7
      f4 {The “Stonewall London”: the e5 knight is cemented and you prepare Qf3, g4 and Rh3 for a kingside attack.}`,
      plan: 'With Ne5 and f4 you’re set to attack. Typical continuation: Qf3 and g4–g5 to kick the f6 knight, then Qh3 or Rf3–h3. If Black trades on e5, recapture with the f-pawn to open the f-file.' },
    { name: 'vs ...Bf5: trade the good bishop', tag: 'Main line', pgn: `
      d4 d5 Bf4 Nf6 e3
      Bf5 {Black mirrors your setup with the light-squared bishop.}
      Bd3 {Offer the trade: Black’s f5 bishop is their best minor piece.}
      Bxd3
      Qxd3 {Recapture with the queen; it eyes b5 and h7.}
      e6
      Nf3 {Natural development.}
      c5
      c3 {The pyramid again.}
      Nc6
      Nbd2 {Support the e4 break.}
      Bd6
      Bg3 {Keep your bishop; trading on g3 would open your h-file.}
      O-O
      O-O {Castle. With the light bishops gone, e3–e4 is your main break.}`,
      plan: 'Prepare e3–e4 with Rfe1 or Rae1. When it lands, Black’s d5 pawn is under fire and your pieces get the center.' },
    { name: 'vs the early ...Qb6 trick', tag: 'Must know', pgn: `
      d4 d5 Bf4 Nf6 e3
      c5 {Black hits d4 at once.}
      c3 {Support d4 with a pawn.}
      Qb6 {The famous attack on b2.}
      Qb3 {The simplest answer: offer a queen trade. After ...Qxb3, axb3 opens your a-file.}
      c4 {Black gains space with tempo on your queen.}
      Qc2 {The queen retreats to a good square, still covering b2 — and it eyes f5, so ...Bf5 would just lose a bishop.}
      Nc6
      Nd2 {Develop and prepare e4 or b3.}
      g6 {Black prepares ...Bf5, now protected by the g6 pawn.}
      Ngf3 {Both knights are out.}
      Bf5 {The bishop hits your queen.}
      Qc1 {Back to c1, still guarding b2. Next: b3 to break up Black’s c4 chain, or Be2, O-O and e3–e4.}`,
      plan: 'Black’s ...c4 grabbed space but released the pressure on d4. Undermine the chain with b3, or prepare e4. Your queen will come back to life on a3 or c2 later.' },
    { name: 'vs King’s Indian setups', tag: 'Main line', pgn: `
      d4
      Nf6
      Bf4 {Same move, same plan, whatever Black does.}
      g6 {Black aims for a King’s Indian fianchetto.}
      e3 {Build the pyramid.}
      Bg7
      Nf3 {Develop and keep e5 under control.}
      O-O
      Be2 {Modest but solid; the bishop stays clear of ...e5 forks.}
      d6
      h3 {Give the bishop h2 against ...Nh5, and stop ...Bg4.}
      c5
      c3 {Hold d4 with a pawn.}
      b6
      O-O {Castle; the setup is complete.}
      Bb7
      Nbd2 {The knight covers e4 and c4. Plans: a4–a5 or Qb3 queenside pressure.}`,
      plan: 'Against the King’s Indian setup, keep it compact: Re1, a4 and sometimes Bh2 + e4. Black’s ...e5 break is met by dxe5, opening the d-file for your rooks.' },
    { name: 'vs 2...c5: trade queens, win the a-file', tag: 'Sideline', pgn: `
      d4 Nf6 Bf4
      c5 {Black strikes at d4 straight away.}
      c3 {Support d4 with a pawn; the pyramid appears early.}
      Qb6 {Black eyes b2.}
      Qb3 {Offer the trade. Black’s queen was the only piece doing anything.}
      Qxb3
      axb3 {Recapture toward the center: your rook already controls the half-open a-file.}
      cxd4
      cxd4 {A symmetrical structure, but your a-file and extra center control give you the easier game.}
      Nc6
      e3 {Solid. Bb5, Nc3 and Ke2 follow in a comfortable endgame-like position.}`,
      plan: 'A queenless middlegame where your rook on the a-file and active bishops give a lasting edge. Play Nc3, Bb5 and Ke2; target a7 and the c-file.' },
  ]
},
{
  id: 'queens-gambit', name: 'Queen’s Gambit', side: 'w', group: 'd4', eco: 'D06–D69', level: 2,
  style: ['Classical', 'Positional'],
  blurb: 'The classical way to play 1.d4: c4 pressure, central control and well-defined plans against the QGD, QGA, Slav and Albin.',
  about: '2.c4 offers a wing pawn to pull Black’s d-pawn away from the center. Black can decline (the QGD), take (the QGA) or support d5 with ...c6 (the Slav). You get clear plans in each structure: the minority attack in the Carlsbad, the e4 center against the QGA and the e4 break in the Slav.',
  ideas: ['c4 attacks d5 from the side, fighting for the center without losing anything.', 'In the Carlsbad structure, the minority attack (b4–b5) creates a weak c6 pawn.', 'Against the QGA, e4 takes the full center.', 'In the Slav, a4 stops Black from keeping the c4 pawn.'],
  thumb: 'd4 d5 c4',
  lines: [
    { name: 'QGD: Exchange Variation (Carlsbad)', tag: 'Main line', pgn: `
      d4 {Take the center.}
      d5
      c4 {The Queen’s Gambit: offer a wing pawn to deflect Black’s center pawn.}
      e6 {The Queen’s Gambit Declined: solid support for d5.}
      Nc3 {Develop and add a second attacker on d5.}
      Nf6
      cxd5 {The Exchange Variation fixes the pawn structure (the Carlsbad) and gives you clear plans.}
      exd5
      Bg5 {Pin the knight and develop actively.}
      Be7
      e3 {Open the f1 bishop.}
      c6 {Black secures d5.}
      Qc2 {Prevent ...Bf5, which would trade off Black’s problem bishop, and prepare Bd3.}
      Nbd7
      Bd3 {The bishop eyes h7 and keeps ...Bf5 off the board.}
      O-O
      Nge2 {The modern setup: e2 keeps the f-pawn free, so f3 and e4 become possible.}
      Re8
      O-O {Castle short. Now choose: the minority attack (b4–b5) or f3 + e4.}`,
      plan: 'Two classic plans: the minority attack (Rab1, b4–b5) to leave Black with a weak c6 pawn, or f3 and e3–e4 for a central breakthrough. Both are low-risk and long-term.' },
    { name: 'QGA: 3.e4 center', tag: 'Main line', pgn: `
      d4 d5 c4
      dxc4 {The Queen’s Gambit Accepted: Black takes, but can’t keep the pawn.}
      e4 {The most ambitious answer: grab the full center. Bxc4 regains the pawn later.}
      e5 {Black’s best counter: hit d4 immediately.}
      Nf3 {Develop and attack e5.}
      exd4
      Bxc4 {Regain the pawn with a bishop that eyes f7.}
      Bb4+
      Nbd2 {Block the check with a piece that’s heading to b3 to win back d4.}
      Nc6
      O-O {Castle. The d4 pawn isn’t going anywhere.}
      Nf6
      e5 {Kick the knight and gain space.}
      Nd5
      Nb3 {Now Nbxd4 regains the pawn with a nice, active position.}`,
      plan: 'Win back d4 with Nbxd4, keep the e5 space-gainer, and play on the kingside with Qe2, Rd1 and Bg5.' },
    { name: 'Slav: main line with a4', tag: 'Main line', pgn: `
      d4 d5 c4
      c6 {The Slav: support d5 while keeping the c8 bishop free.}
      Nf3 {Develop and keep options.}
      Nf6
      Nc3 {Add pressure on d5.}
      dxc4 {The main line: Black takes and hopes to keep the pawn with ...b5.}
      a4 {Stop ...b5 so Black can’t hold the c4 pawn.}
      Bf5 {Black develops the bishop outside the pawn chain.}
      e3 {Open the f1 bishop to win back c4.}
      e6
      Bxc4 {Regain the pawn; your position is a little freer.}
      Bb4
      O-O {Castle — the pin on c3 is harmless.}
      O-O
      Qe2 {Prepare e3–e4, the central break that makes the Slav main line tick.}`,
      plan: 'Play e3–e4 (often after Nh4 to chase the f5 bishop), gaining central space. Black will try ...Nbd7, ...Bg4 or ...Ne4 to stop it.' },
    { name: 'Albin Countergambit: 2...e5', tag: 'Sideline', pgn: `
      d4 d5 c4
      e5 {The Albin: Black gambits a pawn for a cramping d4 wedge.}
      dxe5 {Take it.}
      d4 {Black’s pawn advances with space.}
      Nf3 {Develop, guard e5 and stay away from tricks. (4.e3?? runs into the Lasker trap.)}
      Nc6
      g3 {Fianchetto: the g2 bishop will hit Black’s queenside and the d4 pawn.}
      Be6 {Black hits c4.}
      Nbd2 {Protect c4 with the knight.}
      Qd7
      Bg2 {The bishop takes the long diagonal.}
      O-O-O {Black castles long for an attack.}
      O-O {Castle; you’re a pawn up with a safe king and play on the queenside.}`,
      plan: 'You’re a pawn up. Play Qa4, b4–b5 and Rb1 to attack Black’s king on the queenside before their kingside storm arrives.' },
    { name: 'QGA: 3...Nf6 4.e5', tag: 'Sideline', pgn: `
      d4 d5 c4 dxc4 e4
      Nf6 {Black attacks e4 instead of the center.}
      e5 {Gain space with tempo.}
      Nd5
      Bxc4 {Regain the pawn.}
      Nb6 {Black attacks your bishop.}
      Bb3 {Keep the bishop on the a2–g8 diagonal.}
      Nc6
      Ne2 {The knight protects d4 and goes to c3 or f4.}
      Bf5
      Nbc3 {Develop the other knight.}
      e6
      O-O {Castle with a space advantage; Be3, a4–a5 and d5 are typical plans.}`,
      plan: 'Use your extra space: a4–a5 to kick the b6 knight, Be3 and Qd2, or a well-timed d4–d5.' },
  ]
},
{
  id: 'english-botvinnik', name: 'English: Botvinnik System', side: 'w', group: 'flank', eco: 'A25–A26, A36–A37', level: 2,
  style: ['Positional', 'System'],
  blurb: 'c4, g3, Bg2, e4 and Nge2: a flank opening with a central grip that works against almost anything Black does.',
  about: 'You fianchetto the king’s bishop and clamp the center with c4 and e4, making d5 a permanent outpost. Later, f2–f4 opens the kingside for an attack. Black has few active plans against this structure.',
  ideas: ['c4 + e4 grabs the light squares; d5 becomes your outpost.', 'The g2 bishop rakes the long diagonal.', 'Knights on c3 and e2 keep the f-pawn free for f4.', 'f4–f5 is the main attacking lever.'],
  thumb: 'c4 e5 Nc3 Nc6 g3 g6 Bg2 Bg7 e4',
  lines: [
    { name: 'vs 1...e5: the Botvinnik clamp', tag: 'Main line', pgn: `
      c4 {The English: a flank pawn that controls d5.}
      e5
      Nc3 {Develop and add control of d5.}
      Nc6
      g3 {Prepare the fianchetto.}
      g6
      Bg2 {The bishop takes the long diagonal.}
      Bg7
      e4 {The Botvinnik: c4 + e4 clamp the d5 square.}
      d6
      Nge2 {The knight goes to e2 to keep the f-pawn free.}
      Nge7
      d3 {Complete the pawn chain.}
      O-O
      O-O {Castle; f4 and Nd5 are your two plans.}
      Be6
      Nd5 {Occupy the outpost. If Black takes, cxd5 opens the c-file for you.}
      Qd7
      Be3 {Develop and prepare Qd2 and f4.}`,
      plan: 'Qd2 and f4 prepare a kingside break, while b4–b5 works on the queenside. Your d5 knight is the star of the show.' },
    { name: 'vs 1...c5: Botvinnik vs symmetrical', tag: 'Main line', pgn: `
      c4
      c5 {The Symmetrical English.}
      Nc3 {Develop and control d5.}
      Nc6
      g3 {Fianchetto.}
      g6
      Bg2 {Long diagonal.}
      Bg7
      e4 {The Botvinnik setup again — d5 is yours.}
      e6 {Black stops your knight from landing on d5.}
      Nge2 {Keep the f-pawn free.}
      Nge7
      d3 {Solid; Be3 and d4 or f4 come next.}
      O-O
      O-O {King safe.}
      d6
      Be3 {Develop and prepare d4.}`,
      plan: 'Choose between d3–d4 to open the center or f4–f5 for a kingside attack. Qd2 and Rab1 with b4 are good on the queenside.' },
    { name: 'vs King’s Indian setups', tag: 'Main line', pgn: `
      c4
      Nf6
      Nc3 {Develop.}
      g6
      g3 {Fianchetto.}
      Bg7
      Bg2 {Long diagonal.}
      O-O
      e4 {The Botvinnik grip instead of transposing into a King’s Indian.}
      d6
      Nge2 {Knight to e2, f-pawn free.}
      e5
      O-O {Castle.}
      Nc6
      d3 {Solid center; f4 and Be3 follow.}`,
      plan: 'Prepare f2–f4 with Be3 and Qd2 (or h3 + f4). Black’s pieces are hemmed in by your light-square grip.' },
    { name: 'vs 2...Nf6: the Reversed Dragon', tag: 'Sideline', pgn: `
      c4 e5 Nc3
      Nf6 {Black develops the king’s knight instead.}
      g3 {Fianchetto anyway.}
      d5 {Black takes a Sicilian Dragon structure with colors reversed.}
      cxd5 {Take — a Sicilian a tempo up.}
      Nxd5
      Bg2 {Pressure on d5 and the long diagonal.}
      Nb6
      Nf3 {Develop, hitting e5.}
      Nc6
      O-O {Castle.}
      Be7
      d3 {Solid; a3 and b4 come next.}
      O-O
      a3 {Prepare b4–b5 to kick the c6 knight and attack on the queenside.}`,
      plan: 'This is a Sicilian Dragon with an extra tempo for you. Expand with b4–b5, Bb2 and Rc1, and use the half-open c-file.' },
  ]
},
{
  id: 'reti-opening', name: 'Réti Opening', side: 'w', group: 'flank', eco: 'A04–A09', level: 2,
  style: ['Hypermodern', 'Positional'],
  blurb: 'Control the center from a distance with Nf3, c4 and fianchettos. Flexible, low-theory and full of strategic squeezes.',
  about: 'The Réti hits Black’s center from the flanks. After 1.Nf3 d5 2.c4 you pressure d5 sideways and keep your options open: fianchetto bishops, b3 and Bb2, and timely central breaks. You choose the structure instead of walking into Black’s preparation.',
  ideas: ['Nf3 + c4 pressures d5 without committing your central pawns.', 'Fianchettoed bishops rake the long diagonals.', 'b3 + Bb2 aims at Black’s kingside.', 'Central breaks (d4, e4) come later, on your terms.'],
  thumb: 'Nf3 d5 c4',
  lines: [
    { name: 'Réti Gambit accepted: 2...dxc4', tag: 'Main line', pgn: `
      Nf3 {Develop and control e5 and d4 without committing a pawn.}
      d5
      c4 {The Réti: hit d5 from the side.}
      dxc4 {Black takes the pawn.}
      e3 {Open the bishop to win the pawn back.}
      Nf6
      Bxc4 {Regained, with active development.}
      e6
      O-O {Castle.}
      c5
      b3 {Prepare Bb2 on the long diagonal.}
      Nc6
      Bb2 {The bishop aims at Black’s king.}
      a6
      a4 {Stop ...b5 so Black can’t gain queenside space with tempo.}`,
      plan: 'A Queen’s Gambit Accepted structure where you keep d2–d4 in reserve. Qe2, Nc3 and Rd1 build pressure in the center.' },
    { name: 'Advance: 2...d4', tag: 'Main line', pgn: `
      Nf3 d5 c4
      d4 {Black grabs space and dares you to undermine it.}
      e3 {Undermine the d4 pawn right away.}
      Nc6
      exd4 {Take, opening the e-file.}
      Nxd4
      Nxd4 {Trade knights; Black must recapture with the queen.}
      Qxd4
      Nc3 {Develop; Be3 or Nb5 will chase the queen.}
      e5
      d3 {Solid, opening the c1 bishop.}
      Nf6
      Be3 {Develop with tempo on the queen.}`,
      plan: 'You gain time chasing Black’s queen. Be2, O-O and the f4 break give you a pleasant, active position.' },
    { name: '2...e6: double fianchetto squeeze', tag: 'Main line', pgn: `
      Nf3 d5 c4
      e6 {Black supports d5 with a QGD-style setup.}
      g3 {Fianchetto.}
      Nf6
      Bg2 {The bishop pressures d5.}
      Be7
      O-O {Castle first; the center can wait.}
      O-O
      b3 {Prepare the second fianchetto.}
      c5
      Bb2 {Both bishops now rake the center.}
      Nc6
      e3 {Solid center; d4 or cxd5 come next depending on Black’s setup.}`,
      plan: 'A flexible Catalan-like position. Nc3, Qe2 and Rd1, or cxd5 and d4 to create an isolated pawn for Black.' },
    { name: '2...c6: vs the Slav setup', tag: 'Main line', pgn: `
      Nf3 d5 c4
      c6 {A Slav-style setup.}
      b3 {Prepare Bb2 and keep the tension.}
      Nf6
      g3 {Double fianchetto.}
      Bf5
      Bg2 {The bishop eyes d5 and Black’s queenside.}
      e6
      O-O {Castle; the structure is set.}
      Nbd7
      Bb2 {Both bishops are aimed at the center; d3 and Nbd2 follow.}`,
      plan: 'Play d3, Nbd2 and Re1, then e2–e4 at the right moment to challenge Black’s center.' },
    { name: '1...Nf6: vs King’s Indian setups', tag: 'Sideline', pgn: `
      Nf3
      Nf6
      c4 {Flank pressure.}
      g6
      g3 {Fianchetto.}
      Bg7
      Bg2 {Long diagonal, mirroring Black.}
      O-O
      O-O {Castle.}
      d6
      Nc3 {Develop.}
      e5
      d3 {Solid; Rb1 and b4 start a queenside expansion.}`,
      plan: 'Rb1, a3 and b4–b5 open the queenside, where your g2 bishop and c4 pawn support the attack.' },
  ]
},
];
