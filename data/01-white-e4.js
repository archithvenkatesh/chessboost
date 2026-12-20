// White repertoires after 1.e4 e5
module.exports = [
{
  id: 'italian-game', name: 'Italian Game', side: 'w', group: 'e4', eco: 'C50–C54', level: 1,
  style: ['Classical', 'Positional'],
  blurb: 'Aim at f7, build the c3–d3 center and outmaneuver Black in a slow-burning middlegame — the Italian that world champions play.',
  about: 'The modern Italian rewards patience. You develop fast (Nf3, Bc4, c3, d3, O-O), keep the center flexible, then reroute the queen’s knight Nbd2–f1–g3 toward the kingside. When everything is in place, the d3–d4 break or a queenside push with a4/b4 cracks Black open.',
  ideas: ['Bc4 puts quiet pressure on f7, the square only Black’s king defends.', 'c3 + d3 builds a sturdy center and keeps d4 in reserve.', 'The knight tour Nbd2–f1–g3 brings one more piece to the kingside.', 'a4 stops ...b5 from chasing your bishop and grabs queenside space.'],
  thumb: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3',
  lines: [
    { name: 'Giuoco Pianissimo: main line', tag: 'Main line', pgn: `
      e4 {Grab the center and open lines for your queen and light-squared bishop. 1.e4 is the most direct start in chess.}
      e5 {Black mirrors you and stakes an equal claim to the center.}
      Nf3 {Develop with a threat: the knight attacks e5 and heads toward the kingside, where your king will live.}
      Nc6 {The natural way to defend e5 while developing.}
      Bc4 {The Italian bishop. It eyes f7 — defended only by Black’s king — and controls the key d5 square.}
      Bc5 {Black copies the idea and points at your f2 square. This is the Giuoco Piano, the “quiet game”.}
      c3 {Prepares d2–d4 for a full pawn center and takes d4 away from Black’s knight.}
      Nf6 {Black develops and hits e4.}
      d3 {The Pianissimo, “very quiet”: you defend e4 with a pawn and keep d4 in reserve. The position stays rich and you outplay Black slowly.} [=O-O]
      d6 {A solid pawn on d6 supports e5.}
      O-O {King to safety first. Next your rook comes to e1 to back up the center.} [=a4,Nbd2]
      O-O
      Re1 {The rook guards e4 and clears f1 so your knight can travel d2–f1–g3.}
      a6 {Black makes room for ...Ba7 and prepares ...b5 to chase your bishop.}
      a4 {Stops ...b5 cold and gains queenside space. Your bishop keeps its beautiful diagonal.} [=Bb3]
      Ba7 {Black tucks the bishop away from future d4 or b4 pushes with tempo.}
      h3 {Prophylaxis: no ...Bg4 pin on your knight and no ...Ng4 jump toward f2.} [=Nbd2]
      h6 {Black stops Bg5 the same way.}
      Nbd2 {Your last minor piece joins the game on its way to f1 and g3.}
      Re8 {Black adds support to e5 and prepares ...Be6.}
      Nf1 {Step two of the famous knight tour: from f1 the knight jumps to g3 (or e3), eyeing f5 and h5.}
      Be6 {Black challenges your strong bishop.}
      Bxe6 {Trade on your terms: after ...Rxe6 Black’s rook is a little exposed and your structure stays healthy.} [=Bb5]
      Rxe6 {Black keeps the pawn structure intact.}
      Ng3 {The knight lands on its best square, eyeing f5. Next comes d4 or b4 depending on Black’s setup — your position is easier to play.}`,
      plan: 'You’ve completed the classic setup. Choose between d3–d4 to open the center while Black’s pieces are passive, or b4 and a5 to gain more space on the queenside. The f5 square is a dream post for your knight.' },
    { name: 'Two Knights: the modern 4.d3', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 Bc4
      Nf6 {The Two Knights Defense: Black develops and attacks e4 at once.}
      d3 {Calm and strong. You defend e4 and keep the strategic Italian structure. 4.Ng5 is sharper, but 4.d3 gives Black fewer ways to dodge your plans.}
      Be7 {A modest, Ruy Lopez-style setup. Black keeps both ...d5 and ...d6 in reserve.}
      O-O {Castle first — your plans stay the same against almost any setup.} [=c3]
      O-O
      Re1 {Protect e4 and free f1 for the knight maneuver.}
      d6
      c3 {Prepare d4 and give your bishop a retreat square on c2.}
      Na5 {Black chases your strong bishop.}
      Bb5 {Keep the bishop active. On b5 it still annoys Black and can drop back to a4 and c2.} [=Bb3]
      a6
      Ba4 {Stay on the diagonal: from a4 the bishop can reach c2, where it aims at Black’s king.}
      b5
      Bc2 {Safe on c2 and pointing at h7. You’ve reached a favorable Ruy Lopez-type structure.}
      c5 {Black grabs space on the queenside.}
      Nbd2 {Begin the knight tour toward f1 and g3.}
      Nc6 {The knight comes back to the center now that your bishop has left c4.}
      Nf1 {Heading for g3 or e3.}
      Re8
      Ng3 {Your pieces now aim at the kingside. Plans: h3 and d4, or Nf5 when the moment is right.}`,
      plan: 'A Spanish-style middlegame with your bishop on c2 eyeing h7. Prepare d3–d4 with h3 and Be3, keep Nf5 in mind, and you’ll often get a kingside initiative.' },
    { name: 'Classical center vs 4...d6', tag: 'Sideline', pgn: `
      e4 e5 Nf3 Nc6 Bc4 Bc5 c3
      d6 {Black skips ...Nf6 and props up e5. That gives you time to build the big center right now.}
      d4 {With no pressure on e4, strike at once: two central pawns side by side.}
      exd4 {Black gives up the center rather than be pushed back.}
      cxd4 {Recapture toward the center. You now own the classical e4 + d4 duo.}
      Bb6 {The bishop stays on the a7–g1 diagonal and eyes d4.}
      Nc3 {Develop and guard e4. The f3 knight protects d4.} [=O-O,h3]
      Nf6
      h3 {Stops ...Bg4, which would pin the f3 knight and add pressure to d4.}
      O-O
      O-O {Both kings are safe; you have more space and a clear plan.}`,
      plan: 'Your two central pawns give you options: e4–e5 to kick the f6 knight, or d4–d5 to cramp Black. Finish development with Be3 and Re1 first, then pick the break once Black commits.' },
    { name: 'Two Knights: 4.d3 Bc5 transposes', tag: 'Transposition', pgn: `
      e4 e5 Nf3 Nc6 Bc4 Nf6 d3
      Bc5 {Black heads for Giuoco Piano setups after all.}
      c3 {Same recipe: prepare d4 and keep Black’s knight out of d4.}
      d6
      O-O {Castle before anything else; the plans don’t change.}
      a6 {Black prepares a retreat square for the bishop.}
      a4 {Again: no ...b5 for Black.}
      O-O
      Re1 {Guard e4 and clear f1 for the knight tour.}
      Ba7
      h3 {You’ve transposed straight into the Pianissimo main line: same position, different move order. Knowing structures means move orders never confuse you.}`,
      plan: 'This is exactly the main-line Pianissimo position. Continue with Nbd2–f1–g3 and choose between the d4 and b4 expansions.' },
  ]
},
{
  id: 'ruy-lopez', name: 'Ruy Lopez', side: 'w', group: 'e4', eco: 'C60–C99', level: 2,
  style: ['Classical', 'Positional'],
  blurb: 'The Spanish torture: pressure on e5 that lasts all game. Closed main lines, the Breyer, the Anti-Marshall, the Berlin and the Open — without memorizing an encyclopedia.',
  about: '3.Bb5 attacks the knight that defends e5. It’s not a direct threat yet, but every move Black makes has to account for it. You’ll build c3 + d4, reroute your queen’s knight via d2–f1–g3, and press on whichever wing Black weakens.',
  ideas: ['Bb5 targets the defender of e5; the bishop later retreats to a4, b3 and c2, always aiming at Black’s king.', 'c3, h3 and d4: the classical center Black must keep watching.', 'Nbd2–f1–g3: the same knight tour as in the Italian.', 'h3 comes before d4 so ...Bg4 can never pin your knight.'],
  thumb: 'e4 e5 Nf3 Nc6 Bb5',
  lines: [
    { name: 'Closed Ruy: Chigorin 9...Na5', tag: 'Main line', pgn: `
      e4 {Take the center and free your bishop and queen.} e5 Nf3 {Develop with an attack on e5.} Nc6
      Bb5 {The Spanish bishop hits the c6 knight — the piece defending e5 — so Black is under quiet pressure from move three.}
      a6 {The Morphy Defense: Black asks the bishop a question right away.}
      Ba4 {Keep the pressure. 4.Bxc6 is playable, but the retreat keeps your best bishop.} [=Bxc6]
      Nf6 {Black develops and attacks e4.}
      O-O {Castling is the best way to “defend” e4: if ...Nxe4, Re1 and d4 win it back with a great position.}
      Be7 {The Closed Ruy: Black prepares to castle.}
      Re1 {Now e4 needs real protection, because ...Nxe4 would be a genuine threat. The rook handles it.}
      b5 {Black kicks the bishop and gains queenside space.}
      Bb3 {The bishop stays aimed at f7.}
      d6 {Black supports e5 and opens a diagonal for the c8 bishop.}
      c3 {Prepare d4 and give the bishop a retreat square on c2.}
      O-O
      h3 {Key prophylaxis: no ...Bg4 pin before you play d4.}
      Na5 {The Chigorin Variation: Black chases your bishop and prepares ...c5.}
      Bc2 {The bishop retreats to c2, still aimed at Black’s king.}
      c5 {Black gains space and eyes d4.}
      d4 {Now you build the classical center.}
      Qc7 {Black defends e5 again and connects the rooks.}
      Nbd2 {Start the knight maneuver toward f1.}
      cxd4 {Black releases the tension to open the c-file.}
      cxd4 {Recapture toward the center and keep the e4 + d4 duo.}
      Nc6 {The knight returns and hits d4.}
      Nb3 {The knight defends d4 and watches a5 and c5.}
      a5 {Black wants ...a4 to chase your knight.}
      Be3 {Develop and add another defender to d4. If ...a4, the knight drops back to d2 and everything holds.}`,
      plan: 'A classic Spanish middlegame with more central space for you. Typical plans: Rc1 to fight for the c-file, d4–d5 to gain space at the right moment, and a later kingside build-up with Nf1–g3.' },
    { name: 'Closed Ruy: the Breyer 9...Nb8', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3
      Nb8 {The Breyer: Black reroutes the knight to d7 to support e5 and free the c-pawn.}
      d4 {Take the center now.}
      Nbd7
      Nbd2 {Your knight heads for f1 and g3.}
      Bb7
      Bc2 {The bishop guards e4 and aims at the kingside, clearing the way for Nf1.}
      Re8
      Nf1 {The knight tour continues: f1, then g3.}
      Bf8 {Black regroups behind e5.}
      Ng3 {Now the knight eyes f5 and h5.}
      g6 {Black takes f5 and h5 away from your knight.}
      a4 {Open a second front: Black’s b5 pawn is now a target.}`,
      plan: 'The Breyer is ultra-solid, so probe both wings: a4 against b5, Bg5 and Qd2 against the kingside. Open the center with d5 or dxe5 only when your better development makes it pay.' },
    { name: 'Anti-Marshall: 8.h3', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3
      O-O {Black castles first, hinting at the Marshall Attack (8.c3 d5!), a famous pawn sacrifice with dangerous compensation.}
      h3 {The Anti-Marshall: you keep c3 in reserve, so ...d5 now simply loses a pawn without the usual compensation.} [=a4]
      Bb7
      d3 {A solid center. You keep e4 rock-solid and can still play c3 and d4 later.}
      d6
      a3 {Keeps your bishop safe from ...Na5 and ...b4 tricks and gives it a2 as a retreat.}
      Na5
      Ba2 {The bishop keeps the a2–g8 diagonal, still eyeing f7.}
      c5
      Nbd2 {The usual knight tour: d2, f1, g3.}`,
      plan: 'A slow strategic battle with no Marshall chaos. Typical plans: Nf1–g3, then c3 and d4, or Nh2–g4 for kingside play.' },
    { name: 'Berlin Defense: 4.d3', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 Bb5
      Nf6 {The Berlin Defense, Kramnik’s “Berlin Wall”. Black counterattacks e4 immediately.}
      d3 {The modern antidote: protect e4 and avoid the famous queenless Berlin endgame that follows 4.O-O Nxe4 5.d4.}
      Bc5 {Black’s most active setup.}
      c3 {Prepare d4 to hit the bishop with tempo, and give your own bishop a home on a4 or c2.}
      O-O
      O-O {King safety first; the center is stable.}
      d6
      h3 {Prophylaxis against ...Bg4. Re1, Nbd2 and Ba4–c2 follow.}
      a6
      Ba4 {Keep the bishop. From a4 it can go to c2 or b3.}
      Ba7 {Black anticipates d4.}
      Re1 {Guard e4 and free f1 for the knight.}
      Ne7 {A typical reroute: the knight heads for g6, eyeing f4 and h4.}
      Nbd2 {The knight starts its d2–f1–g3 journey.}
      Ng6
      Nf1 {The same knight tour as always — your pieces gather on the kingside.}`,
      plan: 'A slow maneuvering game with a little extra space for you. Bc2 and d4, or Ng3 and kingside expansion, are the main plans. Watch for ...Nf4 jumps once Black’s knight lands on g6.' },
    { name: 'Open Ruy: 5...Nxe4', tag: 'Sideline', pgn: `
      e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O
      Nxe4 {The Open Spanish: Black grabs e4 and plans to give it back for free development.}
      d4 {Strike at once — the center opens while your king is safe and Black’s isn’t.}
      b5 {Necessary, so that ...exd4 doesn’t run into Re1 pins.}
      Bb3 {The bishop stays on the a2–g8 diagonal and eyes d5.}
      d5 {Black supports the e4 knight with a pawn.}
      dxe5 {You regain the pawn and gain space; e5 cramps Black’s kingside.}
      Be6 {The bishop defends d5 and prepares ...Be7 and ...O-O.}
      Nbd2 {Challenge the e4 knight at once. (9.c3 is the other main move.)} [=c3]
      Nc5 {The knight retreats with an attack on your b3 bishop.}
      c3 {Give the bishop the c2 retreat and support d4 squares.}
      d4 {Black tries to break your coordination.}
      Bxe6 {Remove the bishop that holds Black’s center together.}
      Nxe6
      cxd4 {Win back the central pawn and open the c-file.}
      Ncxd4
      Ne4 {Your knight heads for c5 or d6, hitting Black’s loose squares.}`,
      plan: 'You have the e5 space-gainer and active knights. Typical plans: Be3, Qd3 and Rad1, with ideas of Nc5 or Nd6+ and pressure down the d-file.' },
  ]
},
{
  id: 'scotch-game', name: 'Scotch Game', side: 'w', group: 'e4', eco: 'C44–C45', level: 1,
  style: ['Open', 'Active'],
  blurb: 'Blow the center open on move three and play with the initiative. Less theory than the Ruy, plenty of punch.',
  about: 'With 3.d4 you challenge e5 immediately. After 3...exd4 4.Nxd4 you get a free hand in the center and quick development. The main lines feature the Mieses Variation (6.e5), where your extra space fights Black’s active pieces, and the 4...Bc5 lines where you trade knights to blunt Black’s bishop.',
  ideas: ['3.d4 opens the center before Black is ready.', 'Your d4 knight is a target — know when to trade it with Nxc6.', 'In the Mieses, e5 gains space and kicks the f6 knight.', 'Against passive setups, fast development and long castling win the race.'],
  thumb: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4',
  lines: [
    { name: 'Mieses Variation: 6.e5', tag: 'Main line', pgn: `
      e4 {Take the center.} e5 Nf3 {Develop and attack e5.} Nc6
      d4 {The Scotch: hit e5 right away and open the center.}
      exd4 {Practically forced — anything else hands you the center for free.}
      Nxd4 {Recapture with the knight; it’s centralized and Black no longer has a pawn on e5.}
      Nf6 {Black develops and attacks e4.}
      Nxc6 {Trade first: Black must recapture with the b-pawn, away from the center.} [=Nc3]
      bxc6
      e5 {The Mieses: kick the f6 knight and grab space.}
      Qe7 {The best reply — Black pins your e5 pawn against your king.}
      Qe2 {Unpin and defend e5. The queens now stare at each other down the e-file.}
      Nd5
      c4 {Hit the knight immediately.}
      Ba6 {Black pins c4 to your queen: cxd5?? Bxe2 would lose your queen. This is the critical Mieses position.}
      b3 {Shore up c4 so the pin can’t cost you a pawn. Bb2, g3 and Bg2 come next.}`,
      plan: 'Develop with Bb2, g3, Bg2 and O-O. Black usually tries ...g6/...Bg7 or ...O-O-O with pressure on e5. Your trumps: space, a healthier pawn structure and a strong kingside majority.' },
    { name: 'Classical: 4...Bc5 5.Nxc6', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 d4 exd4 Nxd4
      Bc5 {The Classical Scotch: Black develops with tempo on your d4 knight.}
      Nxc6 {Trade the attacked knight first, so Black has to decide how to recapture.}
      Qf6 {Black’s trick: the queen and bishop together threaten mate on f2.}
      Qd2 {Covers f2 along the second rank and keeps the queen flexible.}
      dxc6 {Black opens lines for the queen’s bishop.}
      Nc3 {Develop and prepare Na4 to win the bishop pair.}
      Be6
      Na4 {Hit the c5 bishop: you’re happy to trade a knight for Black’s best piece.}`,
      plan: 'Once you take on c5 (or the bishop retreats), you keep the bishop pair and a healthy kingside majority. Bd3, O-O and f4–f5 are typical.' },
    { name: 'Early trade: 4...Nxd4', tag: 'Sideline', pgn: `
      e4 e5 Nf3 Nc6 d4 exd4 Nxd4
      Nxd4 {Black trades knights, but it only helps your queen centralize.}
      Qxd4 {Your queen lands on a dominant square and can’t be hit by a knight on c6 anymore.}
      Nf6
      Nc3 {Develop and protect e4.}
      Be7
      Bc4 {Develop with an eye on f7. Bg5 and long castling are next.}
      O-O
      Bg5 {Pin the knight and add pressure.}
      d6
      O-O-O {Castle long: your rooks join the center and a kingside pawn storm becomes possible.}`,
      plan: 'You lead in development and control the center. Push f4 and e5, or storm with h4–g4–g5. Black is solid but passive.' },
    { name: 'Mieses: 8...Nb6', tag: 'Sideline', pgn: `
      e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4
      Nb6 {Black retreats the knight instead of pinning with ...Ba6.}
      Nd2 {Develop toward f3, where the knight protects e5.}
      Qe6 {Black piles up on e5.}
      b3 {Prepare Bb2, adding another defender of e5.}
      a5 {Black wants ...a4 to undermine your queenside.}
      Bb2 {e5 is solid; Nf3 or Ne4 and g3 come next.}`,
      plan: 'Keep e5 alive with Bb2 and Nf3, castle, and use your space. If Black ever trades on e5, your pieces flood into the center.' },
  ]
},
{
  id: 'vienna-game', name: 'Vienna Game', side: 'w', group: 'e4', eco: 'C25–C29', level: 1,
  style: ['Aggressive', 'Gambit'],
  blurb: '2.Nc3 and then f2–f4: a flexible system that turns into a kingside attack. For players who want to fight from move two.',
  about: 'The Vienna keeps the f-pawn free to advance. Against 2...Nf6 you strike with the Vienna Gambit 3.f4; against 2...Nc6 you develop with Bc4 and prepare f4 later. The recurring theme: open the f-file and attack.',
  ideas: ['2.Nc3 supports e4 and keeps f2–f4 available.', 'f4 is the key lever: it opens the f-file for your rook.', 'After ...d5, e5 kicks the f6 knight and gains space.', 'Your king castles short behind the open f-file.'],
  thumb: 'e4 e5 Nc3 Nf6 f4',
  lines: [
    { name: 'Vienna Gambit: 3...d5', tag: 'Main line', pgn: `
      e4 {Take the center.} e5
      Nc3 {The Vienna: support e4 and keep the f-pawn free to advance.}
      Nf6 {The most popular reply, hitting e4.}
      f4 {The Vienna Gambit! Challenge e5 at once and prepare to open the f-file.}
      d5 {Black’s best answer: counterattack in the center.}
      fxe5 {Take on e5: now the f6 knight is attacked and must move.}
      Nxe4 {Black centralizes the knight.}
      Nf3 {Develop and protect e5. Your plan is d4, Bd3 and O-O.}
      Be7 {Black prepares to castle.}
      d4 {Grab the center. The e5 pawn is now solidly supported.}
      O-O
      Bd3 {Develop with pressure on the e4 knight.}
      f5 {Black props up the knight.}
      exf6 {Capture en passant to open lines.}
      Bxf6 {Black’s bishop now eyes d4.}
      O-O {Castle — your rook is already on the half-open f-file.}`,
      plan: 'An open fight where you have a healthy center and active pieces. Typical plans: Ne2 or c4 to undermine d5, Bf4, and pressure down the f-file.' },
    { name: 'Vienna Gambit: 3...exf4?! 4.e5', tag: 'Punish it', pgn: `
      e4 e5 Nc3 Nf6 f4
      exf4 {Taking the pawn is a mistake: your center grows with tempo.}
      e5 {Kick the knight! It has no good square.}
      Ng8 {The knight has to go home. (4...Qe7 5.Qe2 Ng8 6.Nf3 is similar.)}
      Nf3 {Develop and prepare d4. You’ll win the f4 pawn back easily.}
      d6
      d4 {A massive center. Bxf4 next regains the pawn with a huge lead in development.}`,
      plan: 'Recapture on f4 with the bishop, develop with Bd3 or Bc4 and Qe2, and castle. Black’s pieces are undeveloped while yours are ready to attack.' },
    { name: '2...Nc6: the Bc4 setup', tag: 'Main line', pgn: `
      e4 e5 Nc3
      Nc6 {Black develops and keeps options open.}
      Bc4 {The Vienna bishop eyes f7.}
      Nf6
      d3 {Solid: protect e4 and open the c1 bishop.}
      Bb4 {Black pressures your c3 knight.}
      Bg5 {Pin the knight in return: Black’s f6 knight shields the queen.}
      h6
      Bxf6 {Trade before Black can chase the bishop.}
      Bxc3+ {Black inserts the check to double your c-pawns.}
      bxc3 {Recapture toward the center; the doubled pawns cover d4.}
      Qxf6
      Ne2 {The knight goes to e2 so the f-pawn stays free to advance.}
      d6
      O-O {Castle, then f2–f4 opens the f-file.}`,
      plan: 'Your doubled c-pawns control d4, and f2–f4 opens lines toward Black’s king. Ng3 and Qe1–g3 or a quick f4–f5 are typical.' },
  ]
},
{
  id: 'kings-gambit', name: 'King’s Gambit', side: 'w', group: 'e4', eco: 'C30–C39', level: 2,
  style: ['Gambit', 'Aggressive'],
  blurb: 'The romantic’s weapon: give a pawn on move two, rip open the f-file and hunt the king. Sound enough for club play and great fun.',
  about: '2.f4 offers a pawn to deflect Black’s e5 pawn so you can build the ideal e4 + d4 center and open the f-file. Accept it and you get the initiative; decline it and you still get a fighting position. Knowing the key ideas (Nf3 to stop ...Qh4+, h4 against ...g5, Bxf4 to regain the pawn) matters more than memorizing deep lines.',
  ideas: ['Nf3 early stops the annoying ...Qh4+.', 'h4 undermines Black’s ...g5 pawn chain.', 'Regain the f4 pawn with Bxf4 when it’s safe.', 'The open f-file and Bc4 make f7 a permanent target.'],
  thumb: 'e4 e5 f4',
  lines: [
    { name: 'Kieseritzky: 3...g5 4.h4', tag: 'Main line', pgn: `
      e4 {Take the center.} e5
      f4 {The King’s Gambit! Offer a pawn to deflect e5 and open the f-file.}
      exf4 {Black accepts.}
      Nf3 {Develop and stop ...Qh4+, the move that makes the gambit dangerous for you.}
      g5 {Black defends the extra pawn with another pawn.}
      h4 {Hit the g5 pawn immediately to break up Black’s kingside chain.}
      g4 {Black kicks your knight.}
      Ne5 {The Kieseritzky: the knight jumps to a strong central square, eyeing g4 and f7.}
      Nf6 {Solid: counterattack e4 and guard h5.}
      d4 {Build the center and open your bishop’s path to f4.}
      d6
      Nd3 {Retreat, but keep the knight pointed at f4.}
      Nxe4 {Black grabs another pawn.}
      Bxf4 {Regain the f4 pawn with a lead in development and pressure on the loose kingside.}
      Bg7
      c3 {Secure d4 and prepare Qe2.}
      Qe7
      Qe2 {Meet the queen on the e-file; Nd2 comes next.}`,
      plan: 'You’re a pawn down but Black’s kingside is full of holes. Finish with Nd2 (to challenge the e4 knight) and long castling, then target the g4 and h-pawns.' },
    { name: 'Fischer Defense: 3...d6', tag: 'Main line', pgn: `
      e4 e5 f4 exf4 Nf3
      d6 {The Fischer Defense: Black covers e5 and plans ...g5 to keep the pawn.}
      d4 {Take the center while Black is undeveloped.}
      g5
      h4 {Undermine the g5 pawn before Black consolidates.}
      g4
      Ng1 {A surprising retreat. The knight returns via e2 or h3, and you’ll regain f4 with a big center.}`,
      plan: 'Play Bxf4 (after Nh3 or Ne2), Nc3 and Bc4 or Bd3. You get a big center and a lead in development for the pawn; Black’s kingside pawns are overextended.' },
    { name: 'Modern Defense: 3...d5', tag: 'Main line', pgn: `
      e4 e5 f4 exf4 Nf3
      d5 {The Modern Defense: Black returns the pawn to free their game.}
      exd5 {Take: you open the e-file and win a central pawn back.}
      Nf6 {Black develops and eyes d5.}
      Bb5+ {Check first to disrupt Black’s development.}
      c6
      dxc6 {Take the pawn: now Black is the one down material for a moment.}
      Nxc6
      d4 {Take the center. Material is level and Black’s f4 pawn is a long-term target.}`,
      plan: 'Castle, then win the f4 pawn with Bxf4 or play c4 and Nc3. Your pieces come out fast, and Black’s f4 pawn often falls.' },
    { name: 'Falkbeer: 2...d5 3.exd5 exf4', tag: 'Transposition', pgn: `
      e4 e5 f4
      d5 {The Falkbeer Countergambit: Black hits back in the center instead of accepting.}
      exd5 {Take: your d5 pawn is well placed.}
      exf4 {Black now captures on f4.}
      Nf3 {Develop and stop ...Qh4+.}
      Nf6
      Bb5+ {Check first, before Black can play ...Nxd5.}
      c6
      dxc6 {Win the c6 pawn; Black recaptures.}
      Nxc6
      d4 {You’ve transposed into the Modern Defense line: same position, different order.}`,
      plan: 'This is the Modern Defense position. Castle, win back the f4 pawn and use your central majority.' },
    { name: 'Falkbeer: 3...e4', tag: 'Sideline', pgn: `
      e4 e5 f4 d5 exd5
      e4 {The classic Falkbeer: Black sacrifices a pawn to cramp you.}
      d3 {Hit the advanced pawn immediately.}
      Nf6
      dxe4 {Take it.}
      Nxe4
      Nf3 {Develop and keep the extra d5 pawn protected by your queen later.}
      Bc5 {Black stops you from castling short for now.}
      Qe2 {Pin the e4 knight against Black’s king.}
      Bf5
      Nc3 {Add a second attacker on e4.}
      Qe7
      Be3 {Challenge Black’s strongest piece and unpin your king.}`,
      plan: 'You’re a pawn up (the d5 pawn). Trade off the active pieces, castle long and keep the extra pawn.' },
  ]
},
{
  id: 'four-knights', name: 'Spanish Four Knights', side: 'w', group: 'e4', eco: 'C48–C49', level: 1,
  style: ['Solid', 'Classical'],
  blurb: 'Natural development, a lasting pin, and a few well-known tricks that win material. The easiest 1.e4 e5 system to learn.',
  about: 'After 1.e4 e5 2.Nf3 Nc6 3.Nc3 Nf6 4.Bb5 you develop simply and look for Bg5 pins and the d4 break. It’s low-theory, but it has teeth — the Tarrasch trap still catches players today.',
  ideas: ['Develop both knights before committing the bishops.', 'Bb5 pressures c6, the defender of e5.', 'Bg5 pins Black’s f6 knight to the queen.', 'The d4 break opens the center once you’re castled.'],
  thumb: 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5',
  lines: [
    { name: 'Symmetrical: 4...Bb4', tag: 'Main line', pgn: `
      e4 {Take the center.} e5 Nf3 {Develop and attack e5.} Nc6
      Nc3 {Develop the second knight before committing the bishop.}
      Nf6 {The Four Knights.}
      Bb5 {The Spanish Four Knights: pressure on c6 again, just like the Ruy Lopez.}
      Bb4 {Black copies you.}
      O-O {Castle — the pin on c3 isn’t dangerous yet.}
      O-O
      d3 {Solid: protect e4 and open the c1 bishop.}
      d6
      Bg5 {The classic pin: Black’s f6 knight is stuck in front of the queen.}
      Bxc3 {Black removes your c3 knight before it becomes useful.}
      bxc3 {Recapture toward the center; your c-pawns help control d4.}
      Qe7 {Black steps out of the pin and guards e5.}
      Re1 {Prepare d4 and add support to e4.}
      Nd8 {Black reroutes the knight to e6 to challenge your bishop.}
      d4 {Strike in the center now that Black’s knight has left c6.}
      Ne6
      Bc1 {Retreat, but keep the bishop pair — it’ll be strong once the position opens.}`,
      plan: 'You have the bishop pair and central control. Typical plans: Bf1 to cover the king, a4–a5 on the queenside, and Nh4–f5 ideas.' },
    { name: 'Rubinstein: 4...Nd4 5.O-O', tag: 'Main line', pgn: `
      e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5
      Nd4 {The Rubinstein Defense: Black hits your bishop and knight and offers a pawn.}
      O-O {Castle calmly. If Black takes on b5 you get a lead in development.}
      Nxb5
      Nxb5 {Recapture; your knight will return to c3.}
      c6
      Nc3 {The knight returns to the center.}
      d6
      d4 {Strike in the center now that Black has spent time on knight moves.}
      Qc7
      h3 {Stop ...Bg4 before it pins your knight.}
      Be7
      Re1 {Calm, harmonious development; you have more space.}`,
      plan: 'Your pieces are better coordinated. Typical plans: Bg5 or Be3, Qd2 and Rad1, keeping the center under control.' },
    { name: '4...d6: the passive setup', tag: 'Sideline', pgn: `
      e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5
      d6 {Solid but passive: Black supports e5.}
      d4 {Seize the center while Black is passive.}
      Bd7 {Black unpins the c6 knight in time.}
      O-O {Castle and keep the tension in the center.}
      Be7
      Re1 {Support e4 and keep the tension.}
      exd4 {Black finally releases the tension.}
      Nxd4 {Recapture centrally.}
      O-O
      Bf1 {A typical Spanish retreat: the bishop guards your king and you keep the space advantage.}`,
      plan: 'You have more space and the half-open d-file. Avoid trades so Black stays cramped; Bf4, Qd2 and Rad1 build up nicely.' },
    { name: 'The Tarrasch trap: 7...O-O?', tag: 'Trap', trap: true, pgn: `
      e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 d6 d4 Bd7 O-O Be7 Re1
      O-O {A natural move — and a mistake! Black loses material by force.}
      Bxc6 {Start the combination: remove the defender of e5.}
      Bxc6
      dxe5 {Open the d-file.}
      dxe5
      Qxd8 {Trade queens; the rook on e1 x-rays e5.}
      Raxd8
      Nxe5 {Win the e5 pawn — Black’s best try is to grab e4 back.}
      Bxe4
      Nxe4 {Recapture: the trade sequence continues.}
      Nxe4
      Nd3 {The key move! The knight on e4 is attacked twice, and f2–f3 will trap it.}
      f5
      f3 {The knight on e4 is trapped.}
      Bc5+
      Nxc5 {Take the checking bishop.}
      Nxc5
      Bg5 {Hit the d8 rook. Wherever it goes, Be7 forks the f8 rook and c5 knight — you win the exchange.}`,
      plan: 'After the rook moves, Be7 forks the f8 rook and the c5 knight. You come out an exchange up in a simple endgame.' },
  ]
},
];
