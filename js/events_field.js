// Weekly football work and locker room events. See SPEC.md for the schema.
// Follow-up events have when:[] and only fire through fx.next.
(function () {
  const o = (w, text, fx) => ({ w, text, fx: fx || {} });
  const ch = (label, ...out) => ({ label, out });
  const lim = v => Math.max(0, Math.min(100, v == null ? 50 : v));
  const up = v => 0.5 + lim(v) / 25;         // 0.5 .. 4.5, rises with v
  const dn = v => 0.5 + (100 - lim(v)) / 25; // 4.5 .. 0.5, falls with v
  const tr = (c, t) => !!(c.p && c.p.traits && c.p.traits.includes(t));
  const ti = (c, t, a, b) => (tr(c, t) ? a : b);
  const mg = c => Math.abs(c.lastMargin || 0);
  const played = c => c.wins + c.losses > 0;
  const HC = ['hc'], OC = ['oc'], DC = ['dc'], HO = ['hc', 'oc'], HD = ['hc', 'dc'];

  // ------------------------------------------------------------------
  // FOOTBALL: head coach and shared
  // ------------------------------------------------------------------
  EVENTS.push(
    {
      id: 'fb_opening_script', cat: 'football', when: ['week', 'playoffs'], roles: HO, w: 2, cd: 20, scene: 'film',
      title: 'The first fifteen',
      text: "The opening script for the {opp} is due to the players tonight. Your quality control coach has charted their first-quarter calls and found they sit in the same two shells until somebody makes them move. You can attack that, or spend the script finding out what they changed.",
      choices: [
        ch('Script shots early',
          o(c => up(c.coach.off), "The second play is a deep crosser off hard run action, and {qb} has thrown it nine times by Friday. The offense walks into the weekend convinced it will score first.", { prepO: 4, morale: 1 }),
          o(2, "The shots look great against the scout team, which is not the {opp}. The short game got four reps all week and it shows.", { prepO: -1, prepD: -1 })),
        ch('Script to gather information',
          o(3, "Five formations, five motions, and a coach upstairs writing down every reaction. It is dull to practice and very useful by the second quarter.", { prepO: 2, xp: { off: 1 } }),
          o(1, "The receivers notice that none of the first eight calls are designed to go anywhere near them.", { prepO: 2, morale: -2 })),
        ch('Let {qb} pick ten',
          o(3, "He hands back a list with six quick throws, two keepers and a screen. It is not what you would have drawn up, but he knows every answer on it.", { prepO: 2, morale: 2, staff: -1 }),
          o(c => dn(c.m.staff), "He picks well. The assistants who built the original script take their notes home in silence.", { prepO: 2, staff: -3 }))
      ]
    },
    {
      id: 'fb_pads_december', cat: 'football', when: ['week'], roles: HC, w: 2.5, cd: 14, scene: 'practice',
      cond: c => c.week >= 13,
      title: 'Pads in December',
      text: c => (c.lastWin
        ? "You have one padded practice left this month and the calendar says use it now or lose it. "
        : "The run game got pushed around last week, and you have one padded practice left to do something about it. ") +
        "The trainer would like you to know that half the offensive line is held together with tape. The line coach would like you to know that he does not care.",
      choices: [
        ch('Full pads Wednesday',
          o(3, "Forty minutes of real contact. The pad level is better by the last period, and the line at the ice tubs is longer.", { prepO: 2, prepD: 3, fatigue: 5, injRisk: 0.2 }),
          o(c => dn(c.m.morale), "The hitting is honest for two periods and then the veterans start tagging off. Everybody on the field knows you saw it.", { fatigue: 4, morale: -3, culture: -1 }),
          o(1, "The nine-on-seven drill gets loud, and the young backs learn more in ten snaps than they did in November.", { prepD: 2, devAll: 1, fatigue: 5, injRisk: 0.25 })),
        ch('Shells, half speed',
          o(3, "The tempo is crisp and nobody gets hurt. You will find out Sunday whether anyone remembers how to come off the ball.", { fatigue: -2, prepO: 1, prepD: -1, morale: 1 }),
          o(1, "The line coach runs his own teaching session on the side with a sled and a grievance.", { fatigue: -1, staff: -2, prepO: 2 })),
        ch('Pads for the backups only',
          o(3, "The practice squad treats it like a playoff game. The starters watch from the sideline and laugh a bit too comfortably.", { devAll: 1, culture: -1, fatigue: -1 }),
          o(1, "A second-year guard moves a starter off his spot for three reps and the whole room sees the tape.", { devAll: 1, culture: 1, prepO: 1 }))
      ]
    },
    {
      id: 'fb_tired_legs', cat: 'football', when: ['week'], roles: HC, w: 3, cd: 10, scene: 'medical',
      cond: c => c.m.fatigue > 55,
      title: 'Top speeds are down',
      text: `The sports science lead puts the tracking report on your desk. Top speeds are down four percent across the roster and the receivers are worse. "I can give you a fast team Sunday or a well-practiced one," she says. "I would not promise both."`,
      choices: [
        ch('Cut Thursday practice',
          o(3, "The building is empty by two. Third-down install becomes a slideshow, and the legs come back.", { fatigue: -7, prepO: -2, prepD: -2, injRisk: -0.15 }),
          o(1, "Three linebackers stay anyway and walk through every check on their own in sneakers.", { fatigue: -5, prepD: 1, culture: 2 })),
        ch('Keep the schedule',
          o(3, "The work is good. By the last period the players have the look of people doing arithmetic about Sunday.", { fatigue: 4, prepO: 2, prepD: 2, injRisk: 0.2 }),
          o(1, "Two hamstrings tighten up before stretch ends and practice turns into a walkthrough on its own.", { fatigue: 2, morale: -2, injRisk: 0.3 })),
        ch('Rest only the over-30s',
          o(2, "The veterans love you. The 24-year-olds who cover every kick would like to see that memo.", { fatigue: -3, morale: -1, prepD: 1 }),
          o(c => up(c.m.culture), "The young players grumble, run harder, and get reps with the first group that they normally only see on film.", { fatigue: -3, devAll: 1 }))
      ]
    },
    {
      id: 'fb_qb_protections', cat: 'football', when: ['week', 'bye'], roles: HO, w: 2, cd: 40, subj: 'qb', scene: 'film',
      cond: c => c.p.starter !== false,
      title: 'Who sets the protection',
      text: c => "{p} wants full control of protections at the line, slides and all. At the moment the center makes the first call and the quarterback only fixes emergencies. " +
        (c.p.ex <= 2 ? "He is young for this. He has also been right about most of the blitzes he pointed out on film this month." : "He has seen every pressure look in the league at least twice and he is tired of pointing at one while the line slides away from it."),
      choices: [
        ch('Give him everything',
          o(c => up(c.p.ovr) * ti(c, 'Film junkie', 1.6, 1), "He spends the evening with the center and a stack of pressure cut-ups. By Friday they are fixing calls before the coaches do.", { p: { trust: 5, morale: 4 }, prepO: 2, next: { id: 'fb_qb_protections_kept', in: 4 } }),
          o(c => (c.p.ex <= 2 ? 4 : 1), "The first two days are a mess, with the back and the guard both blocking the same linebacker. He asks for another week with it.", { p: { trust: 4, form: -1, formW: 2 }, prepO: -2, next: { id: 'fb_qb_protections_kept', in: 4 } })),
        ch('Third downs only',
          o(3, "A fair trial. He gets the obvious passing downs, the center keeps the rest, and the communication period runs ten minutes long.", { p: { trust: 2 }, prepO: 1, xp: { off: 1 }, next: { id: 'fb_qb_protections_trial', in: 3 } }),
          o(1, "The line now has two languages and one of them is always a half-second late.", { p: { trust: 1 }, prepO: -2, next: { id: 'fb_qb_protections_trial', in: 3 } })),
        ch('The center keeps it',
          o(3, "He accepts it with the expression of a man reading a parking ticket. The line is relieved.", { p: { trust: -4, morale: -3 }, prepO: 1, morale: 1 }),
          o(c => ti(c, 'Competitor', 3, 1), "He says nothing and starts bringing his own protection notes to every meeting. The notes are good.", { p: { trust: -2, dev: 1 }, prepO: 1 }))
      ]
    },
    {
      id: 'fb_qb_protections_kept', cat: 'football', when: [], roles: HO, subj: 'qb', scene: 'film',
      title: 'A month of his own calls',
      text: "The cut-up is ready: every pressure {pl} has seen since you handed him the protections. Free rushers are down. So is the time he spends looking downfield, because he is busy running the front five like an air traffic controller.",
      choices: [
        ch('Make it permanent',
          o(c => up(c.p.ovr), "He owns it now, and the play clock stops being a problem once the line trusts his voice.", { p: { trust: 4, dev: 1 }, prepO: 2 }),
          o(2, "It holds up against ordinary fronts. The best coordinators on the schedule will have noticed how long he takes.", { p: { trust: 4 }, prepO: -1 })),
        ch('Take back early downs',
          o(3, "He argues, then sees the clock data. His first-down throws start coming out on time again.", { p: { trust: -2, form: 2, formW: 4 }, prepO: 1 }),
          o(c => ti(c, 'Wants the ball', 3, 1), "He takes it as a demotion, which is awkward because it is a small one.", { p: { trust: -5, morale: -3 } }))
      ]
    },
    {
      id: 'fb_qb_protections_trial', cat: 'football', when: [], roles: HO, subj: 'qb', scene: 'practice',
      title: 'Trial period is up',
      text: "The third-down trial with {pl} has run its course. The numbers are fine without being loud. The center has started waiting to hear him on first down too, which nobody asked for.",
      choices: [
        ch('Expand it to every down',
          o(c => up(c.p.trust), "Because it came in stages, the line treats it as normal. You get a quarterback who fixes problems and a front that expects him to.", { p: { trust: 4, dev: 1 }, prepO: 2 }),
          o(1, "He sets the wrong slide on the goal line in team period and the edge rusher taps him on the shoulder.", { p: { trust: 3, form: -1 }, prepO: -1 })),
        ch('Keep it on third down',
          o(3, "Clear roles, no arguments. It is not what he wanted, but it is what he agreed to.", { p: { trust: -1 }, prepO: 1, staff: 1 }))
      ]
    },
    {
      id: 'fb_injury_return', cat: 'football', when: ['week', 'playoffs'], roles: HC, w: 2.5, cd: 12, subj: 'injured', scene: 'medical',
      cond: c => c.p.ovr >= 72,
      title: 'The rehab calendar',
      text: c => `{p} is ahead of schedule and wants to be further ahead of it. ` +
        `The head trainer gives you both halves. "He can handle a heavier load. If it goes well he comes back sharp, and if it does not, we start the clock again."` +
        (c.playoff ? " It is January. The clock matters." : ""),
      choices: [
        ch('Push the rehab',
          o(c => ti(c, 'Ironman', 5, 2.5), "He clears every test the staff can invent and is moving at full speed two days early. He will hit the ground running when he is activated.", { p: { trust: 3, morale: 4, form: 2, formW: 4 }, flag: 'rehab_pushed', next: { id: 'fb_injury_return_pushed', in: 3 } }),
          o(2, "It swells up overnight. The trainer does not mention what he told you on Monday, which is worse than if he had.", { p: { morale: -4, inj: 2, ij: 'sprained knee', same: 1 }, staff: -3 })),
        ch('Follow the plan',
          o(3, "He hates it and does it. The pool gets a lot of angry laps.", { p: { morale: -2, trust: -1 }, staff: 2 }),
          o(c => ti(c, 'Film junkie', 4, 1), "With the extra time he sits in on game planning and starts coaching the man filling in for him.", { p: { trust: 2 }, prepO: 1, prepD: 1, culture: 1 })),
        ch('Let him decide',
          o(c => ti(c, 'Quiet pro', 4, 2), "He thinks about it overnight and picks the slower plan himself. That goes over well with everyone who has been in his position.", { p: { trust: 5 }, morale: 1 }),
          o(2, "He picks the faster plan, obviously. The medical staff feels it was asked to sign something it did not write.", { p: { trust: 4, form: 1, formW: 3 }, staff: -4, flag: 'rehab_pushed', next: { id: 'fb_injury_return_pushed', in: 3 } }))
      ]
    },
    {
      id: 'fb_injury_return_pushed', cat: 'football', when: [], roles: HC, subj: 'injured', scene: 'medical',
      title: 'Three weeks after the push',
      text: "{p} has been going hard since you let the rehab speed up. His position coach says he looks like himself. The trainer has drawn up a snap count sheet for when he plays and slides it across the desk without comment.",
      choices: [
        ch('Sign the snap count',
          o(3, "Thirty-five snaps, no arguments. He will be furious in third quarters and fresh in December.", { p: { trust: -2, form: 1, formW: 4 }, staff: 2, clr: 'rehab_pushed' })),
        ch('Turn him loose',
          o(c => ti(c, 'Ironman', 4, 2), "He goes full speed all week and looks like the best version of himself. The trainer keeps the sheet in case you want it later.", { p: { form: 3, formW: 3, trust: 3 }, staff: -1, clr: 'rehab_pushed' }),
          o(2, "He lasts two and a half practices before the same spot tightens up. The rushed month costs you most of another one.", { p: { inj: 3, ij: 'hamstring strain', same: 1, morale: -4 }, staff: -3, fans: -1, clr: 'rehab_pushed' }))
      ]
    },
    {
      id: 'fb_position_battle', cat: 'football', when: ['camp', 'pre'], roles: HC, w: 2, cd: 20, subj: 'youngster', scene: 'practice',
      cond: c => !c.p.starter && c.p.pos !== 'QB',
      title: 'A real competition',
      text: "{p} has won more one-on-ones than the man ahead of him this week, and everybody with a clipboard has the same tally. The starter at {pos} is a known quantity. {pl} is a good two weeks and a lot of ceiling.",
      choices: [
        ch('Split the first-team reps',
          o(3, "Every period becomes an audition. Both of them play faster, and the rest of the unit has to learn two sets of habits.", { p: { trust: 3, morale: 3 }, culture: 2, next: { id: 'fb_position_battle_end', in: 1 } }),
          o(1, "The incumbent takes it hard and the veterans around him take it harder.", { p: { morale: 3 }, morale: -3, next: { id: 'fb_position_battle_end', in: 1 } })),
        ch('Hand him the job now',
          o(c => up(c.p.pot) * ti(c, 'Raw', 0.6, 1.2), "He takes the first rep with the starters and does not give it back. The room can see why.", { p: { dev: 2, morale: 5, trust: 4, snaps: 1 }, morale: -1 }),
          o(2, "He plays like someone who has just been told not to mess it up.", { p: { form: -2, formW: 4, snaps: 1, trust: 2 }, morale: -2 })),
        ch('Make him earn it slower',
          o(3, "He goes back to the second group and wins those reps as well. The staff is a little embarrassed for itself.", { p: { morale: -3, dev: 1 }, morale: 1 }),
          o(c => ti(c, 'Wants the ball', 3, 1), "He asks what else he was supposed to do. It is a hard question to answer with the tally on the wall.", { p: { morale: -5, trust: -4 } }))
      ]
    },
    {
      id: 'fb_position_battle_end', cat: 'football', when: [], roles: HC, subj: 'youngster', scene: 'film',
      title: 'Somebody has to win it',
      text: "The split reps are over and the depth chart is due. {pl} graded two points higher than the starter and gave up the two worst plays. The position coach is no help, having written both names in pencil.",
      choices: [
        ch('Go with {pl}',
          o(c => up(c.p.ovr), "He won it in the open, so nobody in the room disputes it. The old starter shakes his hand and starts plotting.", { p: { dev: 2, trust: 4, morale: 5, snaps: 1 }, culture: 2 }),
          o(2, "The job is his, and so are the two worst plays, which turn up again in slightly different clothes.", { p: { form: -2, formW: 3, snaps: 1, dev: 1 }, culture: 1 })),
        ch('Go with the veteran',
          o(3, "The communication stays clean and the busts disappear. {pl} asks for the tape of every rep he lost.", { p: { morale: -4, dev: 1 }, morale: 2 }),
          o(1, "Players talk, and what they say is that the competition was decided before it started.", { p: { morale: -5, trust: -4 }, culture: -3 })),
        ch('Rotate by series',
          o(3, "Nobody loses, which means nobody is happy. The unit gets fresher legs and a little less timing.", { p: { dev: 1 }, fatigue: -2, morale: -1 }))
      ]
    },
    {
      id: 'fb_bench_slump', cat: 'football', when: ['week'], roles: HC, w: 2.5, cd: 12, subj: 'slumping', scene: 'film',
      cond: c => c.p.starter,
      title: 'The bad tape',
      text: c => "{p} has put a run of rough games on film, and the last one had a stretch your {pos} coach fast-forwarded through out of courtesy. " +
        (c.p.ovr >= 82 ? "He is still one of the best players you have. That is what makes the meeting awkward." : "The backup has been asking about his own workload in a very friendly way."),
      choices: [
        ch('Sit him this week',
          o(c => ti(c, 'Competitor', 5, 2), "He practices like he is mad at the grass. The scout team asks if somebody could calm him down.", { p: { sit: 1, form: 2, formW: 4, trust: -3, morale: -4 }, culture: 2, next: { id: 'fb_bench_slump_back', in: 1 } }),
          o(2, "He goes quiet, and his friends in the locker room go quiet with him.", { p: { sit: 1, morale: -7, trust: -6 }, morale: -2, culture: 1, next: { id: 'fb_bench_slump_back', in: 1 } })),
        ch('Stick with him publicly',
          o(3, "He exhales. The film is still the film, but his shoulders come down and he starts playing instead of steering.", { p: { trust: 6, morale: 5, form: 1, formW: 3 }, media: -1 }),
          o(c => dn(c.m.culture), "The backups were told performance decides snaps. They would like to know when that starts.", { p: { trust: 5 }, culture: -3, morale: -1 })),
        ch('Shrink his job',
          o(3, "You cut his assignment list by a third. He plays fast, and the {opp} will figure out by halftime what he is no longer being asked to do.", { p: { form: 2, formW: 2, morale: -2 }, prepO: -1, prepD: -1 }),
          o(1, "Working on six things instead of twenty exposes the technical flaw, and it was his hands the whole time.", { p: { form: 3, formW: 4, dev: 1 }, xp: { dev: 1 } }))
      ]
    },
    {
      id: 'fb_bench_slump_back', cat: 'football', when: [], roles: HC, subj: 'slumping', scene: 'office',
      title: 'After the benching',
      text: c => (c.lastWin
        ? "You won with {pl} on the sideline, which settles nothing. His replacement was fine, in the way that tap water is fine. "
        : "You lost with {pl} on the sideline, and the people who said it was a mistake have found your number. ") + "He is standing in your doorway to ask where he stands.",
      choices: [
        ch('The job is his again',
          o(c => (c.lastWin ? 2 : 4), "One week was the message and he got it. His first day back is the angriest football he has played all year.", { p: { trust: 4, form: 3, formW: 3, morale: 4 } }),
          o(2, "He takes it back without a word of thanks. The backup, who did what you asked, notices too.", { p: { trust: 1, morale: 2 }, culture: -1, morale: -1 })),
        ch('Make him win it back',
          o(c => ti(c, 'Competitor', 4, 1.5), "Practice has not been this good since camp. He takes the job back on Thursday and everyone sees it happen.", { p: { dev: 1, form: 2 }, culture: 3 }),
          o(2, "He thinks this is a trick question. His agent thinks it is worse than that.", { p: { trust: -5, morale: -5, req: 1 }, culture: 1 }))
      ]
    },
    {
      id: 'fb_trick_play', cat: 'football', when: ['week', 'playoffs'], roles: HO, w: 1.3, cd: 26, scene: 'practice',
      title: 'It is called Laundry Day',
      text: "The receivers coach has a reverse pass he has been drawing on napkins since August. In practice it has worked four times out of five, and on the fifth a tackle caught the ball by accident. He would like it in the plan for the {opp}.",
      choices: [
        ch('Put it in',
          o(c => up(c.coach.off), "The whole offense stays late to get it right. It might never be called, but there is some life in the building and the {opp} have one more thing to prepare for.", { morale: 3, prepO: 2, fatigue: 1 }),
          o(2, "It eats eleven minutes of red zone period every day. The line would like to formally withdraw from Laundry Day.", { morale: 1, prepO: -2 })),
        ch('Save it for later',
          o(3, "It goes in the drawer with a sticky note on it. The coach asks about it every morning.", { prepO: 1, staff: -1 }),
          o(1, "You run the formation without the pass, and now everyone on the schedule has to cover it honestly.", { prepO: 2, xp: { off: 1 } })),
        ch('Use it as a decoy',
          o(2, "You line up in it and run plain inside zone. The practice safeties widen by three steps, which was the entire point.", { prepO: 3, morale: -1 }),
          o(1, "The players spend all week waiting for the real one. They are quite disappointed by inside zone.", { prepO: 1, morale: -3 }))
      ]
    },
    {
      id: 'fb_special_teams_loss', cat: 'football', when: ['week'], roles: HC, w: 2.5, cd: 16, scene: 'film',
      cond: c => !c.lastWin && played(c) && mg(c) <= 7,
      title: 'A third of the game',
      text: "You lost by one score, and the coverage units gave up more than one score's worth of grass. The special teams coordinator wants two starters on kickoff and punt. The position coaches have reacted as though he asked for their cars.",
      choices: [
        ch('Give him the starters',
          o(3, "Field position gets better immediately. So does the collection of ice bags on Monday.", { prepD: 3, fatigue: 3, injRisk: 0.2, culture: 1 }),
          o(1, "One of them volunteers for a third unit. It is hard for the backups to complain about covering kicks after that.", { prepD: 2, culture: 4, fatigue: 2 })),
        ch('More practice time, same bodies',
          o(3, "Twenty extra minutes a day comes out of team period. The coverage finds its lanes and the offense finds itself a little short on third down.", { prepD: 1, prepO: -2, devAll: 1 })),
        ch('Tell him to coach better',
          o(c => dn(c.m.staff), "He nods, closes the door gently, and stops bringing you ideas.", { staff: -5, prepO: 1 }),
          o(c => up(c.coach.mgmt), "It stings, and by Wednesday he has a new punt protection that works. You did not enjoy it either.", { staff: -2, prepD: 2, xp: { mgmt: 1 } }))
      ]
    },
    {
      id: 'fb_scout_team_look', cat: 'football', when: ['week'], roles: HC, w: 1.5, cd: 24, scene: 'practice',
      cond: c => c.opp && c.opp.ovr >= 78,
      title: 'Nobody here is that fast',
      text: "The scout team is supposed to be the {opp} this week and it is not close. The kid imitating their best rusher weighs forty pounds less and is being very polite about it. Your starters are winning every rep and learning nothing.",
      choices: [
        ch('Starters against starters',
          o(3, "Good on good, two periods a day. The timing is honest for the first time in a month and the collisions are too.", { prepO: 3, prepD: 3, fatigue: 4, injRisk: 0.25 }),
          o(c => dn(c.m.morale), "It gets chippy by the second period. The special teams coach has to stand between two grown men and a water cooler.", { prepO: 2, prepD: 2, morale: -3, injRisk: 0.2 })),
        ch('Bring in a look-alike',
          o(3, "A street free agent with the right body type comes in for the week. He does the job well enough to annoy your tackles.", { prepO: 2, owner: -1, scout: 1 }),
          o(1, "The practice squad man he replaced was popular, and the equipment room hears about it before you do.", { prepO: 2, morale: -2 })),
        ch('Teach it on film instead',
          o(c => up(c.coach.off), "You slow the tape down until the rusher's first step looks human. The tackles leave with a plan.", { prepO: 2, fatigue: -2 }),
          o(2, "Film does not hit back. Everyone agrees he looks very quick.", { fatigue: -2, prepO: -1 }))
      ]
    },
    {
      id: 'fb_travel_policy', cat: 'football', when: ['week'], roles: HC, w: 1.5, cd: 50, scene: 'plane',
      cond: c => c.week >= 2 && c.week <= 9,
      title: 'The travel memo',
      text: `The operations director needs a decision on road trips for the rest of the year. Flying out Friday means better sleep and two nights of hotel ballrooms. "Saturday is cheaper," she adds, "and I am told the owner reads the invoices."`,
      choices: [
        ch('Fly out Friday',
          o(3, "The players sleep. The ballroom walkthroughs smell of carpet glue, but the legs are there on Sunday.", { fatigue: -4, owner: -2, prepO: 1 }),
          o(1, "By the second trip there is a card game with its own bylaws. The bonding is real, and so is the bill for the ballroom.", { morale: 3, fatigue: -2, owner: -3 })),
        ch('Fly out Saturday',
          o(3, "One more night at home, one more practice on your own field, and a team that gets off the bus looking for a chair.", { prepO: 1, prepD: 1, fatigue: 3, owner: 1 })),
        ch('Let the captains decide',
          o(c => up(c.m.culture), "They come back with Friday for long trips and Saturday for short ones, plus a seating chart. It is more thought than the memo had.", { morale: 3, culture: 2, owner: -1 }),
          o(c => dn(c.m.culture), "They come back split along age lines and you end up deciding it anyway, now with an audience.", { morale: -2, culture: -1 }))
      ]
    },
    {
      id: 'fb_sleep_data', cat: 'football', when: ['week', 'camp'], roles: HC, w: 1.2, cd: 45, scene: 'medical',
      title: 'Sleep scores',
      text: "The performance staff wants every player wearing a sleep tracker, with the results on a screen in the hallway. They say it cut soft-tissue problems at a college program by a fifth. Several veterans have already named the screen something you cannot put in a memo.",
      choices: [
        ch('Trackers, public board',
          o(c => up(c.m.culture), "It turns into a competition. The nose tackle leads the team with nine hours a night and will not stop bringing it up.", { fatigue: -5, morale: 2, injRisk: -0.1 }),
          o(c => dn(c.m.culture), "Trackers turn up on ankles, on headboards and, in one case, on a dog. The data is now worthless and mildly funny.", { morale: -3, culture: -2 })),
        ch('Trackers, private results',
          o(3, "About two thirds take part. The trainers catch a couple of overworked bodies early and nobody has to defend his bedtime.", { fatigue: -3, injRisk: -0.1, staff: 1 })),
        ch('Move meetings an hour later',
          o(3, "It is the simplest fix and it costs you an hour of install. The coffee budget drops by half.", { fatigue: -4, culture: -1, morale: 3 }),
          o(1, "The assistants, who still arrive at five, have some thoughts on whose sleep this was about.", { fatigue: -4, staff: -3, morale: 2 }))
      ]
    },
    {
      id: 'fb_red_zone', cat: 'football', when: ['week'], roles: HO, w: 2, cd: 26, scene: 'film',
      title: 'Settling for three',
      text: "The offense moves the ball fine until the grass runs out. Inside the ten your most common call is a fade, which is also your worst one. {qb} wants more throws off movement, and the line wants to be allowed to run somebody over.",
      choices: [
        ch('Install the movement package',
          o(c => up(c.coach.off), "Sprint-outs, a shovel pass and a boot that nobody has on film. {qb} looks happier than he has since camp.", { prepO: 3, xp: { off: 1 }, fatigue: 1 }),
          o(2, "Half the package dies the moment the tight end gets jammed. The other half is one good play, which is still one more than you had.", { prepO: 1, fatigue: 2 })),
        ch('Go heavy, run it',
          o(3, "Six linemen, two tight ends, no secrets. The line loves it, and the receivers stand on the sideline holding their helmets.", { prepO: 2, morale: 1, culture: 1 }),
          o(1, "Your receivers point out that they are not paid to watch. One of them points it out to a coach who tells you.", { prepO: 2, morale: -3 })),
        ch('Trust the kicker, fix other things',
          o(3, "The time goes to third down, where you were also bad. The drives get longer even if they still end in the same place.", { prepO: 1, prepD: 1, fans: -2 }))
      ]
    },
    {
      id: 'fb_fourth_down', cat: 'football', when: ['week'], roles: HC, w: 1.6, cd: 60, scene: 'office',
      title: 'The green light chart',
      text: `Your analytics lead has a laminated card. It says go for it on fourth and two from almost anywhere, and it says so in a pleasant shade of green. "You leave about half a win on the field each year," she says. "I made it waterproof."`,
      choices: [
        ch('Follow the card',
          o(3, "You tell the team before you tell the press. The offense likes the idea that three downs are now four.", { morale: 2, prepO: 2, next: { id: 'fb_fourth_down_called', in: 3 } }),
          o(1, "The defensive staff asks, reasonably, who will be defending the short fields.", { prepO: 2, staff: -2, next: { id: 'fb_fourth_down_called', in: 3 } })),
        ch('Card is advice, gut decides',
          o(3, "She says a number into the headset on Sunday. You nod at it like a man hearing directions he does not plan to follow.", { staff: -1, xp: { mgmt: 1 } }),
          o(c => up(c.coach.mgmt), "The number and your gut agree more often than either of you expected, and the argument on the sideline goes away.", { prepO: 1, staff: 2, xp: { mgmt: 1 } })),
        ch('Punt like a grown-up',
          o(3, "The defense appreciates eighty yards of grass. The analytics lead updates her resume in a pleasant shade of green.", { prepD: 2, staff: -2, media: -1 }))
      ]
    },
    {
      id: 'fb_fourth_down_called', cat: 'football', when: [], roles: HC, scene: 'press',
      title: 'The card gets blamed',
      text: c => (c.lastWin
        ? "You won, but the fourth-down miss at your own 40 is the only play anyone wants to discuss. "
        : "The fourth-down miss at your own 40 swung the game, and the card was on television for a full ten seconds. ") +
        `"The math was right," your analytics lead says. "The block was not." Half your staff would like the card in a drawer.`,
      choices: [
        ch('Defend it and keep going',
          o(c => up(c.m.morale), "The offense hears you take the hit for a call they failed to execute. They remember it on the next one.", { morale: 3, media: -3, fans: -2, prepO: 2 }),
          o(2, "It comes up again and it works, and now everyone was always in favor.", { media: 3, fans: 3, rep: 2 }),
          o(c => dn(c.m.owner), "The owner asks for a short explanation in writing. He would like it to be very short.", { owner: -4, media: -2 })),
        ch('Only past midfield now',
          o(3, "It is a sensible compromise that satisfies the defense and gives back about a third of the edge.", { prepD: 2, staff: 1 })),
        ch('Retire the card',
          o(3, "The noise stops overnight. The offense notices that your belief in it lasted until the first bad bounce.", { media: 2, owner: 2, morale: -3 }))
      ]
    },
    {
      id: 'fb_coordinator_clock', cat: 'football', when: ['week'], roles: HC, w: 2, cd: 30, scene: 'office',
      title: 'Twelve minutes of practice',
      text: "{oc} wants twelve more minutes for the two-minute drill. {dc} wants the same twelve for run fits, and has already moved the cones. They are both in your office, sitting further apart than the furniture suggests.",
      choices: [
        ch('Give it to the offense',
          o(3, "The two-minute work is sharp. The cones go back in the bag with some force.", { prepO: 3, prepD: -1, staff: -2 })),
        ch('Give it to the defense',
          o(3, "Run fits get the full period and the front looks organized. {oc} schedules a six in the morning meeting to make up for it.", { prepD: 3, prepO: -1, staff: -2 }),
          o(1, "{oc} calls a voluntary meeting for six in the morning and nineteen players turn up. You got both and paid in sleep.", { prepD: 3, prepO: 2, fatigue: 3, staff: -1 })),
        ch('Make practice longer',
          o(3, "Everyone gets what they asked for except the players, who are standing on the field in the dark.", { prepO: 2, prepD: 2, fatigue: 5, morale: -3, staff: 1 })),
        ch('Combine the periods',
          o(c => up(c.coach.mgmt), "Two-minute offense against a run-fit defense makes no sense until you call draws. Then it is the best period of the week.", { prepO: 2, prepD: 2, staff: 3, xp: { mgmt: 1 } }),
          o(2, "It satisfies neither of them. They leave together, though, united by how bad an idea it was.", { staff: 2, prepO: -1, prepD: -1 }))
      ]
    },
    {
      id: 'fb_young_qb_package', cat: 'football', when: ['week'], roles: HO, w: 3, cd: 25, subj: 'youngster', scene: 'practice',
      cond: c => c.p.pos === 'QB' && !c.p.starter,
      title: 'Six plays for the kid',
      text: "{p} runs the scout team well enough that your own defense complains about it. There is a six-play package sitting on a coach's desk: some option, some movement, one deep shot. {qb} knows about it, because quarterbacks always know.",
      choices: [
        ch('Use it this Sunday',
          o(c => ti(c, 'Raw', 1.5, 3), "He runs it cleanly all week and jogs off trying not to smile. The {opp} will spend an hour of their week on him.", { p: { dev: 2, morale: 5, trust: 3 }, prepO: 2, morale: -1 }),
          o(2, "He fumbles the first exchange in practice, then the second. Every rep he gets is one that {qb} does not.", { p: { dev: 1, form: -1 }, prepO: -3 })),
        ch('Keep it in practice',
          o(3, "He runs it every Friday against tired starters and gets better at a pace only the staff can see.", { p: { dev: 1, morale: -1 } })),
        ch('Clear it with {qb} first',
          o(c => up(c.m.morale), "He coaches the kid through the reads himself. The package gets better, and there is no story for anyone to write.", { p: { dev: 2, trust: 2 }, prepO: 1, culture: 2 }),
          o(c => dn(c.m.morale), "He says it is fine in the tone people use when it is not. You shelve it before it becomes a topic.", { p: { morale: -3 }, morale: -1 }))
      ]
    },
    {
      id: 'fb_position_switch', cat: 'football', when: ['camp', 'pre'], roles: HC, w: 1.6, cd: 40, subj: 'youngster', scene: 'practice',
      cond: c => !c.p.starter && !['QB', 'K', 'P'].includes(c.p.pos),
      title: 'Wrong position, maybe',
      text: "An assistant has had {p} working at a second spot after practice, a small shift from his usual {pos} job. He moves better there. He would also have to relearn footwork he has been doing for years, and he is not high enough on the depth chart to fail quietly.",
      choices: [
        ch('Move him full time',
          o(c => ti(c, 'Film junkie', 5, 2), "He carries two playbooks around for a week and asks the kind of questions that make coaches sit up.", { p: { morale: 1, trust: 2 }, xp: { dev: 1 }, next: { id: 'fb_position_switch_result', in: 6 } }),
          o(2, "He does it because you asked. It shows that he is doing it because you asked.", { p: { morale: -4, form: -2, formW: 4 }, next: { id: 'fb_position_switch_result', in: 6 } })),
        ch('Cross-train him',
          o(3, "He becomes useful in two places and polished in neither. Coordinators love a man like that on game day.", { p: { dev: 1 }, staff: 1, devAll: 1 }),
          o(1, "He is late on one job because he is thinking about the other. The assistant asks for more time, as assistants do.", { p: { form: -1, formW: 3, morale: -2 } })),
        ch('Leave him where he is',
          o(3, "He looks relieved. The assistant watches the tape once more on his own and lets it go.", { p: { morale: 3, trust: 2 }, staff: -1 }))
      ]
    },
    {
      id: 'fb_position_switch_result', cat: 'football', when: [], roles: HC, subj: 'youngster', scene: 'film',
      title: 'Six weeks in a new spot',
      text: "{pl} has a real body of work at the new job. The good plays are better than anything he did before. The bad ones come from someone who is still translating in his head.",
      choices: [
        ch('Stay the course',
          o(c => up(c.coach.dev), "Somewhere around the hundredth rep the translation stops. He is a different player, and he knows it.", { p: { dev: 3, morale: 4 }, xp: { dev: 1 } }),
          o(c => ti(c, 'Raw', 3, 1.5), "He plateaus at interesting. The staff keeps saying next year.", { p: { dev: 1, morale: -2 }, staff: -1 })),
        ch('Move him back',
          o(3, "His old technique has rust on it, but he trusts it. You both agree not to call the last six weeks a waste.", { p: { form: -1, formW: 3, morale: 2, trust: -2 } }),
          o(1, "The new footwork came back with him. He is better at the old job for having left it.", { p: { dev: 2, morale: 2 } }))
      ]
    },
    {
      id: 'fb_camp_intensity', cat: 'football', when: ['camp'], roles: HC, w: 3, cd: 20, scene: 'practice',
      title: 'How hard is this camp',
      text: "The camp schedule is on your desk with the signature line blank. The strength staff has marked four days in red and written the word please next to them. Whatever you pick, the players will be describing it to their friends by dinner.",
      choices: [
        ch('Old-school, full contact',
          o(3, "They hate it together, which has its uses. By the second week the line drills sound like a parking lot accident.", { culture: 4, fatigue: 6, injRisk: 0.3, morale: -2, devAll: 1 }),
          o(c => dn(c.m.culture), "Two veterans develop soreness that lasts exactly as long as the padded periods. The younger players take notes.", { morale: -4, fatigue: 5, culture: -1 })),
        ch('Short and fast',
          o(3, "Ninety minutes, no standing around. The team is fresh and a shade behind on tackling, which you will learn in September.", { fatigue: -3, morale: 3, culture: -1 }),
          o(1, "The tempo exposes who studied and who did not. Three depth chart changes happen without a raised voice.", { devAll: 1, culture: 2, fatigue: 1 })),
        ch('Teach first, hit later',
          o(c => up(c.coach.dev), "The first week looks like a classroom with cleats. The rookies stop drowning around day five.", { devAll: 2, morale: 1, xp: { dev: 1 } }),
          o(2, "The visitors on the sideline check their phones. One of them signs the checks.", { devAll: 1, owner: -2 }))
      ]
    },
    {
      id: 'fb_preseason_starters', cat: 'football', when: ['pre'], roles: HC, w: 3, cd: 18, scene: 'stadium',
      title: 'Do the starters play',
      text: "The last preseason game is Friday. {qb} has thrown a total of six passes in front of a crowd this summer, and four of them were to the same man. The trainer has asked you to consider how you would feel on Saturday morning if something went wrong.",
      choices: [
        ch('Two series, then sit',
          o(3, "Fourteen clean plays and a touchdown against somebody's third string. The timing is there and everyone can still walk.", { morale: 2, media: 1, fatigue: 1 }),
          o(1, "The second series ends with three starters limping and one long stare from the training table.", { injRisk: 0.35, media: -2, morale: -2 })),
        ch('Sit everyone important',
          o(3, "The starters watch in sun hats. You get a long look at the back of the roster and no look at all at the front.", { devAll: 1, fatigue: -3, fans: -2 })),
        ch('Play them a full half',
          o(3, "It looks like football by the second quarter. The veterans are irritated, tired and noticeably better.", { culture: 2, fatigue: 4, injRisk: 0.3, morale: -1, xp: { off: 1 } }),
          o(1, "The starters get stuffed by a group of men who will be selling trucks in October. You find that useful. They do not.", { culture: 1, morale: -3, media: -2 }))
      ]
    },
    {
      id: 'fb_bye_self_scout', cat: 'football', when: ['bye'], w: 3, cd: 15, scene: 'film',
      title: 'Scouting yourselves',
      text: c => "The quality control staff has scouted your own team as if you were next week's opponent. The report is eleven pages. " +
        (c.role === 'dc' ? "It says that when your nickel back takes one step in, you are blitzing, every single time." : "It says that when the tight end lines up off the ball in one particular formation, you run left 88 percent of the time."),
      choices: [
        ch('Break every tendency',
          o(c => up(c.role === 'dc' ? c.coach.def : c.coach.off), "You rebuild a dozen calls so the old tell now means the opposite. It is a mean little gift for the second half of the season.", { xp: { off: 1, def: 1 }, devAll: 1, fatigue: 1 }),
          o(2, "The players now hesitate on calls they used to run in their sleep. The tendency is gone and so is some of the speed.", { morale: -2, culture: -1, xp: { mgmt: 1 } })),
        ch('Fix the one that matters',
          o(3, "One formation, one new play, back to work. Everyone gets most of the week off.", { fatigue: -4, morale: 2 })),
        ch('Read it to the players',
          o(c => up(c.m.culture), "They laugh, then stop, then start asking for more. The second half of the meeting is run by the players.", { culture: 3, morale: 1, xp: { mot: 1 } }),
          o(c => dn(c.m.morale), "It is received as an eleven-page list of whose fault it was.", { morale: -3, staff: -2 }))
      ]
    },
    {
      id: 'fb_bye_days_off', cat: 'football', when: ['bye'], roles: HC, w: 3, cd: 15, scene: 'office',
      title: 'How long is the bye',
      text: c => "The players' reps want to know how many days they get. The rules guarantee them four. " +
        (c.winPct >= 0.6 ? "At {rec}, they feel they have earned the whole week, and they have brought a printed calendar." : "At {rec}, they are asking the way you ask a police officer if you can go now."),
      choices: [
        ch('Whole week off',
          o(3, "The parking lot is empty in nine minutes. They come back with fresh legs and only a vague memory of the snap count.", { fatigue: -8, morale: 4, culture: -1 }),
          o(c => (c.winPct < 0.5 ? 3 : 1), "Pictures of a beach reach the local radio station by Wednesday, along with your record.", { fatigue: -7, morale: 3, fans: -3, media: -2 })),
        ch('Two practices, then go',
          o(3, "The two days are sharp because everyone can see the exit. It is a decent trade.", { fatigue: -4, devAll: 1 })),
        ch('Work every day allowed',
          o(c => up(c.m.culture), "The young players get a week of coaching they never get in season. The old ones get their revenge by being excellent at walkthroughs.", { devAll: 2, fatigue: 1, morale: -2 }),
          o(c => dn(c.m.culture), "The practices have the energy of a delayed flight.", { fatigue: 2, morale: -5, culture: -1 }))
      ]
    },
    {
      id: 'fb_trap_game', cat: 'football', when: ['week'], roles: HC, w: 3, cd: 12, scene: 'film',
      cond: c => c.opp && c.opp.los - c.opp.win >= 3 && c.winPct >= 0.55 && c.week >= 5,
      title: 'Looking past the {opp}',
      text: "The {opp} have been bad enough that your players are asking about the game after this one. The scouting report is honest about it. Practice on Wednesday had two dropped snaps and a conversation about restaurants.",
      choices: [
        ch('Show their best game',
          o(c => up(c.coach.mot), "You find the one afternoon this year when they looked like a playoff team, and play it twice. The restaurant talk stops.", { prepO: 2, prepD: 3 }),
          o(2, "The players spot that it was against a backup quarterback. They are bright. It is a problem.", { prepD: -1, culture: -1 })),
        ch('Use it to try things',
          o(3, "You install two new looks and give the second unit real work. You also give the {opp} a chance to hang around.", { devAll: 1, prepO: -2, prepD: -1, xp: { off: 1 } })),
        ch('End practice, send them in',
          o(c => up(c.m.culture), "You blow the whistle after nine minutes and leave. The captains restart it on their own, and it is the best practice in weeks.", { culture: 4, prepO: 3, prepD: 2 }),
          o(2, "They go in. They were fairly pleased to.", { prepO: -3, prepD: -2, morale: 1 }))
      ]
    },
    {
      id: 'fb_cold_weather', cat: 'football', when: ['week', 'playoffs'], roles: HC, w: 1.8, cd: 14, scene: 'practice',
      cond: c => c.week >= 14 || c.playoff,
      title: 'Wet footballs',
      text: `It is the time of year when footballs turn into bricks. The equipment manager has a tub of ice water, forty practice balls and a look you do not trust. "Ten minutes a day," he says. "They will hate me, and they will stop fumbling."`,
      choices: [
        ch('Dunk every ball',
          o(3, "The first day has eleven fumbles and the third has one. {qb} would like his fingers back.", { prepO: 3, morale: -2 }),
          o(1, "The center and {qb} start staying late with the tub on their own. The equipment manager is unbearable about it.", { prepO: 4, culture: 1 })),
        ch('Stay indoors, stay fast',
          o(3, "The timing is beautiful at 68 degrees. Everything is.", { prepO: 1, fatigue: -3, injRisk: -0.1 }),
          o(1, "You get speed and rest and one nagging thought about the kickoff temperature.", { fatigue: -4, prepD: -1 })),
        ch('Shift to a run plan',
          o(c => up(c.coach.off), "You take the weather out of it. The line is thrilled, and the passing game becomes a handful of plays you truly believe in.", { prepO: 2, morale: 1 }),
          o(2, "The {opp} own a television and can also see the forecast. They will be ready for the run.", { prepO: -1, fatigue: -1 }))
      ]
    },
    {
      id: 'fb_injuries_pile', cat: 'football', when: ['week', 'playoffs'], roles: HC, w: 3, cd: 10, scene: 'medical',
      cond: c => c.inj >= 4,
      title: 'Next man up, again',
      text: c => "You have " + c.inj + " starters hurt. The depth chart now has a man on it who was driving his own moving truck eight days ago. The coordinators want to know whether they are building a plan around who you have or who you wish you had.",
      choices: [
        ch('Cut the playbook in half',
          o(3, "Fewer calls, faster feet. The new men stop looking at the sideline before every snap.", { prepO: 2, prepD: 2, morale: 1, xp: { mgmt: 1 } }),
          o(1, "It is simple enough for your backups, and also for the {opp}.", { prepO: -1, prepD: 1 })),
        ch('Keep the whole plan',
          o(c => up(c.m.staff), "Every assistant takes one new player and lives with him for a week. They know it cold and nobody has slept.", { prepO: 3, prepD: 3, fatigue: 2, staff: -2 }),
          o(3, "The call sheet assumes knowledge the depth chart does not have. Friday's walkthrough has a lot of pointing in it.", { prepO: -3, prepD: -2, morale: -2 })),
        ch('Lean on the healthy stars',
          o(3, "The best players left take every snap they can stand. It works, and the trainer starts a second list.", { prepO: 2, prepD: 2, fatigue: 5, injRisk: 0.3 }),
          o(1, "The backups can see what you think of them. A few set out to correct you.", { prepO: 1, prepD: 1, morale: -3, devAll: 1, fatigue: 3 }))
      ]
    },
    {
      id: 'fb_blowout_loss_film', cat: 'football', when: ['week'], roles: HC, w: 3, cd: 8, scene: 'film',
      cond: c => played(c) && !c.lastWin && mg(c) >= 20,
      title: 'What to do with that tape',
      text: c => "You lost by " + mg(c) + ". The film is queued up in the big room and the players are filing in the way people file into a dentist. The video assistant is hovering over the delete key as a joke, or possibly not.",
      choices: [
        ch('Watch all of it together',
          o(c => up(c.m.culture), "Two hours, every rep, your own calls included. It is horrible and fair, and they leave knowing exactly what happened.", { culture: 4, morale: -2, prepD: 2, prepO: 1 }),
          o(c => dn(c.m.culture), "By the third quarter people are defending themselves out loud. The tape is not the only thing falling apart.", { morale: -6, culture: -2, prepD: 1 })),
        ch('Bury it, move on',
          o(3, "You talk about the {opp} for an hour and nobody mentions Sunday. The relief is real, and so are the three problems nobody mentioned.", { morale: 4, prepD: -2, culture: -1 }),
          o(1, "The veterans watch it on their own time and quietly fix two of the busts.", { morale: 3, prepD: 1, culture: 1 })),
        ch('Twelve worst plays only',
          o(3, "Twelve clips, twelve corrections, forty minutes. Nine of the twelve feature the same two men, who have worked that out.", { prepO: 1, prepD: 2, morale: -2 }))
      ]
    },
    {
      id: 'fb_blowout_win_film', cat: 'football', when: ['week'], roles: HC, w: 2, cd: 14, scene: 'film',
      cond: c => c.lastWin && mg(c) >= 20,
      title: 'Winning by too much',
      text: c => "You won by " + mg(c) + " and the film is still full of mistakes. The tackles were beaten more than the score suggests, and the fourth quarter is unwatchable. The team is in an excellent mood. You could ruin that by lunch.",
      choices: [
        ch('Grade it like a loss',
          o(c => up(c.m.culture), "Every clip in the first hour is a mistake. A few of the veterans nod along, and Wednesday is sharp.", { culture: 3, prepO: 2, prepD: 2, morale: -2 }),
          o(2, "They did what you asked by a large number and got yelled at. Somebody wonders aloud what a perfect game would earn.", { morale: -4, culture: 1 })),
        ch('Enjoy it, fix it quietly',
          o(3, "Position coaches hand out the corrections one on one. The mood holds and most of the message lands.", { morale: 3, prepO: 1 }),
          o(1, "Most of it does not land. The tackles believe the scoreboard.", { morale: 3, prepO: -2 })),
        ch('Spend the day on the backups',
          o(3, "The men who played that fourth quarter get the full treatment. It is the most coaching some of them have had since August.", { devAll: 1, prepD: -1, morale: 1 }))
      ]
    },
    {
      id: 'fb_playoff_wrinkle', cat: 'football', when: ['playoffs'], w: 3, cd: 2, scene: 'film',
      title: 'Everybody has your film',
      text: c => "The {opp} have a whole season of you on tape and nothing else to do. " +
        (c.role === 'dc' ? "Your staff has a coverage you have never shown, installed in October and hidden since. " : "Your staff has a formation you have never shown, installed in October and hidden since. ") +
        "If you use it now, it will be on everyone's screen by Monday.",
      choices: [
        ch('Use it this week',
          o(3, "There is no next week without this one. The players perk up at something new after five months of the same menu.", { prepO: 4, prepD: 3, morale: 1, fatigue: 1 }),
          o(1, "Three months in a drawer has not improved it. Friday's walkthrough ends with a long conversation.", { prepO: -1, prepD: -1 })),
        ch('Win with what got you here',
          o(3, "The plan is familiar and very well practiced. You can hear how confident they are in the walkthrough.", { culture: 2, prepO: 2, prepD: 2 }),
          o(c => (c.opp && c.opp.ovr >= 82 ? 3 : 1), "A friend in the league tells you that the {opp} scout team has been running your best plays all week, and running them well.", { prepO: -2, prepD: -1, culture: 1 })),
        ch('Leak it, never run it',
          o(c => up(c.coach.mgmt), "You leave one clip of it where their advance people can find it. Somewhere, a tired assistant loses a night.", { prepO: 2, prepD: 1, xp: { mgmt: 1 } }),
          o(2, "Nobody on their side notices, and your own players keep asking when they get to run it.", { morale: -1 }))
      ]
    },
    {
      id: 'fb_playoff_practice', cat: 'football', when: ['playoffs'], roles: HC, w: 2.5, cd: 2, scene: 'practice',
      title: 'January workload',
      text: "The season is five months old and everyone hurts. The strength coach wants to cut practice to an hour. {dc} thinks playoff games are lost by teams who forgot how to tackle in the last two weeks.",
      choices: [
        ch('One hour, no contact',
          o(3, "The legs come back by Friday. The tackling remains theoretical.", { fatigue: -6, prepD: -2, morale: 2 }),
          o(1, "The older players look five years younger in warmups. It is the best decision you will never be able to prove.", { fatigue: -7, prepO: 2 })),
        ch('Hit on Wednesday',
          o(3, "Twelve live tackles each, done properly. {dc} does not say he told you so, which must cost him something.", { prepD: 4, fatigue: 3, injRisk: 0.2, staff: 1 }),
          o(1, "A starting guard goes in early with his arm held against his chest. He comes back out, but nobody enjoys the wait.", { prepD: 2, injRisk: 0.4, morale: -2 })),
        ch('Let each unit choose',
          o(c => up(c.m.culture), "The defense wants to hit, the offense wants to rest, and both are right about themselves.", { prepD: 2, fatigue: -3, culture: 2 }),
          o(c => dn(c.m.culture), "Every unit chooses the couch.", { fatigue: -5, prepO: -2, prepD: -2, culture: -2 }))
      ]
    },
    {
      id: 'fb_kicker_slump', cat: 'football', when: ['week', 'playoffs'], roles: HC, w: 2, cd: 22, subj: 'k', scene: 'practice',
      cond: c => c.p.pos === 'K' && played(c),
      title: 'Wide right, repeatedly',
      text: "{p} has been missing in practice from ranges where he used to be a formality. The holder thinks it is the plant foot, the snapper thinks it is the hold, and the special teams coach has stopped making eye contact with anyone.",
      choices: [
        ch('Bring in competition',
          o(c => ti(c, 'Competitor', 4, 2), "Three kickers try out on the next field while he practices. He makes nineteen in a row without looking over.", { p: { form: 3, formW: 4, trust: -4 }, culture: 1 }),
          o(2, "Three kickers try out on the next field while he practices. He looks over quite a lot.", { p: { form: -3, formW: 3, morale: -6, trust: -5 } })),
        ch('Leave him alone',
          o(c => ti(c, 'Quiet pro', 4, 2.5), "Kickers are left alone all year and he prefers it. He finds the fix himself on a Thursday with nobody watching.", { p: { form: 2, formW: 5, trust: 4 } }),
          o(2, "The silence around him is so complete that he can hear you all not talking about it.", { p: { form: -1, morale: -2 }, fans: -1 })),
        ch('End practice on his kick',
          o(c => ti(c, 'Leader', 3, 2), "The whole team lines up and screams at him from 48 yards out. It goes in, and they carry on as if he had won something.", { p: { form: 2, morale: 5, trust: 2 }, morale: 3 }),
          o(2, "He misses, everybody runs, and he is now the most apologetic man in the building.", { p: { morale: -5, form: -1 }, fatigue: 2, morale: -1 }))
      ]
    },
    {
      id: 'fb_rb_workload', cat: 'football', when: ['week'], roles: HO, w: 2, cd: 20, subj: 'rb', scene: 'office',
      cond: c => c.p.starter && c.week >= 5,
      title: 'Count the carries',
      text: c => "{p} is on pace for a very large number of touches. " +
        (c.p.age >= 28 ? "At his age, running backs do not decline so much as fall off a table, and the trainer has a chart of the table." : "He is young and says he feels fine, which is what they all say.") +
        " The backup is adequate. The offense is noticeably worse with adequate.",
      choices: [
        ch('Ride him while it works',
          o(3, "He gets as many touches as the call sheet will hold and the offense hums. His Tuesday walk gets a little slower each week.", { p: { form: 2, formW: 3, morale: 4 }, prepO: 2, fatigue: 1, injRisk: 0.15 }),
          o(c => (c.p.age >= 28 ? 2.5 : 1), "The burst goes first, then the ankle. You had the chart.", { p: { inj: 3, ij: 'high ankle sprain', morale: -2 }, fans: -1 })),
        ch('Cap him at fifteen',
          o(c => ti(c, 'Wants the ball', 1, 3), "He is fresh when it counts, and he figures that out before you have to explain it.", { p: { form: 1, formW: 6 }, prepO: -1 }),
          o(c => ti(c, 'Wants the ball', 4, 1), "He counts too. He can tell you how many he had, how many he should have had, and what the difference is worth.", { p: { morale: -5, trust: -3, form: 1 } })),
        ch('Move him into the passing game',
          o(c => up(c.coach.off), "Fewer collisions, more space. Linebackers hate it, and so does the slot receiver whose snaps he is taking.", { p: { dev: 1, morale: 2 }, prepO: 2, morale: -1 }),
          o(2, "He runs his routes like a man looking for someone to run into.", { prepO: -1, p: { morale: 1 } }))
      ]
    },
    {
      id: 'fb_play_the_kids', cat: 'football', when: ['week'], roles: HC, w: 3, cd: 15, scene: 'office',
      cond: c => c.week >= 13 && c.losses >= 9 && c.winPct < 0.4,
      title: 'Time for the young players',
      text: "At {rec}, the season is about next season. The personnel department would like to see the rookies play, for obvious reasons. The veterans have jobs to win somewhere, possibly here, and this film is their resume.",
      choices: [
        ch('Start the kids',
          o(3, "It is ugly and useful. You learn that two of them can play and that one of them needs a different alarm clock.", { devAll: 2, morale: -4, prepO: -2, prepD: -2, owner: 1 }),
          o(1, "They play loose and fast because nobody has told them the season is over.", { devAll: 2, fans: 3, morale: 1 })),
        ch('Best players play',
          o(3, "The veterans see that you mean it. So does the personnel department, which closes its notebook with a sigh.", { culture: 4, morale: 3, owner: -2 }),
          o(c => dn(c.m.owner), "The owner asks what exactly you are saving the rookies for.", { culture: 3, owner: -5 })),
        ch('Rotate by quarter',
          o(3, "The kids get two quarters each. It satisfies the letter of what everybody wanted.", { devAll: 1, prepO: -1, prepD: -1 }),
          o(1, "One veteran spends his bench quarter coaching the man who will replace him. You make a note of it.", { devAll: 1, culture: 3 }))
      ]
    },
    {
      id: 'fb_rest_starters', cat: 'football', when: ['week'], roles: HC, w: 4, cd: 15, scene: 'office',
      cond: c => c.week >= 17 && c.winPct >= 0.75,
      title: 'Rest or rhythm',
      text: "At {rec}, you are going to January either way. You could sit the starters against the {opp} and get everybody healthy. You could also send a team into the playoffs that has not played real football in two weeks.",
      choices: [
        ch('Rest them all',
          o(3, "The starters get hoodies and offer the backups terrible advice all week. Nobody important will be tackled.", { fatigue: -8, injRisk: -0.3, prepO: -5, prepD: -5, fans: -2 }),
          o(1, "The people who paid for tickets hear the plan and have a chant about it ready by kickoff.", { fatigue: -8, injRisk: -0.3, prepO: -5, prepD: -5, fans: -5 })),
        ch('Play to win',
          o(3, "The machine keeps running. Every time someone is slow getting up, you age a little.", { culture: 3, prepO: 2, prepD: 2, fatigue: 4, injRisk: 0.2 })),
        ch('One quarter, then out',
          o(3, "They will get a rhythm and a shower. Two of them inform you that they intend to be hard to find when the quarter ends.", { fatigue: -3, morale: 2, prepO: -2, prepD: -2 }),
          o(1, "The backups learn they are playing three quarters and the starters learn they are playing one. Neither group practices like it.", { fatigue: -3, prepO: -4, prepD: -3, morale: -1 }))
      ]
    },
    {
      id: 'fb_hot_backup', cat: 'football', when: ['week'], roles: HC, w: 3, cd: 20, subj: 'backup', scene: 'film',
      cond: c => !c.p.starter && !['QB', 'K', 'P'].includes(c.p.pos) && c.p.ovr >= 72,
      title: 'The backup is better',
      text: "{p} has been outstanding in small doses and the doses keep getting larger. Nobody planned this. The regular starter at {pos} is popular, established and, over the last month, second best.",
      choices: [
        ch('Start him Sunday',
          o(3, "He gets the news and nods as if he had been expecting it since spring. The man he replaced takes it like a professional, mostly.", { p: { snaps: 1, morale: 6, trust: 5, form: 1, formW: 3 }, morale: -2, next: { id: 'fb_hot_backup_cools', in: 4 } })),
        ch('More snaps, same title',
          o(3, "He plays plenty and never appears on the depth chart graphic. He mentions this once.", { p: { morale: 2, dev: 1 }, morale: 1 }),
          o(c => ti(c, 'Money first', 3, 1), "His agent would like to know why starter snaps come with backup pay.", { p: { dev: 1, trust: -3 } })),
        ch('Let it cool on its own',
          o(2, "It does. Whether it would have anyway is a question for people with more time.", { p: { form: -2, morale: -4, trust: -4 }, morale: 1 }),
          o(2, "It does not. Each week he makes a play and each week the room looks at you.", { p: { form: 1, morale: -4 }, culture: -3 }))
      ]
    },
    {
      id: 'fb_hot_backup_cools', cat: 'football', when: [], roles: HC, subj: 'backup', scene: 'office',
      title: 'The league has tape now',
      text: "{pl} has been in the lineup for a month and opponents have started planning for him. He is no longer a surprise. He is a decent player with a clear weakness, and the man he replaced has been practicing very well about it.",
      choices: [
        ch('Coach the weakness',
          o(c => up(c.coach.dev), "Extra work after every practice, all on the one thing. By the end of it teams have to find a second weakness.", { p: { dev: 2, trust: 5 }, xp: { dev: 1 } }),
          o(2, "He understands the problem completely and keeps having it.", { p: { form: -2, formW: 4 }, prepO: -1, prepD: -1 })),
        ch('Go back to the veteran',
          o(3, "It is the safe choice, and it reads that way. {pl} hands back the job and keeps the memory.", { p: { morale: -6, trust: -5 }, morale: 2, prepD: 1, prepO: 1 })),
        ch('Split it by matchup',
          o(c => up(c.coach.mgmt), "Each of them plays the downs he is good at. Between them you have one very good player.", { p: { morale: -1, form: 1, formW: 4 }, prepO: 1, prepD: 1, xp: { mgmt: 1 } }),
          o(1, "Opponents read the substitution and know what is coming before you have finished sending it in.", { p: { morale: -2 }, prepO: -2, prepD: -2 }))
      ]
    },

    // ------------------------------------------------------------------
    // FOOTBALL: offensive coordinator only
    // ------------------------------------------------------------------
    {
      id: 'oc_run_the_ball', cat: 'football', when: ['week'], roles: OC, w: 2.5, cd: 18, scene: 'office',
      title: 'A note about balance',
      text: c => "The head coach has left a sticky note on your call sheet with one word on it: run. " +
        (played(c) && !c.lastWin ? "He counted the third-quarter passes on Sunday, and he counted them out loud. " : "Things are going well enough, and he would still like it noted. ") +
        "Your numbers say you are better throwing on first down. His numbers are that he is the head coach.",
      choices: [
        ch('Run it more',
          o(3, "The line is delighted and so is he. {qb} hands off on first down with excellent form.", { staff: 4, prepO: -1, morale: 1 }),
          o(1, "The extra runs set up play action that you never had before. You decide not to bring that up with him.", { staff: 3, prepO: 3 })),
        ch('Show him the numbers',
          o(c => up(c.coach.mgmt), "He reads all four pages. He gives you two weeks, which from him is a parade.", { prepO: 3, staff: 1, rep: 1 }),
          o(c => dn(c.m.staff), "He reads one page, turns it over, and writes the same word on the back.", { staff: -4, prepO: 1 })),
        ch('Relabel short passes as runs',
          o(2, "Screens and quick throws go into the report as an extension of the run game. He lets it go, for now.", { prepO: 3, staff: -1 }),
          o(1, "He watches the film with a pen. The meeting afterward is brief and he does the talking.", { staff: -6, rep: -1, prepO: 1 }))
      ]
    },
    {
      id: 'oc_headset', cat: 'football', when: ['week'], roles: OC, w: 3, cd: 40, scene: 'office',
      cond: c => c.streak <= -2 || c.hot > 60,
      title: 'He wants the headset',
      text: "The head coach is thinking about calling plays himself on Sunday. He frames it as taking something off your plate. It is the largest thing on your plate, and everyone in the league will know by kickoff.",
      choices: [
        ch('Fight for the job',
          o(c => up(c.coach.off), "You walk him through the last three games call by call and own the bad ones. He gives you one more week and says it as a number.", { xp: { mgmt: 1 }, prepO: 2, next: { id: 'oc_headset_verdict', in: 1 } }),
          o(c => dn(c.m.staff), "You make a good case to a man who had already decided. He has the headset, and you have an awkward seat in the booth.", { staff: -5, rep: -3, next: { id: 'oc_headset_booth', in: 2 } })),
        ch('Offer to split it',
          o(3, "He calls the red zone and you call the rest. There is a moment before every goal-line snap when nobody is sure who is talking.", { staff: 2, prepO: -2, rep: -1, next: { id: 'oc_headset_booth', in: 2 } })),
        ch('Hand it over gracefully',
          o(3, "You build the best call sheet of your life and give it to somebody else. The players see how you handled it.", { staff: 5, morale: 2, rep: -3, next: { id: 'oc_headset_booth', in: 2 } }),
          o(1, "The story leaks as you being stripped of the job. Nobody mentions graceful.", { staff: 3, rep: -5, media: -2, next: { id: 'oc_headset_booth', in: 2 } }))
      ]
    },
    {
      id: 'oc_headset_verdict', cat: 'football', when: [], roles: OC, scene: 'office',
      title: 'The one more week',
      text: c => (c.lastWin
        ? "You won, and the headset is still yours this morning. The head coach stops by to say so, in his way, by asking what you have for the next one."
        : "You lost, and it was not all the offense, but the head coach is in your doorway holding the call sheet. This was the week he gave you."),
      choices: [
        ch('Ask for the season',
          o(c => (c.lastWin ? 5 : 1), "He agrees, and tells the staff in the morning meeting so there is no doubt. People start returning your calls faster.", { staff: 3, rep: 3, prepO: 2 }),
          o(c => (c.lastWin ? 1 : 4), "He takes the headset and leaves the call sheet. You will spend Sunday explaining your own plays to him.", { staff: -2, rep: -4, prepO: -1 })),
        ch('Keep going week to week',
          o(3, "Nothing is promised and nothing is taken. You call every game like it is being graded, because it is.", { prepO: 2, fatigue: 1, staff: 1 })),
        ch('Invite him into the plan',
          o(3, "He picks four plays for the opener and is much easier to live with once they are his. One of them is even good.", { staff: 5, prepO: 1, rep: -1 }))
      ]
    },
    {
      id: 'oc_headset_booth', cat: 'football', when: [], roles: OC, scene: 'stadium',
      title: 'Somebody else is calling it',
      text: c => "The head coach has had his hand in the play calling for two weeks. " + (c.lastWin ? "The last one was a win, which helps him more than it helps you. " : "The last one was a loss, and he looks like a man who has remembered how many things a head coach has to do. ") + "He asks, carefully, what you think.",
      choices: [
        ch('Ask for it back',
          o(c => (c.lastWin ? 1.5 : 5), "He hands over the headset with visible relief. It is never discussed again.", { rep: 3, prepO: 2, staff: 2 }),
          o(c => (c.lastWin ? 3 : 1), "He would like to see how it goes. It has gone fine, which is the trouble.", { staff: -2, rep: -2 })),
        ch('Praise him, keep helping',
          o(3, "He mentions you by name in the staff meeting. Loyalty is worth something in this business, though the exchange rate varies.", { staff: 6, rep: -1, xp: { mgmt: 1 } })),
        ch('Start taking outside calls',
          o(2, "Two teams are interested in what you might be available for in January. One of them knows your head coach.", { rep: 3, staff: -5 }),
          o(1, "The calls are friendly and vague. You return to the building with nothing but a guilty expression.", { staff: -2, rep: 1 }))
      ]
    },
    {
      id: 'oc_qb_freedom', cat: 'football', when: ['week'], roles: OC, w: 2, cd: 30, subj: 'qb', scene: 'film',
      cond: c => c.p.starter !== false && played(c),
      title: 'He checked out of it again',
      text: "{p} changed eleven of your calls on Sunday. Seven of the checks were better than what you had sent in. The head coach saw the other four and has asked who is running the offense.",
      choices: [
        ch('Back your quarterback',
          o(c => up(c.p.ovr), "You tell the head coach the checks are part of the design. {pl} hears about it, and his next week of preparation is ferocious.", { p: { trust: 6, morale: 4, form: 1 }, staff: -3 }),
          o(1, "You back him. He checks into a loss of nine on the first third down of practice while the head coach stands beside you.", { p: { trust: 4 }, staff: -5, prepO: -1 })),
        ch('Give him two options per call',
          o(3, "Every play goes in with one approved escape hatch. He finds it tidy and slightly insulting.", { p: { trust: -1 }, prepO: 2, staff: 2 })),
        ch('Run what I call',
          o(c => ti(c, 'Quiet pro', 3, 1.5), "He runs what you call. All of it, exactly, including the ones he knows are wrong.", { p: { trust: -5, morale: -3 }, staff: 3, prepO: -1 }),
          o(2, "He runs what you call and comes in on Tuesday with a list. It turns into the best meeting the two of you have had.", { p: { trust: 2, dev: 1 }, staff: 3 }))
      ]
    },
    {
      id: 'oc_practice_field', cat: 'football', when: ['week'], roles: OC, w: 1.8, cd: 35, scene: 'practice',
      title: 'The defense took your period',
      text: "The new schedule gives {dc} the first team period every day, when everyone is fresh. You get the last one, when the tackles are leaning on each other for structural reasons. The head coach approved it without asking you.",
      choices: [
        ch('Take it to the head coach',
          o(c => up(c.m.staff), "He had not thought about it, admits so, and alternates the days. {dc} is cooler toward you at lunch.", { prepO: 2, staff: -1 }),
          o(c => dn(c.m.staff), "He tells you the two of you should have worked it out. You leave with the same slot and less goodwill.", { staff: -4, rep: -1 })),
        ch('Trade with {dc}',
          o(3, "You give up a meeting room and two days of scout team in return for Thursdays. Everybody acts like they were robbed.", { prepO: 2, prepD: -1, staff: 2, xp: { neg: 1 } })),
        ch('Make tired work useful',
          o(c => up(c.coach.mot), "You turn the last period into the fourth quarter: two minutes, down four, everyone gassed. They get good at it.", { prepO: 3, culture: 2, fatigue: 2 }),
          o(2, "You call it situational. The players call it Thursday.", { fatigue: 3, morale: -2, prepO: 1 }))
      ]
    },
    {
      id: 'oc_line_shuffle', cat: 'football', when: ['week'], roles: OC, w: 2, cd: 26, subj: 'ol', scene: 'practice',
      title: 'Moving a lineman',
      text: "The line coach wants to slide {p} to a different spot to stop the pressure up the middle. The head coach prefers five men who know their jobs to five men who are learning them. Both of them have asked you to talk to the other.",
      choices: [
        ch('Back the line coach',
          o(c => up(c.p.ovr), "It takes three days and a lot of yelling. By Friday the pocket has a floor in it again.", { p: { morale: 1, dev: 1 }, prepO: 3, staff: -2 }),
          o(2, "You plug one hole with the man who was covering another. {pl} is a good sport about it, which makes it worse.", { p: { form: -2, morale: -2 }, prepO: -3, staff: -2 })),
        ch('Stand pat and help inside',
          o(3, "The back and a tight end stay in to block. {qb} gets time and has three men to throw to instead of five.", { prepO: 1, staff: 2, p: { trust: 2 } })),
        ch('Get rid of the ball faster',
          o(c => up(c.coach.off), "Everything is out in two seconds. The rush never gets there, and the deep routes become a theory.", { prepO: 2, xp: { off: 1 }, staff: 1 }),
          o(1, "The scout team is sitting on the short stuff by Thursday, so the {opp} surely will be. You have moved the problem back six yards.", { prepO: -1 }))
      ]
    },
    {
      id: 'oc_motion_install', cat: 'football', when: ['bye', 'camp', 'pre'], roles: OC, w: 2, cd: 30, scene: 'film',
      title: 'Everything in motion',
      text: "You want to double the motion in the offense. The young receivers are thrilled. The head coach remembers a year when somebody did this and led the league in illegal shift penalties, and he brings it up twice before you finish the first slide.",
      choices: [
        ch('Install the whole thing',
          o(c => up(c.coach.off), "It is chaos for ten days and then it is a problem for everybody else. Defenses have to talk before every snap.", { xp: { off: 2 }, devAll: 1, morale: 1 }),
          o(2, "There are fourteen flags in one scrimmage. The head coach keeps his count on the outside of his folder, facing you.", { staff: -3, xp: { off: 1 }, morale: -2 })),
        ch('Start with three concepts',
          o(3, "You get a third of the benefit and all of the peace. He asks for a fourth concept a week later, as if it was his.", { xp: { off: 1 }, staff: 3 })),
        ch('Let him have this one',
          o(3, "The slides go in a folder. You will need the goodwill for something, and now you have it.", { staff: 4, rep: -1 }))
      ]
    },
    {
      id: 'oc_four_minute', cat: 'football', when: ['week'], roles: OC, w: 2.5, cd: 25, scene: 'office',
      cond: c => played(c) && mg(c) <= 7,
      title: 'Protecting a lead',
      text: "The head coach wants every fourth-quarter lead sat on. Three runs, punt, trust {dc}. You think the way to protect a lead is to get first downs. After Sunday's finish, he would like this settled before the {opp} game.",
      choices: [
        ch('Agree to sit on it',
          o(3, "He sleeps better. {qb} would like it recorded that he is healthy and available to throw.", { staff: 4, prepO: -2, prepD: 1 })),
        ch('Pitch one throw per series',
          o(c => up(c.coach.neg), "He haggles you down to a throw he approves of, on a down he approves of. It is a very good one.", { prepO: 2, staff: 2, xp: { neg: 1 } }),
          o(2, "He agrees in the meeting. On Friday the period is three runs and a punt.", { staff: 1, prepO: -1 })),
        ch('Stay aggressive regardless',
          o(2, "You practice it your way, and the players love it. He watches from forty yards away with his arms folded.", { prepO: 3, morale: 3, staff: -5 }),
          o(1, "He overrules you in front of the unit. The players all find something interesting on the ground.", { staff: -5, morale: -2, rep: -2 }))
      ]
    },
    {
      id: 'oc_credit', cat: 'football', when: ['week'], roles: OC, w: 2, cd: 40, scene: 'office',
      cond: c => c.streak >= 2,
      title: 'Whose offense is it',
      text: "The offense is rolling and the league has noticed. The television crew wants to talk about the scheme in its production meeting. The head coach's old playbook is on the shelf behind you, and he believes the scheme is mostly that.",
      choices: [
        ch('Give him the credit',
          o(3, "He is generous in return, in private. The broadcast calls it his system eleven times.", { staff: 5, rep: -2 }),
          o(1, "He corrects the record himself and says it is yours. Nobody saw that coming, least of all his staff.", { staff: 4, rep: 4 })),
        ch('Explain what you changed',
          o(c => up(c.m.media), "It is a smart, specific segment, and two owners were watching it.", { rep: 5, staff: -3, media: 2 }),
          o(2, "It is edited down to the sentence that sounds the worst. He has seen it, and he has seen it again.", { rep: 2, staff: -6 })),
        ch('Point to the players',
          o(3, "You spend twenty minutes on the left guard's footwork. The line has a framed screenshot up by Friday.", { morale: 4, rep: 1 }))
      ]
    },

    // ------------------------------------------------------------------
    // FOOTBALL: defensive coordinator only
    // ------------------------------------------------------------------
    {
      id: 'dc_blitz_rate', cat: 'football', when: ['week'], roles: DC, w: 2.5, cd: 18, scene: 'film',
      title: 'Send five or sit back',
      text: c => "The {opp} quarterback gets rid of it on time unless he is hurried, and then he gets rid of it to anybody. You want to blitz a third of the time. The head coach " +
        (c.lastWin ? "just watched you win with four rushers and would like to do that again." : "once saw a busted blitz go for 60 and still describes it at meals."),
      choices: [
        ch('Bring pressure',
          o(c => up(c.coach.def), "The linebackers get a week of being let off the leash. The timing on the inside stunt is nasty by Friday.", { prepD: 4, morale: 2, staff: -2 }),
          o(2, "Two of the pressures leave the same gap open, and your own scout team finds it first.", { prepD: -2, staff: -2 })),
        ch('Play coverage',
          o(3, "Seven men drop and everything stays in front. It is patient football and your pass rushers find it as exciting as you would expect.", { prepD: 2, staff: 3, morale: -1 })),
        ch('Show it, then drop out',
          o(c => up(c.coach.def), "Six at the line, four rush, and nobody can tell which four. The head coach asks for a copy.", { prepD: 4, staff: 1, xp: { def: 1 } }),
          o(2, "A tackle dropping into coverage looks clever on the whiteboard. On grass he looks like a man searching for his car.", { prepD: -2 }))
      ]
    },
    {
      id: 'dc_prevent', cat: 'football', when: ['week'], roles: DC, w: 2.5, cd: 25, scene: 'office',
      cond: c => played(c) && mg(c) <= 8,
      title: 'The soft zone order',
      text: "Late on Sunday the head coach told you to back everyone up, and the other team walked down the field without breaking a sweat. He has asked you to review the end-of-game plan. He has not asked whose idea it was.",
      choices: [
        ch('Say it was his call',
          o(c => up(c.m.staff), "There is a pause long enough to hear the ice machine. Then he agrees and says the last four minutes belong to you.", { prepD: 3, staff: 1, xp: { mgmt: 1 } }),
          o(c => dn(c.m.staff), "He remembers it differently. He remembers a number of things differently.", { staff: -5, prepD: 1 })),
        ch('Take the blame, change it',
          o(3, "You present a tighter plan as a correction of your own mistake. He signs it, and possibly he knows.", { prepD: 2, staff: 3, rep: -1 })),
        ch('Leave the plan alone',
          o(3, "It stays soft. Your corners start asking whether they are allowed to cover anyone.", { staff: 2, morale: -3, prepD: -1 }))
      ]
    },
    {
      id: 'dc_head_coach_sits_in', cat: 'football', when: ['week'], roles: DC, w: 3, cd: 35, scene: 'film',
      cond: c => c.streak <= -2 || (played(c) && !c.lastWin && mg(c) >= 17),
      title: 'A guest in your meeting',
      text: "The head coach has started sitting at the back of the defensive meetings. He says to carry on as normal. He is taking notes, and every time he clicks his pen a linebacker loses his train of thought.",
      choices: [
        ch('Put him to work',
          o(c => up(c.coach.mgmt), "You ask him to run the opponent breakdown, and he is good at it. By the end he is on your side of the table.", { staff: 4, prepD: 2, next: { id: 'dc_sits_in_ally', in: 2 } }),
          o(2, "He runs the breakdown, then the install, then the walkthrough. You are holding the clicker.", { staff: 1, rep: -3, prepD: 1, next: { id: 'dc_sits_in_takeover', in: 2 } })),
        ch('Ask what he is looking for',
          o(3, "He tells you: missed tackles, and whether the players still listen to you. It is honest and you would rather have guessed.", { staff: 2, xp: { mgmt: 1 }, next: { id: 'dc_sits_in_ally', in: 2 } }),
          o(c => dn(c.m.staff), "He says he is just sitting in. He comes back the next day with a second pen.", { staff: -3, next: { id: 'dc_sits_in_takeover', in: 2 } })),
        ch('Teach as if he were not there',
          o(c => up(c.coach.def), "It is the best meeting of the month. He stops coming after Thursday, having seen what he came for.", { prepD: 3, rep: 1, staff: 1 }),
          o(2, "You go eleven minutes over trying to impress one man, and the corners miss their lift.", { prepD: -1, fatigue: 1, morale: -1, next: { id: 'dc_sits_in_takeover', in: 2 } }))
      ]
    },
    {
      id: 'dc_sits_in_ally', cat: 'football', when: [], roles: DC, scene: 'office',
      title: 'He has seen enough',
      text: "After two weeks in the back row, the head coach has a view. He thinks the plan is sound and the front needs more work. He is prepared to spend practice time on it, which means taking it from {oc}.",
      choices: [
        ch('Take the time',
          o(3, "You get a second run period three days a week. {oc} gets a new reason to eat lunch early.", { prepD: 4, prepO: -2, staff: -2 })),
        ch('Ask for a bigger role instead',
          o(c => up(c.m.rep), "He lets you run the full-team tackling circuit. Offensive players learn your name and your volume.", { rep: 3, prepD: 1, xp: { mot: 1 } }),
          o(2, "He thinks you should fix the defense you have first. It is hard to call that unreasonable.", { staff: -1, prepD: 1 })),
        ch('Decline and stay level',
          o(3, "{oc} hears that you turned it down. The next time you need something from the offense, you get it.", { staff: 5, prepD: 1 }))
      ]
    },
    {
      id: 'dc_sits_in_takeover', cat: 'football', when: [], roles: DC, scene: 'practice',
      title: 'Two voices',
      text: "The head coach is now correcting your players directly, and his corrections do not always match yours. The safeties got two different answers on the same coverage today and played a third. They would like to know which one is right.",
      choices: [
        ch('Ask for one voice',
          o(c => up(c.m.staff), "He takes it better than expected and goes back to standing at midfield. The safeties look like men released from jury duty.", { prepD: 3, staff: 2, xp: { mgmt: 1 } }),
          o(c => dn(c.m.staff), "He agrees that there should be one voice. He has a preference.", { staff: -5, rep: -3 })),
        ch('Teach it his way',
          o(3, "The confusion ends. So does the version of the defense you were hired for.", { prepD: 1, staff: 4, rep: -2 })),
        ch('Let the players pick',
          o(c => up(c.m.culture), "The linebackers and safeties settle it among themselves over film. Their answer is better than either of yours.", { prepD: 3, culture: 3, staff: -1 }),
          o(2, "Half of them pick you and half pick him, and there is a hole down the middle of the field the size of the disagreement.", { prepD: -4, morale: -2 }))
      ]
    },
    {
      id: 'dc_green_dot', cat: 'football', when: ['week'], roles: DC, w: 1.8, cd: 40, subj: 'lb', scene: 'practice',
      cond: c => c.p.starter,
      title: 'Who wears the radio',
      text: "The helmet with the radio goes to the man who makes the calls. {p} is the obvious candidate and he rarely leaves the field. A safety would see more of it. The linebackers consider the radio to be theirs by some kind of ancient right.",
      choices: [
        ch('Give it to {pl}',
          o(c => ti(c, 'Leader', 5, 2) * ti(c, 'Film junkie', 1.5, 1), "He has everybody lined up with nine seconds on the play clock. You start calling things you never had time for.", { p: { trust: 5, dev: 1, morale: 4 }, prepD: 3 }),
          o(c => ti(c, 'Raw', 4, 1.5), "He gets the calls out and then remembers that he has a job on the play too. He is a step late to everything while he learns it.", { p: { form: -2, formW: 3, trust: 3 }, prepD: -2 })),
        ch('Give it to a safety',
          o(3, "The back end communicates beautifully. The front hears about it eventually.", { prepD: 1, p: { morale: -3, trust: -2 }, xp: { def: 1 } })),
        ch('Signal from the sideline',
          o(3, "The radio gets the front and hand signals get everyone else. Your assistants are now part of the defense and seem to like it.", { staff: 3, prepD: 1 }),
          o(1, "By Friday somebody on the offense can read half the signals. If he can, so can the {opp}.", { staff: 1, prepD: -2 }))
      ]
    },
    {
      id: 'dc_corner_travel', cat: 'football', when: ['week', 'playoffs'], roles: DC, w: 2.2, cd: 16, subj: 'cb', scene: 'film',
      cond: c => c.p.starter,
      title: 'Follow him everywhere',
      text: c => "The {opp} have one receiver who worries you. {p} could follow him all over the field, including into the slot, where he has barely played. " +
        (c.p.ovr >= 82 ? "He is good enough to do it. The question is what happens to the other ten men when he does." : "He wants the assignment badly. Wanting it is not the part you are worried about."),
      choices: [
        ch('Let him travel',
          o(c => up(c.p.ovr) * ti(c, 'Competitor', 1.5, 1), "He takes the film home and comes back knowing which foot the man breaks off. He has not looked this alive all month.", { p: { trust: 5, morale: 5, form: 2, formW: 2 }, prepD: 2 }),
          o(2, "He handles the outside. In the slot he is a tourist, and the rest of the secondary keeps glancing over to see how he is doing.", { p: { form: -2, formW: 2, trust: 2 }, prepD: -2 })),
        ch('Double with a safety',
          o(3, "The one receiver is handled by committee. The {opp} do have four others.", { prepD: 2, p: { trust: -2 } })),
        ch('Play zone, trust the rush',
          o(3, "Nobody follows anybody. It keeps the secondary simple and puts the bill in front of your pass rushers.", { prepD: 1, morale: 1, fatigue: 1 }),
          o(c => ti(c, 'Competitor', 3, 1), "{pl} plays it as asked and lets you know, with his whole face, that he would have preferred the other plan.", { prepD: 2, p: { morale: -4, trust: -3 } }))
      ]
    },
    {
      id: 'dc_short_fields', cat: 'football', when: ['week'], roles: DC, w: 2, cd: 26, scene: 'office',
      cond: c => played(c) && !c.lastWin,
      title: 'Your side of the ledger',
      text: "The defense gave up plenty on Sunday, and a good part of it started on the wrong side of midfield. Your players have done that math. {oc} has not brought it up, and your veterans have noticed him not bringing it up.",
      choices: [
        ch('Say it in the staff meeting',
          o(2, "You put the drive chart on the screen. The head coach thanks you in a voice that means the opposite.", { staff: -5, morale: 3, prepO: 1 }),
          o(c => up(c.coach.mgmt), "You bring it with a fix attached: a safer third-down menu when backed up. {oc} takes it, and the temperature stays normal.", { staff: 1, prepO: 2, prepD: 1, rep: 1 })),
        ch('Tell your unit to get stops',
          o(c => up(c.m.culture), "No excuses, get off the field. They grumble and then have the best third-down practice of the season.", { culture: 3, prepD: 3 }),
          o(c => dn(c.m.morale), "They hear that you will not stand up for them. A few of them say it in the lunch line.", { morale: -4, prepD: 1 })),
        ch('Work on sudden change',
          o(3, "Every period now starts with a horn and the ball at your own 30. It is a drill about being annoyed, and they get good at it.", { prepD: 3, fatigue: 2, morale: -1 }))
      ]
    },
    {
      id: 'dc_live_tackling', cat: 'football', when: ['week'], roles: DC, w: 2, cd: 20, scene: 'practice',
      cond: c => played(c),
      title: 'Sixteen missed tackles',
      text: "The count from Sunday is sixteen, and three of those were on the same play. You want live tackling for one period. The head coach has not allowed it since camp and the trainer goes pale when he hears the word.",
      choices: [
        ch('Ask for ten live minutes',
          o(c => up(c.m.staff), "You get six. They are six very educational minutes.", { prepD: 4, fatigue: 2, injRisk: 0.2 }),
          o(2, "You get a no, and a long story about a season when somebody lost a safety on a Wednesday.", { staff: -2, prepD: -1 })),
        ch('Dummies and angles',
          o(3, "Nobody has ever been stiff-armed by a foam cylinder. Still, the angles improve.", { prepD: 2 }),
          o(1, "One of the older linebackers takes over the drill and teaches it better than your assistant does. The assistant takes notes.", { prepD: 3, culture: 2 })),
        ch('Change who plays',
          o(3, "Two of the better tacklers move up and one of the faster players moves down. The film room is attentive this week.", { prepD: 2, culture: 2, morale: -3 }))
      ]
    },
    {
      id: 'dc_takeaways', cat: 'football', when: ['week'], roles: DC, w: 1.8, cd: 30, scene: 'practice',
      title: 'Go for the ball',
      text: "An assistant wants to teach the second man in to punch at the ball every time, because takeaways win games and he has a chart. The first man in would like to be sure that the second man still plans to tackle somebody.",
      choices: [
        ch('Punch at everything',
          o(3, "The offense starts carrying the ball with both hands in practice. You are improving two units and annoying one.", { prepD: 2, prepO: 1, morale: 2 }),
          o(2, "They get two balls out on Wednesday and miss five tackles doing it.", { prepD: -2, morale: 2 })),
        ch('Tackle first, always',
          o(3, "It is sound, and it is dull. The yards after contact drop and the takeaway board in the hallway gathers dust.", { prepD: 2, culture: 2, fans: -1 })),
        ch('Bait the quarterback',
          o(c => up(c.coach.def), "You disguise the safety and leave a throw that looks open. Your own {qb} takes the bait twice on Thursday and asks you to stop.", { prepD: 4, xp: { def: 1 } }),
          o(2, "A throw that looks open can also just be open.", { prepD: -2, xp: { def: 1 } }))
      ]
    }
  );

  // ------------------------------------------------------------------
  // LOCKER ROOM
  // ------------------------------------------------------------------
  EVENTS.push(
    {
      id: 'lk_captains_vote', cat: 'locker', when: ['camp', 'pre'], roles: HC, w: 2.5, cd: 25, subj: 'captain', scene: 'locker',
      title: 'Choosing captains',
      text: "It is time to name captains. {p} will win any vote you hold, and he deserves it. The third spot is the interesting one: the players would pick the funniest man on the team, and you had somebody quieter in mind.",
      choices: [
        ch('Let the vote stand',
          o(3, "The funniest man on the team gets a C on his chest and takes it alarmingly seriously. The players like that you counted honestly.", { morale: 4, culture: 1, p: { trust: 2, morale: 3 } }),
          o(1, "The new man's first act as captain is to propose shorter meetings. He has allies.", { morale: 3, culture: -2, p: { morale: 2 } })),
        ch('Appoint them yourself',
          o(c => up(c.m.culture), "Your three are hard to argue with. {pl} makes it easy by treating it as settled.", { culture: 4, morale: -1, p: { trust: 3 } }),
          o(c => dn(c.m.culture), "Word gets out that the vote went another way. Now you have three captains and one alternative government.", { culture: -3, morale: -3 })),
        ch('Name a new captain each week',
          o(3, "Special teamers will get their Sunday at the coin toss. The question of who actually speaks up in November stays open.", { morale: 3, culture: -1, p: { morale: -3, trust: -2 } }))
      ]
    },
    {
      id: 'lk_losing_streak', cat: 'locker', when: ['week'], roles: HC, w: 4, cd: 6, scene: 'locker',
      cond: c => c.streak <= -3,
      title: 'What do you say now',
      text: c => "That is " + -c.streak + " in a row. The team meeting is in ten minutes, the chairs are full early, and nobody is talking. They have heard the speech about one game at a time. They could give it back to you with the gestures.",
      choices: [
        ch('Take the blame yourself',
          o(c => up(c.coach.mot), "You go through your own three worst decisions, in order, with the film. It is so unexpected that somebody in the back uncrosses his arms.", { morale: 5, culture: 1, rep: -1 }),
          o(c => dn(c.m.morale), "They agree with you. It would have been nice if someone had argued.", { morale: -2, culture: -1 })),
        ch('Call out effort by name',
          o(c => up(c.m.culture), "You show six clips and pause each one. It is brutal, but the men on the screen know it is true, and practice has some bite again.", { culture: 4, morale: -3, prepD: 3 }),
          o(c => dn(c.m.culture), "You lose the room somewhere around the fourth clip. A few of them stare at the exit sign.", { morale: -7, culture: -2, prepD: 1 })),
        ch('Cancel it, go outside',
          o(3, "You walk them out to the field and run a competition with stupid prizes. For forty minutes they forget the standings, and so do you.", { morale: 5, fatigue: 1, prepO: -1, prepD: -1 }),
          o(1, "A helicopter from a local station gets footage of a losing team playing dodgeball.", { morale: 4, media: -4, fans: -3 })),
        ch('Change nothing at all',
          o(3, "Same time, same agenda, same install. Some of them find it steadying, and some find it eerie.", { culture: 2, morale: -1, prepO: 1, prepD: 1 }))
      ]
    },
    {
      id: 'lk_line_feud', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 35, scene: 'practice',
      title: 'Third fight this week',
      text: "The offensive and defensive lines have scuffled in three straight practices. It began over a late shove and now includes the lunch tables, which have been moved. The hitting has never been better. The rest of the team has started picking sides.",
      choices: [
        ch('Make them share hotel rooms',
          o(3, "You pair them up on the road, tackle to tackle. The first night is silent, and by the second there is a joint complaint about the pillows.", { culture: 2, morale: 1, next: { id: 'lk_line_feud_paired', in: 3 } }),
          o(1, "Two of them argue about the thermostat until one in the morning. The feud now has a climate chapter.", { morale: -2, fatigue: 2, next: { id: 'lk_line_feud_boil', in: 2 } })),
        ch('Let them settle it',
          o(c => up(c.m.culture), "Two veterans meet at the fifty after practice, talk for a while, and move the tables back.", { culture: 4, prepD: 2, prepO: 1 }),
          o(3, "They settle it on the first snap of every period. You are getting excellent work and a growing collection of bent fingers.", { prepO: 2, prepD: 2, injRisk: 0.3, next: { id: 'lk_line_feud_boil', in: 2 } })),
        ch('Punish both groups',
          o(3, "They run until nobody has the breath for an opinion. They are united at last, and the thing uniting them is you.", { culture: 1, morale: -4, fatigue: 4 }))
      ]
    },
    {
      id: 'lk_line_feud_paired', cat: 'locker', when: [], roles: HC, scene: 'locker',
      title: 'An unexpected alliance',
      text: "Since the room assignments, the two lines have become unbearable friends. They do everything together, including a weekly dinner with a bill the size of a small car. The skill players feel left out, and say so as a joke that is not quite one.",
      choices: [
        ch('Expand it to the whole team',
          o(3, "The dinners go team-wide and lose a little magic and a lot of cliques. The bill is now the size of a large car.", { morale: 4, culture: 2, owner: -2 })),
        ch('Leave the lines alone',
          o(3, "The big men trade secrets about hands and leverage over steak. Both groups play better, and the receivers eat elsewhere.", { prepO: 2, prepD: 2, devAll: 1, morale: -2 })),
        ch('Use it for extra drills',
          o(c => up(c.coach.dev), "You add a voluntary pass-rush session run by players from both sides. It becomes the best twenty minutes of the week.", { devAll: 2, fatigue: 2 }),
          o(2, "The moment it goes on the schedule it stops being fun. You have turned a friendship into a period.", { morale: -2, fatigue: 1 }))
      ]
    },
    {
      id: 'lk_line_feud_boil', cat: 'locker', when: [], roles: HC, scene: 'practice',
      title: 'It ate a whole practice',
      text: "The line feud went on, and yesterday it emptied both sidelines and ended practice forty minutes early. The third-down install never happened. Nobody can remember what the first shove was about, and both groups are waiting to see what you do.",
      choices: [
        ch('Fine everyone involved',
          o(3, "The fines clear the air by being completely fair and hated by everyone. The practices calm down and lose their edge.", { culture: 3, morale: -3, prepD: -1 })),
        ch('Make the two leaders fix it',
          o(c => up(c.m.culture), "You give the oldest man in each group the key to your office and leave. When you come back they are eating your snacks.", { culture: 4, morale: 2 }),
          o(c => dn(c.m.culture), "They come out with an agreement that lasts until Thursday, second period.", { morale: -3, culture: -2 })),
        ch('Separate them in practice',
          o(3, "The lines work on different fields for two weeks. It is peaceful, and nobody has blocked a real person since.", { prepO: -2, prepD: -2, injRisk: -0.15, morale: 1 }))
      ]
    },
    {
      id: 'lk_targets', cat: 'locker', when: ['week'], roles: HO, w: 3, cd: 14, subj: 'wr', scene: 'office',
      cond: c => c.p.starter && c.week >= 3 && (c.p.morale < 60 || tr(c, 'Wants the ball')),
      title: 'Open and unhappy',
      text: c => "{p} has been counting his targets and he would like a second opinion on the number. " +
        (c.lastWin ? "The team won, which he mentions first, and then he puts it to one side. " : "The team lost, which he feels supports his argument. ") +
        "He has a folder of plays where he was open. It is not a thin folder, though in a few of them he is open the way a store is open on a road nobody drives.",
      choices: [
        ch('Promise him more looks',
          o(3, "He leaves the folder and takes the promise. The first three plays of Wednesday's practice go his way, and he makes sure everyone is watching.", { p: { morale: 6, trust: 4, snaps: 1 }, next: { id: 'lk_targets_promised', in: 3 } })),
        ch('Go through the folder with him',
          o(c => up(c.p.trust), "An hour later you agree on nine of the twenty. He has also learned why the ball went elsewhere on the rest, and one of his routes gets better by Friday.", { p: { trust: 5, dev: 1 }, xp: { off: 1 }, prepO: 1 }),
          o(c => ti(c, 'Wants the ball', 4, 1.5), "He agrees with you on every clip and leaves exactly as unhappy as he came. It was never really about the clips.", { p: { morale: -2 }, next: { id: 'lk_targets_ignored', in: 2 } })),
        ch('The ball finds the open man',
          o(c => ti(c, 'Quiet pro', 4, 2), "He nods, spends the week driving blocks into the bench, and lets that be his reply.", { p: { trust: 1, morale: -2 }, culture: 3 }),
          o(3, "He hears it as no. His routes on the back side get noticeably more economical.", { p: { morale: -6, trust: -4, form: -1 }, culture: 1, next: { id: 'lk_targets_ignored', in: 2 } }))
      ]
    },
    {
      id: 'lk_targets_promised', cat: 'locker', when: [], roles: HO, subj: 'wr', scene: 'film',
      title: 'The promise, audited',
      text: "It has been three weeks since you told {pl} the ball was coming. He has had more looks, and some of them were forced into places where a football does not belong. {qb} has asked, politely, whether the promise covers double coverage.",
      choices: [
        ch('Keep feeding him',
          o(c => up(c.p.ovr), "He starts winning the bad ones too. Defenses lean his way, and someone on the other side of the field wakes up very open.", { p: { form: 3, formW: 4, morale: 5, trust: 5 }, prepO: 1 }),
          o(2, "The passing game now has one idea. The tight end has begun to wave.", { p: { morale: 3, trust: 3 }, prepO: -3, morale: -2 })),
        ch('Tell him it is over',
          o(c => ti(c, 'Loyal', 4, 1.5), "He appreciates hearing it from you. The promise got him three weeks and he is willing to call that even.", { p: { trust: 1, morale: -3 }, prepO: 1 }),
          o(3, "To him, a promise that ends is not one. He says he understands, and he does, but not in the way you hoped.", { p: { trust: -8, morale: -7 } })),
        ch('Let {qb} explain it to him',
          o(c => up(c.m.morale), "The two of them stay an hour after practice throwing one route over and over. Nobody tells you what was said.", { p: { trust: 2, form: 2, formW: 4 }, culture: 2 }),
          o(2, "You asked your quarterback to deliver your bad news. Both of them now think a bit less of you.", { p: { trust: -5 }, morale: -3 }))
      ]
    },
    {
      id: 'lk_targets_ignored', cat: 'locker', when: [], roles: HO, subj: 'wr', scene: 'locker',
      title: 'No folder this time',
      text: "{p} is still unhappy about the ball, and the folder has been replaced by silence. He and {qb} have been running past each other in warmups like strangers in an airport. The younger receivers are watching to see how this works out, because they are taking career notes.",
      choices: [
        ch('Script his first two touches',
          o(3, "He is a different man by Friday. The young receivers have learned that silence works.", { p: { morale: 5, form: 2, formW: 2 }, culture: -3, prepO: 1 })),
        ch('Sit him for a series',
          o(c => ti(c, 'Competitor', 4, 1.5), "He plays the rest of the day like he has a grudge against the turf. You did not fix it, but you did point it somewhere useful.", { p: { form: 2, trust: -3 }, culture: 3 }),
          o(3, "The camera finds him on the bench inside of eight seconds. His agent finds you by dinner.", { p: { morale: -7, trust: -7, req: 1 }, media: -3, culture: 2 })),
        ch('Get him and {qb} in a room',
          o(c => up(c.coach.mot), "It takes ten minutes of nothing and then an hour of everything. They leave arguing about route depth, which is what you wanted.", { p: { trust: 4, morale: 4 }, morale: 2, xp: { mot: 1 } }),
          o(2, "They are professionals about it. It is the least warm professionalism you have seen.", { p: { morale: -1 }, prepO: -1 }))
      ]
    },
    {
      id: 'lk_leader_speaks', cat: 'locker', when: ['week', 'playoffs'], roles: HC, w: 2, cd: 25, subj: 'captain', scene: 'locker',
      cond: c => played(c),
      title: 'He took the floor',
      text: c => (c.lastWin
        ? "After the win, {p} stood up before you could and told the room it was not good enough. "
        : "After the loss, {p} stood up before you could and told the room exactly what he thought of the effort. ") +
        "He was right on the substance. He also covered most of what you were about to say, and got a better reaction.",
      choices: [
        ch('Second it and leave',
          o(c => ti(c, 'Leader', 5, 2), "You give it one sentence and walk out. The room has two adults in charge now instead of one.", { p: { trust: 6, morale: 4 }, culture: 4 }),
          o(1, "Later an assistant wonders whether the players noticed that you did not have a speech. They did.", { p: { trust: 4 }, culture: 1, rep: -2 })),
        ch('Follow it with your own',
          o(c => up(c.coach.mot), "You pick up his point and add the plan. It comes across as one message in two voices.", { morale: 3, prepO: 1, prepD: 1, xp: { mot: 1 } }),
          o(2, "You say the same thing again, longer. They listen the way people listen to a safety announcement.", { morale: -2, p: { trust: -1 } })),
        ch('Ask him to clear it first',
          o(c => ti(c, 'Quiet pro', 2, 1), "He sees the sense in it. Next time he comes to you beforehand, and what he tells you is worth knowing.", { p: { trust: 1 }, culture: 1, xp: { mgmt: 1 } }),
          o(3, "He agrees, and he will not be standing up again. The room is quieter for it.", { p: { trust: -6, morale: -4 }, culture: -3 }))
      ]
    },
    {
      id: 'lk_mentor', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 30, subj: 'vet', scene: 'film',
      cond: c => c.p.age >= 30 && c.p.starter,
      title: 'Teach your replacement',
      text: "You want {p} to take the youngest {pos} on the roster under his wing. The kid is talented and learns by asking questions, all of them, constantly. {pl} understands perfectly well what it means when a team asks a man his age to do this.",
      choices: [
        ch('Ask him straight',
          o(c => ti(c, 'Mentor', 7, 2) * ti(c, 'Leader', 1.4, 1), "He says yes before you finish. By the end of the week the kid is copying his stretching routine and, unfortunately, his jokes.", { p: { trust: 4, morale: 2 }, devAll: 1, culture: 2, next: { id: 'lk_mentor_payoff', in: 5 } }),
          o(c => ti(c, 'Money first', 4, 1.5), "He wonders aloud whether tutoring is in his contract. It is not, and he would be willing to discuss that.", { p: { trust: -3, morale: -2 } })),
        ch('Promise his job is safe',
          o(3, "It is what he needed to hear. He opens the notebook he has kept since his rookie year and lets the kid photograph it.", { p: { trust: 5, morale: 4, snaps: 1 }, devAll: 1, flag: 'mentor_promise', next: { id: 'lk_mentor_payoff', in: 5 } })),
        ch('Leave it to the coaches',
          o(3, "The assistant takes the kid instead. It is textbook teaching, and it comes from a textbook.", { p: { morale: 1 }, staff: 1 }),
          o(1, "The kid follows {pl} around regardless and learns by surveillance.", { devAll: 1, p: { morale: -1 } }))
      ]
    },
    {
      id: 'lk_mentor_payoff', cat: 'locker', when: [], roles: HC, subj: 'vet', scene: 'practice',
      title: 'The student is ready',
      text: c => "The kid {pl} has been teaching just had the best practice of his life, using moves that everyone recognizes. {pl} was the loudest man on the sideline about it, and then he went very quiet. " +
        (c.has('mentor_promise') ? "You told him his job was safe. He has not mentioned it, which is his way of mentioning it." : "Nobody has said anything about jobs. Everybody has thought it."),
      choices: [
        ch('Give the kid real snaps',
          o(c => (c.has('mentor_promise') ? 1 : 3), "{pl} spends the kid's first series shouting reminders at him from the sideline. It is hard to watch and exactly right.", { p: { trust: 1, morale: -2 }, devAll: 2, culture: 3, clr: 'mentor_promise' }),
          o(c => (c.has('mentor_promise') ? 5 : 1.5), "He taught his way out of a job, and he had thought you would not let that happen. The other veterans will be slower to volunteer.", { p: { trust: -8, morale: -7 }, devAll: 1, culture: -4, clr: 'mentor_promise' })),
        ch('Keep the veteran in front',
          o(3, "He plays with his shoulders down and his best stuff out. The kid waits, not entirely patiently.", { p: { trust: 5, form: 2, formW: 4 }, culture: 2, clr: 'mentor_promise' }),
          o(1, "The kid asks his mentor whether he is ever going to play. It is the first question {pl} has not answered.", { p: { morale: -1 }, devAll: -1, morale: -1, clr: 'mentor_promise' })),
        ch('Ask {pl} what he would do',
          o(c => ti(c, 'Leader', 4, 2), "He thinks for a bit and then draws up the rotation himself, giving away a third of his own snaps.", { p: { trust: 6 }, culture: 5, devAll: 1, clr: 'mentor_promise' }),
          o(2, "He would keep playing himself, he explains, and he is not joking. It is a reasonable answer to a question you probably should not have asked.", { p: { trust: -1, morale: 1 }, clr: 'mentor_promise' }))
      ]
    },
    {
      id: 'lk_late_meetings', cat: 'locker', when: ['week', 'camp'], w: 2, cd: 22, scene: 'film',
      title: 'The 8:00 meeting at 8:04',
      text: c => "Two players have walked in after the start three times this week. One is on the practice squad. The other starts and is on the side of the team bus. It is the same four minutes and the same apology, and " + (c.m.culture > 60 ? "the room has noticed which one you looked at." : "the rest of the room has started arriving at 8:02 itself."),
      choices: [
        ch('Lock the door at 8:00',
          o(c => up(c.m.culture), "The next morning the starter is on the wrong side of the glass, holding a bagel. He is early for the rest of the month.", { culture: 4, morale: -1 }),
          o(2, "The starter misses the whole install and it shows on Thursday. Your point is made, at your own expense.", { culture: 3, morale: -2, staff: -2 })),
        ch('Same fine for both',
          o(3, "It is the same number, which means nothing to one of them and a week of groceries to the other. The veterans quietly cover the smaller paycheck.", { culture: 2, morale: 1 })),
        ch('Start meetings at 8:05',
          o(3, "It is funny, and it works, and now some of them come in at 8:09.", { morale: 3, culture: -4 }),
          o(1, "You learn that the parking gate has been slow all week. The gate gets fixed, and so does the problem.", { morale: 3, culture: 1 })),
        ch('Handle the starter in private',
          o(3, "He is embarrassed and he stops. The practice squad man, who got the public version, tells people about the difference.", { culture: -2, morale: 1 }))
      ]
    },
    {
      id: 'lk_backup_snaps', cat: 'locker', when: ['week'], roles: HC, w: 2.2, cd: 14, subj: 'backup', scene: 'office',
      cond: c => !['QB', 'K', 'P'].includes(c.p.pos) && c.p.ovr >= 68,
      title: 'He wants to play',
      text: c => "{p} would like to know what he has to do to get on the field. " +
        (c.p.ex >= 5 ? "He has been around long enough to know how this conversation goes, and he has it anyway." : "He is young enough to think there is a specific answer.") +
        " The man ahead of him is better, if not by the distance the snap counts suggest.",
      choices: [
        ch('Promise him a role',
          o(3, "He gets a package of his own by Thursday. He has written it on his wrist, in case you forget.", { p: { morale: 6, trust: 4, snaps: 1 } }),
          o(1, "The starter hears about the package before you have told him, and he has questions of his own.", { p: { morale: 5, snaps: 1 }, morale: -2 })),
        ch('Tell him the truth',
          o(c => ti(c, 'Quiet pro', 4, 2), "You give him three things to fix. He writes them down, thanks you, and is fixing the first one before you get back to your desk.", { p: { trust: 5, dev: 1, morale: -1 } }),
          o(c => ti(c, 'Wants the ball', 4, 1.5), "You give him three things to fix. He gives you three plays where the starter did the same.", { p: { morale: -5, trust: -2 } })),
        ch('Offer special teams',
          o(3, "He was hoping for a different door, but he goes through this one at full speed.", { p: { morale: 1, trust: 1 }, prepD: 1, culture: 1 }),
          o(1, "He asks whether the starter was ever offered special teams. You both look out of the window for a bit.", { p: { morale: -4, trust: -4 } }))
      ]
    },
    {
      id: 'lk_contract_mood_gm', cat: 'locker', when: ['week'], roles: HC, gm: true, w: 2.4, cd: 16, subj: 'expiring', scene: 'office',
      cond: c => c.p.ovr >= 75,
      title: 'The last year of his deal',
      text: "{p} is playing out the final year of his contract and it has started to leak into everything. His work is fine. He is just doing a little arithmetic before he throws himself on a pile. The locker room knows the number he wants, give or take.",
      choices: [
        ch('Promise a new deal',
          o(3, "The arithmetic stops. He is diving on piles that are already over.", { p: { morale: 7, trust: 6, pay: 1, form: 1, formW: 4 } }),
          o(1, "The promise is a secret for about ninety minutes. Three other men with expiring deals have booked time with you.", { p: { morale: 6, trust: 5, pay: 1 }, morale: -3 })),
        ch('Tell him to play for it',
          o(c => ti(c, 'Competitor', 5, 2), "He takes it as a dare. Whoever ends up paying him is going to pay a great deal more.", { p: { form: 3, formW: 5, trust: -3 } }),
          o(c => ti(c, 'Money first', 4, 1.5), "He agrees that it is fair, and it sits in the room with the two of you for the rest of the month.", { p: { morale: -5, trust: -5, form: -1, formW: 4 } })),
        ch('Table it until January',
          o(c => ti(c, 'Loyal', 4, 2), "He accepts it because he likes it here. You can only spend that once.", { p: { trust: -1 }, xp: { neg: 1 } }),
          o(2, "In his experience teams say January when they mean no.", { p: { morale: -4, trust: -4 } }))
      ]
    },
    {
      id: 'lk_contract_mood_coach', cat: 'locker', when: ['week'], roles: HC, w: 2.4, cd: 16, subj: 'expiring', scene: 'office',
      cond: c => c.mode === 'coach' && c.p.ovr >= 75,
      title: 'Not your department',
      text: "{p} is in the last year of his contract and nobody upstairs has called. He knows you do not write the checks. He would like you to walk upstairs and mention him to somebody who does.",
      choices: [
        ch('Go to bat for him',
          o(c => up(c.m.rep), "Upstairs hears you out and somebody writes something down. {pl} finds out that you went, and that is most of what he wanted.", { p: { trust: 7, morale: 4 }, owner: -1 }),
          o(2, "You are asked whether you also have views on the salary cap. You are back downstairs in four minutes.", { p: { trust: 5, morale: 1 }, owner: -3 })),
        ch('Stay out of it',
          o(3, "It is the correct answer and he recognizes it as such. He does not come by again.", { p: { trust: -4, morale: -3 }, owner: 1 }),
          o(c => ti(c, 'Quiet pro', 3, 1), "He respects a man who knows where his desk is. The subject is closed and his play does not change.", { p: { trust: 1 }, culture: 1 })),
        ch('Help him play for it',
          o(c => up(c.coach.dev), "You put him in positions where his best work lands on film. It suits you both, up to a point.", { p: { form: 2, formW: 5, trust: 3 }, prepO: -1, prepD: -1 }),
          o(1, "The scheme bends toward one man's highlight reel, and the others can see it bending.", { p: { form: 2, formW: 3, morale: 3 }, morale: -3, culture: -1 }))
      ]
    },
    {
      id: 'lk_players_only', cat: 'locker', when: ['week'], roles: HC, w: 3, cd: 20, scene: 'locker',
      cond: c => c.streak <= -2 || (played(c) && !c.lastWin && mg(c) >= 24),
      title: 'Players only',
      text: `"They have asked for the room," the equipment manager says. "Just them." The door is shut, the coaches are in the hallway pretending to discuss parking, and the only sound is one voice at a time. You have practice in twenty minutes.`,
      choices: [
        ch('Give them the hour',
          o(c => up(c.m.culture), "Practice starts forty minutes late. It is the loudest one in weeks, and nobody tells you why.", { morale: 5, culture: 4, prepO: -1, next: { id: 'lk_players_only_demands', in: 1 } }),
          o(c => dn(c.m.culture), "It runs an hour and ten. The offense comes out one door and the defense comes out the other.", { morale: -5, culture: -2, next: { id: 'lk_players_only_split', in: 1 } })),
        ch('Knock at practice time',
          o(3, "The door opens, they file out, and the thing they were about to get to stays in there.", { culture: 1, prepO: 1, prepD: 1, morale: -2, next: { id: 'lk_players_only_split', in: 1 } })),
        ch('Ask a captain for a summary',
          o(3, "He gives you the version that will not upset anyone. You thank him, and both of you know what it was.", { morale: 1, next: { id: 'lk_players_only_demands', in: 1 } }),
          o(1, "The others see him in your office. He eats lunch alone for a couple of days.", { morale: -3, culture: -2 }))
      ]
    },
    {
      id: 'lk_players_only_demands', cat: 'locker', when: [], roles: HC, scene: 'office',
      title: 'Three requests',
      text: c => "Two veterans come in with what the players-only meeting produced: shorter Fridays, assigned seats on the plane, and a say in which practice reps get filmed. " + (c.lastWin ? "You won on Sunday, so they are in a good position and a good mood." : "You lost again on Sunday, so they are asking a bit more quietly.") + " Only one of the three is easy.",
      choices: [
        ch('Grant all three',
          o(3, "Goodwill floods the building. Within a week there is a fourth request.", { morale: 6, culture: -3, prepO: -1, prepD: -1 })),
        ch('Trade Fridays for Wednesdays',
          o(c => up(c.coach.neg), "Fridays get shorter if Wednesdays get harder. They argue, they accept, and they police it themselves.", { morale: 3, culture: 4, fatigue: 1, xp: { neg: 1 } }),
          o(1, "They take it back to the room and the room takes a vote. It is close enough that you have made some of them angrier.", { morale: -2, culture: 1 })),
        ch('Give them the plane seats',
          o(2, "They came with three things and left with legroom. The next meeting will have a different agenda.", { morale: -4, culture: -1 }),
          o(c => up(c.m.morale), "It turns out the seats were the real issue all along. Nobody wanted to say so.", { morale: 4, fatigue: -1 }))
      ]
    },
    {
      id: 'lk_players_only_split', cat: 'locker', when: [], roles: HC, scene: 'locker',
      title: 'Offense here, defense there',
      text: "The players-only meeting did not clear the air. It put names to it. The defense thinks it is carrying the team, the offense thinks the defense should look at the third-down numbers, and you can now map the locker room by who is not speaking.",
      choices: [
        ch('Mix the lockers',
          o(3, "You reassign every stall overnight. Corners dress next to guards, and there is a week of polite conversation followed by a real one.", { culture: 3, morale: -1 }),
          o(1, "By Friday half of them have swapped back and the nameplates mean nothing.", { culture: -2, morale: -1 })),
        ch('Compete it out in practice',
          o(c => up(c.coach.mot), "Offense against defense, scored, loser carries the bags. It is vicious on Wednesday and funny by Friday.", { morale: 4, prepO: 2, prepD: 2, fatigue: 2, injRisk: 0.15 }),
          o(2, "The defense wins and says so, for days.", { morale: -4, prepD: 2, prepO: -2 })),
        ch('Show them the shared blame',
          o(3, "Your analytics lead splits the losses down the middle to one decimal place. Nobody can argue with it, so they are quiet, which is not the same as agreeing.", { culture: 2, xp: { mgmt: 1 } }))
      ]
    },
    {
      id: 'lk_victory_monday', cat: 'locker', when: ['week'], roles: HC, w: 2.5, cd: 12, scene: 'locker',
      cond: c => c.streak >= 3 && c.lastWin,
      title: 'Victory Monday',
      text: c => "That is " + c.streak + " straight, and the locker room is chanting for Monday off before the last helmet has hit a hook. It started as one voice and now has percussion. Your coordinators, who will be here either way, are shaking their heads in rhythm.",
      choices: [
        ch('Give them Monday',
          o(3, "The roar is audible in the parking lot. The corrections wait until Tuesday, and about half of them survive the trip.", { morale: 5, fatigue: -3, prepO: -1, prepD: -1 }),
          o(1, "Eleven players come in anyway. The trainers have never seen the hot tub so full on a day off.", { morale: 4, culture: 3, fatigue: -2 })),
        ch('Monday off after the next win',
          o(c => up(c.coach.mot), "They boo, warmly, and then somebody writes it on the whiteboard as a contract.", { prepO: 2, prepD: 2, morale: 1 }),
          o(2, "They did not hear the second half of the sentence. The booing is less warm.", { morale: -3, prepO: 1 })),
        ch('Film at 9:00, as usual',
          o(3, "The chant dies in stages. They are all in their seats by 8:55, and it is a very good meeting.", { culture: 4, morale: -3, prepD: 2, prepO: 1 }))
      ]
    },
    {
      id: 'lk_celebration', cat: 'locker', when: ['week'], roles: HC, w: 1.3, cd: 35, scene: 'locker',
      cond: c => c.lastWin,
      title: 'The postgame song',
      text: "The team has a victory ritual now. It involves a speaker, a wrestling belt and a dance led by a 330-pound man, and every win adds a verse. The players want you in the middle of it next time.",
      choices: [
        ch('Agree to dance',
          o(c => up(c.coach.mot), "You rehearse once in front of the captains and are terrible at it. The rehearsal clip is seen by several million people.", { morale: 6, fans: 4, media: 2, culture: -1 }),
          o(2, "The promise gets out. If you lose on Sunday it will be played over the highlights, and everyone in the building knows it.", { morale: 5, media: -2, owner: -2 })),
        ch('Give out the belt yourself',
          o(3, "You hand it to a punt protector who made one block. It becomes the most wanted object in the building.", { culture: 3, morale: 2, media: -1 })),
        ch('Turn it down a little',
          o(3, "They do, by exactly one notch. The big man still dances, but he looks at the door.", { morale: -3, culture: 2 }),
          o(1, "A veteran seconds the motion. He dresses next to the speaker.", { culture: 2, morale: -1 }))
      ]
    },
    {
      id: 'lk_traded_friend', cat: 'locker', when: ['week', 'bye'], roles: HC, w: 4, cd: 10, subj: 'captain', scene: 'locker',
      cond: c => c.has('recent_trade'),
      title: 'The empty locker',
      text: "The trade is done and the nameplate is still up because nobody will take it down. {p} was close to the man who left, and he learned about it from a phone at breakfast. The rest of the room is taking its temperature from him.",
      choices: [
        ch('Explain the trade to {pl}',
          o(c => up(c.p.trust), "You tell him why, including the part that does not flatter you. He disagrees with it and will say so only to you.", { p: { trust: 5, morale: -1 }, morale: 2, clr: 'recent_trade', next: { id: 'lk_traded_friend_void', in: 3 } }),
          o(c => dn(c.p.trust), "He listens to the reasons and hears that anybody can go. He is not wrong about that.", { p: { morale: -5, trust: -4 }, morale: -2, clr: 'recent_trade', next: { id: 'lk_traded_friend_void', in: 3 } })),
        ch('Address the whole team',
          o(3, "You take questions. There are four, they are all fair, and the last one is about who gets the locker.", { morale: 2, culture: 2, fatigue: 1, rep: -1, clr: 'recent_trade' }),
          o(1, "You say it is a business. Everyone in the room already has that one on a T-shirt.", { morale: -4, clr: 'recent_trade' })),
        ch('Take the nameplate down',
          o(3, "It is gone before practice. Work resumes, and a few of them respect it. The captain walks past the space without looking.", { p: { morale: -4, trust: -3 }, culture: 2, clr: 'recent_trade' }))
      ]
    },
    {
      id: 'lk_traded_friend_void', cat: 'locker', when: [], roles: HC, subj: 'captain', scene: 'locker',
      title: 'What he used to do',
      text: "Three weeks on, it is clear the player you traded had a second job. He ran the Thursday film group, settled the small arguments and knew whose week was going badly. {p} has been doing some of it. The rest is not getting done.",
      choices: [
        ch('Give {pl} the whole job',
          o(c => ti(c, 'Leader', 5, 1.5), "He takes it on and does it his own way, with less charm and better attendance.", { p: { trust: 5, morale: 2 }, culture: 4 }),
          o(2, "He is carrying a playbook, a captaincy and everybody's problems. His own tape starts to sag a little.", { p: { form: -2, formW: 4, morale: -2 }, culture: 2 })),
        ch('Spread it across four players',
          o(3, "The film group survives. The arguments take a little longer to settle, because four men have to hear about them.", { culture: -1, morale: 3 })),
        ch('Have a coach run it',
          o(3, "The film group is now on the official schedule, and eight people stop coming.", { prepO: 1, prepD: 1, culture: -3, staff: 1 }))
      ]
    },
    {
      id: 'lk_popular_cut', cat: 'locker', when: ['week'], roles: HC, w: 1.4, cd: 35, scene: 'locker',
      title: 'They liked that guy',
      text: "The Tuesday roster shuffle cost a practice squad lineman his job. He never played a snap. He also knew every birthday in the building, and a few of the starters have asked, in a roundabout way, whether whoever made that decision had ever met him.",
      choices: [
        ch('Bring him back next week',
          o(3, "He returns to an ovation usually reserved for playoff wins. The personnel people lose a man they wanted a look at.", { morale: 5, staff: -2, scout: -1 })),
        ch('Explain how the bottom works',
          o(c => up(c.m.culture), "You go through the last three spots and why they turn over. Every man who has ever held one of them nods.", { culture: 2, morale: -1 }),
          o(c => dn(c.m.culture), "It is a clear explanation of how replaceable everyone is. That was not quite the goal.", { morale: -4 })),
        ch('Let him say goodbye',
          o(3, "He comes in for his things and stays two hours. The afternoon schedule never recovers, and nobody complains about it.", { morale: 2, culture: 2, prepO: -2 }))
      ]
    },
    {
      id: 'lk_rookie_wall', cat: 'locker', when: ['week'], roles: HC, w: 3, cd: 20, subj: 'rookie', scene: 'practice',
      cond: c => c.week >= 10 && c.p.ovr >= 66,
      title: 'The rookie wall',
      text: "In college, {p}'s season would be about over by now. Instead he has weeks to go, and his legs have been told. His first step is gone, his notes are getting shorter, and he keeps insisting he is fine to people who have not asked.",
      choices: [
        ch('Cut his snaps',
          o(3, "He argues, sits, eats and sleeps. In two weeks he looks like the player from September.", { p: { morale: -2, form: 2, formW: 5 }, prepD: -1, prepO: -1 }),
          o(c => ti(c, 'Competitor', 3, 1), "He takes the lighter load as an insult and does extra conditioning after hours, which defeats the purpose fairly completely.", { p: { morale: -5, form: -1 }, fatigue: 1 })),
        ch('Make him push through',
          o(c => ti(c, 'Ironman', 5, 1.5), "It is an awful fortnight and then it is not. He finds out he can do it, which is worth more than the snaps.", { p: { dev: 2, trust: 2, form: -1, formW: 2 }, culture: 2 }),
          o(2, "Tired players have bad technique, and bad technique ends up on the training table.", { p: { inj: 2, morale: -4, form: -2 } })),
        ch('Have a veteran run his week',
          o(3, "A ninth-year man takes over his meals, his bedtime and his phone. The rookie complains the way a teenager would, and improves the same way.", { p: { form: 1, formW: 4, morale: -2 }, culture: 1 }))
      ]
    },
    {
      id: 'lk_rookie_show', cat: 'locker', when: ['camp'], roles: HC, w: 2, cd: 30, scene: 'locker',
      title: 'The rookie talent show',
      text: `Tradition says the rookies perform in front of the team on the second Saturday of camp. Last year's edition ran two hours and featured a full impression of the coaching staff. "They have a wig," the video coordinator says. "I think it is for you."`,
      choices: [
        ch('Sit in the front row',
          o(3, "The impression of you is accurate and unkind, and you laugh hardest. The rookies stop calling you sir every four words.", { morale: 5, culture: 1, fatigue: 1 }),
          o(1, "The impression goes on a beat too long. You laugh, and afterward you look at how you stand.", { morale: 4, rep: -1, xp: { mot: 1 } })),
        ch('Have the staff perform too',
          o(c => up(c.m.staff), "The line coach can sing. Nobody knew, and he will be asked to do it for the rest of his career.", { staff: 5, morale: 4, fatigue: 1 }),
          o(c => dn(c.m.staff), "Attendance among assistants is poor and commitment is poorer.", { staff: -3, morale: 1 })),
        ch('Swap it for install',
          o(3, "You gain two hours of third down and lose the only night of camp anyone was looking forward to.", { morale: -5, devAll: 1, culture: 1 }))
      ]
    },
    {
      id: 'lk_vet_retire_end', cat: 'locker', when: ['end'], roles: HC, w: 3, cd: 10, subj: 'vet', scene: 'office',
      cond: c => c.p.age >= 33,
      title: 'He might be done',
      text: c => "{p} is " + c.p.age + " and has cleaned out his locker a bit more thoroughly than usual. He says he will take some time before deciding whether to play again. His standard is still high, and so is his opinion of what it costs him to reach it.",
      choices: [
        ch('Ask him for one more year',
          o(c => ti(c, 'Ring chaser', 1, 2) + (c.winPct >= 0.55 ? 2.5 : 0), "He was hoping to be asked. He leaves lighter and tells the strength staff to expect him early.", { p: { morale: 7, trust: 5 }, morale: 1, next: { id: 'lk_vet_retire_answer', in: 3 } }),
          o(2, "He thanks you and says he will think. You both know he was thinking already.", { p: { trust: 2 }, next: { id: 'lk_vet_retire_answer', in: 3 } })),
        ch('Offer him a smaller role',
          o(c => ti(c, 'Mentor', 4, 1.5), "Half the snaps and a hand in coaching the young players. He likes it more than he expected to.", { p: { trust: 4, morale: 3 }, culture: 3 }),
          o(c => ti(c, 'Competitor', 4, 1.5), "He has never been half of anything. The meeting is over sooner than you had planned.", { p: { morale: -6, trust: -4 } })),
        ch('Tell him it is his call',
          o(3, "It is respectful, and also a little cool. He notes both.", { p: { trust: 1, morale: -2 }, culture: 1 }))
      ]
    },
    {
      id: 'lk_vet_retire_answer', cat: 'locker', when: [], roles: HC, subj: 'vet', scene: 'phone',
      title: 'He has decided, mostly',
      text: "{p} calls. He wants to come back, but on terms: no Wednesdays, a lighter camp, and a straight answer about his place in the lineup. A voice like his is hard to find. So is a roster spot that only works four days a week.",
      choices: [
        ch('Accept his terms',
          o(3, "He is thrilled and will be fresh in December. The other men over thirty now have an example to cite.", { p: { trust: 6, morale: 6, form: 1, formW: 6 }, culture: -3 })),
        ch('Same rules as everyone',
          o(c => ti(c, 'Loyal', 4, 2), "He grumbles, laughs and agrees. He was mostly seeing if you would fold.", { p: { trust: 2 }, culture: 3 }),
          o(2, "He comes back on those terms and never quite forgives them. The knees will be mentioned daily.", { p: { morale: -5, trust: -3, form: -1, formW: 6 }, culture: 2 })),
        ch('Say you are going younger',
          o(3, "He takes it better than you deliver it. The room takes it worse than either of you.", { p: { morale: -8, trust: -6 }, morale: -3, devAll: 2 }))
      ]
    },
    {
      id: 'lk_vet_last_lap', cat: 'locker', when: ['week'], roles: HC, w: 1.8, cd: 40, subj: 'vet', scene: 'locker',
      cond: c => c.p.age >= 34 && c.week >= 12,
      title: 'Swapping jerseys every week',
      text: "{p} has traded jerseys with somebody after each of the last four games and stood on the field a while afterward. He has not announced anything. The equipment room is running short of his number, and the younger players have begun to ask.",
      choices: [
        ch('Ask him about it',
          o(c => up(c.p.trust), "He admits he is weighing it up and asks you to keep it to yourself. You do, and it makes the next month easier for both of you.", { p: { trust: 5, morale: 3 } }),
          o(c => dn(c.p.trust), "He says he likes jerseys.", { p: { trust: -2 } })),
        ch('Make the season about him',
          o(3, "The team finds an extra gear for a man they want to send off properly. It also puts a farewell tour on a player who never bought the ticket.", { morale: 5, fans: 3, p: { morale: -4, form: -1 } }),
          o(1, "He hates every second of it and plays wonderfully out of sheer irritation.", { morale: 3, p: { form: 3, formW: 4, trust: -3 } })),
        ch('Keep it business',
          o(3, "Nothing is said. He goes on doing his job at a high level and standing on the grass a bit longer each week.", { culture: 2, p: { morale: -1 } }))
      ]
    },
    {
      id: 'lk_hold_in', cat: 'locker', when: ['camp'], roles: HC, gm: true, w: 2.5, cd: 25, subj: 'expiring', scene: 'practice',
      cond: c => c.p.ovr >= 78,
      title: 'Present, not participating',
      text: "{p} is at every practice and in none of them. He wants a new deal, so he stands on the sideline in a bucket hat, perfectly pleasant, while the man behind him gets all the work. The other players think it is reasonable. They also think it is hot.",
      choices: [
        ch('Promise him a new deal',
          o(3, "The hat comes off within the hour. Agents around the league add your name to a list of people who respond to hats.", { p: { morale: 6, trust: 5, pay: 1 }, culture: -2, rep: -1 })),
        ch('Welcome him, keep waiting',
          o(3, "You ask him to coach up the backups while he is standing there, and he is annoyingly good at it.", { p: { trust: 2, form: -1, formW: 3 }, devAll: 1, next: { id: 'lk_hold_in_deadline', in: 1 } }),
          o(1, "By the second week there are two hats.", { culture: -3, morale: -2, next: { id: 'lk_hold_in_deadline', in: 1 } })),
        ch('Practice or stay home',
          o(c => ti(c, 'Loyal', 4, 1.5), "He is back in pads the next morning, and he is polite to you in a way that will take months to wear off.", { p: { trust: -6, morale: -4 }, culture: 3 }),
          o(c => ti(c, 'Money first', 5, 2), "He takes the second option. The parking space is empty, and the first question at every press session is about it.", { p: { hold: 1, trust: -8, morale: -7 }, media: -3, culture: 2 }))
      ]
    },
    {
      id: 'lk_hold_in_deadline', cat: 'locker', when: [], roles: HC, gm: true, subj: 'expiring', scene: 'office',
      title: 'The hat is still there',
      text: "Summer is running out and {pl} still has not put a helmet on. He is in shape, though not football shape, and those are different shapes. The team has moved from finding it funny to wondering whether he will be there for the first snap.",
      choices: [
        ch('Settle before the opener',
          o(3, "You give your word on a deal and he is in the huddle by the afternoon. He is a week behind and a great deal richer in spirit.", { p: { pay: 1, morale: 6, trust: 4, form: -1, formW: 2 }, morale: 2, culture: -2 })),
        ch('Have the captains talk to him',
          o(c => up(c.m.culture), "They do not discuss money. They tell him what third down has looked like without him, and he is stretching by Thursday.", { p: { morale: -1, trust: -1 }, culture: 4, morale: 1 }),
          o(c => dn(c.m.culture), "The captains come back persuaded that he has a point.", { morale: -2, culture: -2, p: { trust: -2, hold: 1 } })),
        ch('Name the backup the starter',
          o(2, "The backup plays like he has been waiting for this since childhood. The hat gets pulled down lower.", { devAll: 1, culture: 3, p: { morale: -7, trust: -7 } }),
          o(2, "The announcement lands, and so does a written trade request.", { p: { req: 1, morale: -7, trust: -7 }, culture: 2, media: -2 }))
      ]
    },
    {
      id: 'lk_council', cat: 'locker', when: ['camp', 'pre', 'week'], roles: HC, w: 1.8, cd: 60, scene: 'office',
      cond: c => c.wins + c.losses <= 7,
      title: 'A leadership council',
      text: "An assistant who came from a very good program suggests a council: eight players, one from each group, meeting with you every Thursday. He says it surfaces problems early. It also surfaces opinions, and you would have to do something about them.",
      choices: [
        ch('Set it up, let players elect',
          o(3, "The first agenda has nineteen items and eleven are about food. The other eight are things you did not know.", { morale: 3, culture: 2, clr: 'council_picked', next: { id: 'lk_council_test', in: 5 } })),
        ch('Set it up, pick the eight',
          o(3, "You get eight serious people and an efficient half hour. The rest of the team calls them the senate.", { culture: 3, morale: -1, flag: 'council_picked', next: { id: 'lk_council_test', in: 5 } })),
        ch('Keep your door open instead',
          o(c => up(c.m.morale), "People do come by. They tend to be the people who would have come by anyway.", { morale: 1, xp: { mot: 1 } }),
          o(2, "The door is open and the chair is empty. The assistant does not bring it up again.", { culture: -1, staff: -1 }))
      ]
    },
    {
      id: 'lk_council_test', cat: 'locker', when: [], roles: HC, scene: 'office',
      title: 'The council has a verdict',
      text: c => (c.has('council_picked')
        ? "The eight players you picked have come to you with something hard: they want a popular but careless teammate off the punt unit before he costs you a game. The rest of the room will assume you put them up to it. "
        : "The council the players elected has come to you with something hard: they want a popular but careless teammate off the punt unit before he costs you a game. It was a split vote. ") + "The special teams coach disagrees, as the man is the fastest he has.",
      choices: [
        ch('Do what they ask',
          o(c => (c.has('council_picked') ? 1.5 : 4), "He is off the unit by Wednesday, and the players own the decision. The standard in this building now has other people enforcing it.", { culture: 5, staff: -2, prepD: -1, clr: 'council_picked' }),
          o(c => (c.has('council_picked') ? 3 : 1), "The room decides the council is a mailbox for your opinions. The Thursday meeting gets quieter.", { morale: -4, culture: -1, staff: -2, clr: 'council_picked' })),
        ch('Give him one more week',
          o(2, "He hears about it, panics, and has the most careful week of his life.", { culture: 1, morale: 1, prepD: 2, clr: 'council_picked' }),
          o(2, "He muffs one in warmups. Eight people look at you at the same moment.", { culture: -4, prepD: -2, clr: 'council_picked' })),
        ch('Back your coach',
          o(3, "The coach gets his speed and the council learns the limits of the council.", { staff: 4, culture: -3, morale: -2, clr: 'council_picked' }))
      ]
    },
    {
      id: 'lk_curfew', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 35, scene: 'office',
      title: 'Bed check',
      text: `"Three rooms were empty at eleven," your security director says. "Everybody was back by 11:40. They went for wings." It was the night before the last game. Nobody did anything worse than be hungry, but the rule is eleven and it is your rule.`,
      cond: c => played(c),
      choices: [
        ch('Sit them the first quarter',
          o(c => up(c.m.culture), "Nobody disputes it, including the three. The next bed check finds the whole team in by 10:30, some of them holding snacks.", { culture: 5, prepO: -2, prepD: -2, next: { id: 'lk_curfew_after', in: 2 } }),
          o(c => dn(c.m.culture), "A quarter of football for a plate of wings strikes the room as steep.", { culture: 2, morale: -5, prepO: -2, prepD: -2, next: { id: 'lk_curfew_after', in: 2 } })),
        ch('Fine them quietly',
          o(3, "They pay, and nobody announces it. By Tuesday everybody knows, with the wing count added.", { culture: 1, next: { id: 'lk_curfew_after', in: 2 } })),
        ch('Order wings to the hotel',
          o(3, "From now on there is a late snack at 10:15. It is a popular reform, and nobody is entirely sure whether the curfew is still a rule.", { morale: 5, culture: -3, owner: -1, flag: 'soft_curfew', next: { id: 'lk_curfew_after', in: 2 } }))
      ]
    },
    {
      id: 'lk_curfew_after', cat: 'locker', when: [], roles: HC, scene: 'plane',
      title: 'Bed check, part two',
      text: c => (c.has('soft_curfew')
        ? "Two weeks after the wings, five rooms were empty at eleven, and this time the group included an assistant coach. "
        : "Two weeks after the wings, every room was full except one. That player was in the hotel gym, on a bike, because he cannot sleep before games. ") + "Your security director is waiting with his clipboard to hear what the rule is.",
      choices: [
        ch('The rule is the rule',
          o(c => (c.has('soft_curfew') ? 3 : 1), "It costs you a hard conversation and it resets the line. People go back to knowing where it is.", { culture: 5, morale: -3, staff: -1, clr: 'soft_curfew' }),
          o(c => (c.has('soft_curfew') ? 1 : 3), "Technically correct. Somebody tapes a drawing of a clipboard to your door.", { culture: 1, morale: -4, clr: 'soft_curfew' })),
        ch('Use some judgment',
          o(c => (c.has('soft_curfew') ? 1 : 4), "You let it go and tell the team why. They can tell a reason from an excuse, and this was a reason.", { morale: 4, culture: 2, clr: 'soft_curfew' }),
          o(c => (c.has('soft_curfew') ? 4 : 1), "Judgment is what you used last time. The hotel lobby is getting lively.", { culture: -5, fatigue: 2, morale: 1, clr: 'soft_curfew' })),
        ch('Let the captains run bed check',
          o(3, "The captains are stricter than you were and nobody can complain to anybody. Your assistants feel slightly supervised.", { culture: 3, staff: -2, clr: 'soft_curfew' }),
          o(1, "One of the captains was on the list.", { culture: -2, morale: 2, clr: 'soft_curfew' }))
      ]
    },
    {
      id: 'lk_ring_chaser', cat: 'locker', when: ['week'], roles: HC, gm: true, w: 5, cd: 20, subj: 'vet', scene: 'office',
      cond: c => c.week >= 4 && c.week <= 9 && c.winPct < 0.45 && tr(c, 'Ring chaser'),
      title: 'He came here to win',
      text: "{p} signed on for January football, and at {rec} he can read a calendar. The trade deadline is getting close. He has not asked for anything yet. He just wanted to know, in a friendly way, what you think the next month looks like.",
      choices: [
        ch('Ask him to stay and fight',
          o(c => up(c.coach.mot), "He gives you three weeks, and he says it as though he will be counting the days.", { p: { trust: 3, morale: 1, form: 1, formW: 3 }, morale: 2, next: { id: 'lk_ring_chaser_month', in: 3 } }),
          o(2, "He has heard better versions of that speech from coaches with better records.", { p: { morale: -5, trust: -2 }, next: { id: 'lk_ring_chaser_month', in: 3 } })),
        ch('Offer to find him a contender',
          o(3, "He is grateful and works like it. His request goes on file, and the rest of the room draws its own conclusions about the season.", { p: { req: 1, trust: 5, morale: 3 }, morale: -4, rep: 2 })),
        ch('Tell him he is not for sale',
          o(c => ti(c, 'Loyal', 3, 1), "Being wanted is worth something. He goes back out and leads the warmup.", { p: { trust: 2, morale: 1 }, culture: 2 }),
          o(3, "He had asked an open question and got a closed door. He is civil about it.", { p: { morale: -6, trust: -5 }, culture: 1 }))
      ]
    },
    {
      id: 'lk_ring_chaser_month', cat: 'locker', when: [], roles: HC, gm: true, subj: 'vet', scene: 'office',
      title: 'Three weeks are up',
      text: c => "{pl} is back in the same chair. The record is {rec}. " + (c.winPct >= 0.45 ? "It is better than it was, and he looks a little annoyed that he now has to think about it." : "He does not say anything about it, because he does not have to."),
      choices: [
        ch('Lay out the path to January',
          o(c => (c.winPct >= 0.45 ? 5 : 1), "The math works if you squint. He squints, and then he tells the rest of the veterans about it.", { p: { trust: 5, morale: 6 }, morale: 4 }),
          o(c => (c.winPct >= 0.45 ? 1 : 4), "He lets you finish. The path requires four other teams to lose nearly all their games.", { p: { morale: -6, trust: -4, req: 1 } })),
        ch('Thank him and shop him',
          o(3, "It ends like adults. If a deal comes he will go with a handshake, and if it does not, you will both be a bit embarrassed.", { p: { req: 1, trust: 3 }, morale: -2 })),
        ch('Give him a bigger voice',
          o(c => ti(c, 'Leader', 5, 2), "He starts running the walkthrough like a coach. If he cannot have a ring this year, he can at least have a whistle.", { p: { trust: 5, morale: 2 }, culture: 4, staff: -1 }),
          o(2, "He wanted a contender and got a committee.", { p: { morale: -4 } }))
      ]
    },
    {
      id: 'lk_slump_talk', cat: 'locker', when: ['week', 'playoffs'], roles: HC, w: 2.5, cd: 14, subj: 'slumping', scene: 'locker',
      cond: c => c.p.ovr >= 80,
      title: 'Last one off the field',
      text: "{p} stayed ninety minutes after practice again, doing the same thing over and over and getting a bit worse each time. He is one of your best players. He is currently fighting himself, and losing on points.",
      choices: [
        ch('Send him home',
          o(c => ti(c, 'Film junkie', 1.5, 3), "You turn the lights off with him still on the field. The next day he is fresher and mildly furious, and the work is cleaner.", { p: { form: 3, formW: 3, trust: -2 }, fatigue: -1 }),
          o(c => ti(c, 'Competitor', 3, 1), "He goes home and does it in the driveway.", { p: { form: -1, morale: -1 } })),
        ch('Stay out there with him',
          o(c => up(c.coach.dev), "You find it in twenty minutes: his weight is on his heels. He looks at you as if you had moved a piano off his chest.", { p: { form: 3, formW: 5, trust: 6 }, xp: { dev: 1 } }),
          o(2, "You offer four theories, and now he has five problems.", { p: { form: -2, trust: 1 } })),
        ch('Talk about something else',
          o(c => up(c.p.trust), "You talk about fishing for half an hour. Neither of you fishes. He laughs for the first time in a couple of weeks.", { p: { morale: 6, trust: 3, form: 1 } }),
          o(1, "He waits politely for the part where you tell him what is wrong. It does not come.", { p: { morale: -2, trust: -2 } }))
      ]
    },
    {
      id: 'lk_rivalry_week', cat: 'locker', when: ['week'], roles: HC, w: 4, cd: 6, scene: 'locker',
      cond: c => c.rival,
      title: 'The {opp} again',
      text: c => "It is {opp} week. The cafeteria has banned their colors, somebody has taped " + (c.opp && c.opp.win > c.opp.los ? "the standings" : "an old box score") + " to every bathroom mirror, and three players have been told not to say what they are planning to say. The new arrivals do not quite get it yet.",
      choices: [
        ch('Lean all the way in',
          o(c => up(c.coach.mot), "You bring back two retired players to talk to the team. By the time they are done, the long snapper wants to hit someone.", { morale: 4, prepD: 3, fans: 2, fatigue: 2 }),
          o(2, "They peak on Thursday afternoon, in practice, against each other.", { morale: 2, fatigue: 3, injRisk: 0.2, prepD: -1 })),
        ch('Treat it like any week',
          o(3, "It is calm, organized and slightly suspicious. The preparation is good. The fans can smell it, and they do not like it.", { prepO: 2, prepD: 2, fans: -3 }),
          o(1, "A veteran tells the room, after you have left, that it is not like any week. You get the benefits of both.", { prepO: 2, prepD: 2, morale: 2 })),
        ch('Make a bulletin board video',
          o(2, "You put their celebrations on a loop in the weight room. The squat numbers go up.", { morale: 3, prepD: 2 }),
          o(2, "It gets out that you made a video. The {opp} make one too, and theirs is better.", { media: -3, morale: -1, prepD: 1, fans: 1 }))
      ]
    },
    {
      id: 'lk_prime_nerves', cat: 'locker', when: ['week'], roles: HC, w: 2.5, cd: 12, subj: 'youngster', scene: 'stadium',
      cond: c => c.prime,
      title: 'The whole country is watching',
      text: "It is a prime-time game, and {p} has asked the equipment staff about his sleeves, his socks and his visor. He has also requested eleven tickets. None of this is wrong. He just has not asked anyone about the {opp} yet.",
      choices: [
        ch('Quiz him on the plan',
          o(c => ti(c, 'Film junkie', 5, 2), "He answers nine out of ten without looking up from the socks. You had underestimated him.", { p: { trust: 3, form: 1, formW: 1, morale: 2 } }),
          o(2, "He gets four out of ten and goes pale. The visor is not mentioned again.", { p: { morale: -3, dev: 1 }, prepO: 1, prepD: 1 })),
        ch('Let him enjoy it',
          o(c => ti(c, 'Streaky', 3, 2.5), "He practices free and fast all week, and the socks are, in fairness, excellent.", { p: { morale: 5, form: 2, formW: 1 }, fans: 1 }),
          o(2, "By Friday he has sorted out everything except his assignments.", { p: { form: -2, formW: 1, morale: 2 } })),
        ch('Pair him with an old hand',
          o(3, "A veteran walks him through the pregame hour minute by minute, including when to stop looking for the camera.", { p: { form: 1, formW: 2, morale: -1 }, culture: 1 }))
      ]
    },
    {
      id: 'lk_big_lead', cat: 'locker', when: ['week'], roles: HC, w: 3, cd: 18, scene: 'locker',
      cond: c => c.week >= 10 && c.winPct >= 0.75,
      title: 'Everyone is being very nice',
      text: "You are {rec} and the building has gone soft around the edges. People are laughing in meetings, the hats for clinching the division have been ordered, and the box is sitting in the equipment room where everyone can see it. Nobody has raised his voice in two weeks.",
      choices: [
        ch('Hide the hats',
          o(3, "The box disappears overnight with no explanation. The rumor that you burned it does more good than the box ever could.", { culture: 3, morale: -1, prepD: 2 }),
          o(1, "The merchandise department would like its box back, and has copied the owner.", { culture: 1, owner: -2, morale: 1 })),
        ch('Pick a fight in practice',
          o(c => up(c.coach.mot), "You stop a perfectly good period and take it apart. They are startled, then angry, then excellent.", { prepO: 3, prepD: 3, morale: -3 }),
          o(2, "They have seen a coach manufacture a crisis before. A few of them grade the performance.", { culture: -2, morale: -1 })),
        ch('Let a happy team be happy',
          o(c => up(c.m.culture), "It turns out they were laughing in meetings and also listening. Good teams are often like this.", { morale: 4, fatigue: -2 }),
          o(c => dn(c.m.culture), "The walkthrough on Friday has three wrong formations and a very good joke.", { morale: 3, prepO: -3, prepD: -2 }))
      ]
    },
    {
      id: 'lk_season_gone', cat: 'locker', when: ['week'], roles: HC, w: 4, cd: 10, scene: 'locker',
      cond: c => c.week >= 14 && c.losses >= 10,
      title: 'Boxes in the hallway',
      text: "At {rec}, the playoffs are now something on television. Two players have started shipping things home. Attendance at voluntary work is down to the men who would do it on the moon, and there are still games to play.",
      choices: [
        ch('Tell them jobs are open',
          o(3, "Nobody misses the point, and practice picks up at once. It is fear, but it is well organized fear.", { prepO: 2, prepD: 2, morale: -4, culture: 1 }),
          o(1, "A few veterans reason that if their jobs are open, so is their schedule.", { morale: -5, culture: -3 })),
        ch('Make it fun again',
          o(3, "There is a golf cart race and a defensive tackle runs a route on the goal line. The film is terrible and the building is alive.", { morale: 6, fans: 2, culture: -2, prepO: -1 }),
          o(c => dn(c.m.owner), "The owner drives in during the golf cart race.", { morale: 5, owner: -5 })),
        ch('Pick one thing to be good at',
          o(c => up(c.coach.dev), "You choose third-down defense and grade nothing else. It becomes real, and it is something to start next year with.", { devAll: 2, culture: 3, prepD: 2, prepO: -2 }),
          o(1, "You choose third-down defense. The offense wonders what it is supposed to do on Wednesdays.", { devAll: 1, prepO: -3, morale: -1 }))
      ]
    },
    {
      id: 'lk_unhappy_door', cat: 'locker', when: ['week', 'bye'], roles: HC, w: 2.8, cd: 12, subj: 'unhappy', scene: 'office',
      title: 'Something is wrong with him',
      text: c => "{p} does his job and then vanishes. He used to be the first one laughing in the stretch lines, and now he dresses facing the wall. " +
        (c.p.starter ? "He plays plenty, so it is not that, or not only that." : "He is not playing much, and that is almost certainly some of it.") + " Nobody on the staff has asked him, and three of them have asked you.",
      choices: [
        ch('Ask him directly',
          o(c => up(c.p.trust), "It takes a while, and then it all comes out: the role, the way he heard about it, a conversation in August you do not remember. He is lighter for having said it.", { p: { morale: 7, trust: 5 }, xp: { mot: 1 } }),
          o(c => dn(c.p.trust), "He is fine, he says. He is fine in the way a door is fine once it is locked.", { p: { trust: -2, morale: -1 } })),
        ch('Send a teammate instead',
          o(c => up(c.m.culture), "The teammate comes back with the outline and a suggestion, both good. You act on it without saying how you knew.", { p: { morale: 5, trust: 1 }, culture: 2 }),
          o(c => dn(c.m.culture), "He works out who sent the teammate in about a minute.", { p: { trust: -5, morale: -3 } })),
        ch('Give him space',
          o(c => ti(c, 'Quiet pro', 4, 1.5), "It passes. Some men want to be left alone and mean it.", { p: { morale: 3, trust: 3 } }),
          o(2, "He reads the space as an answer. His next conversation about it is with his agent.", { p: { morale: -5, trust: -4, req: 1 } }))
      ]
    },
    {
      id: 'lk_dl_rotation', cat: 'locker', when: ['week'], roles: HD, w: 2, cd: 25, subj: 'dl', scene: 'practice',
      cond: c => c.p.starter,
      title: 'Coming off the field',
      text: "{p} does not like the rotation up front. The position coach pulls him every fourth or fifth play to keep him fresh, and he keeps leaving the field with the walk of a man returning a rental car. His backup is a clear step down.",
      choices: [
        ch('Let him play more',
          o(c => ti(c, 'Ironman', 5, 2), "He goes up by a dozen snaps and the last one looks like the first. The position coach concedes the point.", { p: { morale: 5, trust: 4, snaps: 1 }, prepD: 2, staff: -1 }),
          o(2, "He gets his snaps. Late in practice he is winning with technique and losing with lungs.", { p: { morale: 4, snaps: 1, form: -1 }, injRisk: 0.1, prepD: 1 })),
        ch('Show him the late-game tape',
          o(c => up(c.p.trust), "He watches himself get off the ball in the last five minutes, compared to a year ago. He asks to keep the clip.", { p: { trust: 4, form: 1, formW: 5 } }),
          o(2, "He sees a fresh man who could have been fresh and on the field.", { p: { morale: -3 }, prepD: 1 })),
        ch('Let him call his own subs',
          o(c => ti(c, 'Leader', 4, 2), "He taps his helmet when he needs one, and it is more often than anyone expected. He is honest about it because it is his.", { p: { trust: 5, morale: 3 }, culture: 2 }),
          o(2, "He has not needed one yet, he reports, breathing like an accordion.", { p: { morale: 3, form: -2, formW: 2 }, prepD: -1 }))
      ]
    },
    {
      id: 'lk_edge_sacks', cat: 'locker', when: ['week'], roles: HD, w: 2, cd: 25, subj: 'edge', scene: 'film',
      cond: c => c.p.starter && played(c),
      title: 'Sacks pay, contain does not',
      text: c => "{p} keeps rushing upfield past the quarterback, who keeps stepping through the space he left. Contain is his job on this call. Sacks are his living, " + ti(c, 'Money first', "and he has made it plain that he knows the market rate for each one.", "and nobody ever made an all-star team by forcing a throwaway."),
      choices: [
        ch('Make him play contain',
          o(c => ti(c, 'Quiet pro', 4, 2), "He sets the edge like a wall and the whole front looks smarter. The stat sheet will have nothing to say about him.", { prepD: 3, p: { trust: 1, morale: -3 }, culture: 2 }),
          o(2, "He plays contain with all the joy of a man guarding a parking lot.", { prepD: 2, p: { morale: -6, form: -1 } })),
        ch('Scheme him free to rush',
          o(c => up(c.coach.def), "You put a linebacker behind him to clean up the edge, and he is let loose. The linebacker's workload is a separate conversation.", { p: { form: 3, formW: 4, morale: 5, trust: 4 }, prepD: 1, fatigue: 2 }),
          o(2, "He gets his rush. The scout team gets a draw play that you have already seen in a bad dream.", { p: { morale: 5, trust: 2 }, prepD: -2 })),
        ch('Pay him in third downs',
          o(3, "First and second down he does the job, and on third he does whatever he likes. He agrees to it on the spot.", { p: { trust: 3, morale: 1 }, prepD: 2, culture: -1 }),
          o(1, "The scout team runs on third down and he is already in the parking lot.", { p: { trust: 2 }, prepD: -1 }))
      ]
    },
    {
      id: 'lk_ol_thanks', cat: 'locker', when: ['week'], roles: HO, w: 1.8, cd: 35, subj: 'ol', scene: 'locker',
      title: 'Nobody thanks the line',
      text: "The team's latest hype video thanked the crowd, the quarterback, a sponsor and the drumline. {p} noticed that it did not thank the offensive line. He has not complained. He mentioned it to one person, who mentioned it to everyone.",
      choices: [
        ch('Open the film with the line',
          o(3, "The first ten clips are all blocks, some of them forty yards downfield. The receivers are made to clap, and do so lightly.", { p: { morale: 5, trust: 3 }, prepO: 2, morale: -1 }),
          o(1, "You take ten minutes to praise the line in front of {qb}, who has the bruises to offer a counterpoint and is wise enough not to.", { p: { morale: 4 }, morale: 1 })),
        ch('Have {qb} buy dinner',
          o(c => up(c.m.morale), "Seven linemen, one card, and a restaurant that has to send out for more potatoes. The pocket is spotless on Wednesday.", { p: { morale: 4, trust: 2 }, prepO: 3, fatigue: 1 }),
          o(1, "The other position groups would like to know when their dinner is.", { p: { morale: 4 }, morale: -2, prepO: 1 })),
        ch('Tell them it is the job',
          o(c => ti(c, 'Quiet pro', 4, 2), "They like that better than they would admit. By lunch somebody has printed it on a shirt.", { culture: 3, p: { morale: 1 } }),
          o(2, "It is the job. It would have cost you nothing to say thanks.", { p: { morale: -4, trust: -3 } }))
      ]
    },
    {
      id: 'lk_old_qb', cat: 'locker', when: ['week', 'camp'], roles: HO, w: 2, cd: 35, subj: 'oldqb', scene: 'film',
      cond: c => c.p.age >= 33,
      title: 'The plan or the bridge',
      text: "{p} has been in enough quarterback rooms to know what it means when a team starts watching college film with the door closed. He has raised it with you calmly. He would like to know whether he is the plan or the bridge.",
      choices: [
        ch('Tell him he is the plan',
          o(3, "He believes you because he has decided to. The next two weeks of preparation are a clinic.", { p: { trust: 5, morale: 5, form: 1, formW: 4 }, scout: -2 }),
          o(1, "He asks if that will still be the plan in the spring. You take slightly too long.", { p: { trust: -4, morale: -2 } })),
        ch('Tell him he is the bridge',
          o(c => ti(c, 'Mentor', 5, 1.5), "He appreciates the honesty more than the content. He asks when he can start teaching the next one.", { p: { trust: 5, morale: -3 }, culture: 4 }),
          o(c => ti(c, 'Competitor', 4, 1.5), "He intends to be a very difficult bridge to get across.", { p: { form: 3, formW: 5, trust: -2, morale: -4 } })),
        ch('Say you do not know yet',
          o(3, "It is true, and he can tell. It is also a month of him reading your face in meetings.", { p: { trust: 2, morale: -3 }, xp: { mgmt: 1 } }))
      ]
    },
    {
      id: 'lk_practice_music', cat: 'locker', when: ['week'], roles: HC, w: 1, cd: 50, scene: 'practice',
      title: 'Control of the speaker',
      text: `Music at practice was your idea. Now there is a dispute over it, with factions. The defensive backs hold the playlist, the offensive line wants country on Thursdays, and the specialists have submitted a petition for "anything with a guitar." It has nine signatures.`,
      choices: [
        ch('Winner of each period picks',
          o(3, "Suddenly seven-on-seven is worth something. The line wins once and plays the same song eleven times.", { prepO: 1, prepD: 1, morale: 2, injRisk: 0.1 }),
          o(1, "The defense wins so often that the offense starts requesting crowd noise instead.", { prepD: 2, morale: -1, prepO: -1 })),
        ch('Crowd noise only',
          o(3, "The communication gets better and the mood gets worse. Nobody has ever hummed crowd noise in the shower.", { prepO: 3, morale: -4 })),
        ch('Play your own music',
          o(c => up(c.m.morale), "It is so uncool that it goes all the way around. By Friday they are singing it at you.", { morale: 4, prepD: -1 }),
          o(1, "The factions make peace in order to unplug it.", { morale: 1, culture: -1 }))
      ]
    },
    {
      id: 'lk_ping_pong', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 60, scene: 'locker',
      cond: c => c.streak <= -2,
      title: 'The ping-pong table',
      text: "You are losing, and an old assistant thinks the ping-pong table should go. He has seen it done elsewhere and says it sends a message. The table is in the middle of the locker room, there is a bracket on the wall, and the third seed is a practice squad guard.",
      choices: [
        ch('Remove the table',
          o(c => dn(c.m.culture), "It is gone by morning. The bracket stays up as a memorial, and the message received is that it was the table's fault.", { morale: -5, culture: 1, media: -1 }),
          o(c => up(c.m.culture), "A couple of veterans had wanted it gone for weeks. The dead hour after lunch fills up with film.", { culture: 3, morale: -2, prepD: 2 })),
        ch('Leave it and join the bracket',
          o(3, "You lose to a rookie in front of forty people. It is the loosest the room has been since the losing started.", { morale: 5, culture: -1 }),
          o(1, "A photo of you mid-serve runs next to the standings.", { morale: 3, media: -3, fans: -2 })),
        ch('Let the players decide',
          o(3, "They vote to cover it with a tarp until you win. The tarp gets a name.", { culture: 3, morale: -1 }))
      ]
    },
    {
      id: 'lk_jersey_number', cat: 'locker', when: ['pre', 'camp'], roles: HC, w: 1.2, cd: 40, subj: 'rookie', scene: 'locker',
      title: 'The number is taken',
      text: "{p} wants the number he wore in college. It belongs to a six-year veteran who covers kicks and has turned down two cash offers and a jet ski. The rookie is out of ideas and has come to you, which the veterans will hear about shortly.",
      choices: [
        ch('Tell him to earn it',
          o(c => ti(c, 'Competitor', 4, 2), "He picks a number nobody wants and sets out to make it famous. The veteran approves, and keeps his own.", { p: { trust: -1, dev: 1 }, culture: 3 }),
          o(1, "He wears the new number like a borrowed jacket.", { p: { morale: -4 }, culture: 2 })),
        ch('Broker a deal',
          o(c => up(c.coach.neg), "You land on a charity donation and the rookie carrying the man's bags until December. Both of them think they won.", { p: { morale: 5, trust: 4 }, morale: 1, xp: { neg: 1 }, fans: 1 }),
          o(2, "The price goes to three jet skis once he learns that you are involved.", { p: { morale: -2 }, morale: 1, rep: -1 })),
        ch('Assign it to the rookie',
          o(3, "The rookie gets his number and the whole kickoff team gets an opinion of him.", { p: { morale: 6, trust: 4 }, culture: -4, morale: -3 }))
      ]
    },
    {
      id: 'lk_exit_interviews', cat: 'locker', when: ['end'], roles: HC, w: 3, cd: 15, scene: 'office',
      title: 'Exit interviews',
      text: c => "Fifty-three players, ten minutes each, and one question at the end about what should change. " +
        (c.winPct >= 0.55 ? "It was a decent season, so they are generous. " : "It was a long season, so they are not. ") +
        "By the thirtieth man a pattern has emerged: a third of them named the same position coach, and not to praise him.",
      choices: [
        ch('Take it to the coach',
          o(c => up(c.m.staff), "He is stung for a day and then asks for the details. He will be a better coach in August.", { staff: 2, culture: 2, xp: { mgmt: 1 } }),
          o(c => dn(c.m.staff), "He wants names. The rest of the staff wants to know what was said about them.", { staff: -6, culture: 1 })),
        ch('Move him to another role',
          o(3, "The players see that the question was a real one. Next year's interviews will be longer.", { morale: 4, culture: 2, staff: -4 })),
        ch('Keep it to yourself',
          o(3, "You file it and watch. The players watch you watching.", { staff: 2, culture: -3, morale: -2 }),
          o(1, "By spring he has worked it out on his own from the silence, and he has changed more than you would have asked him to.", { staff: 1, devAll: 1 }))
      ]
    },
    {
      id: 'lk_playoff_eve', cat: 'locker', when: ['playoffs'], roles: HC, w: 4, cd: 1, scene: 'locker',
      title: 'The night before',
      text: c => "It is the last team meeting before the {opp}. " +
        (c.winPct >= 0.7 ? "You are expected to win, and everyone in the room has been told so by every person they have met this week. " : "Most people have you going home tomorrow, and the room is well aware of it. ") +
        "They have your plan. They have about eight minutes of attention left.",
      choices: [
        ch('Go over three calls, sit down',
          o(3, "Third down, red zone, last two minutes. They leave knowing exactly what they need to know and feeling about the same as before.", { prepO: 2, prepD: 2 })),
        ch('Speak from the heart',
          o(c => up(c.coach.mot), "You do not use a single note. Nobody moves for a while afterward, and then the biggest man in the room blows his nose.", { morale: 6, culture: 1, xp: { mot: 1 } }),
          o(c => dn(c.coach.mot), "It gets away from you around the fourth minute. They have learned something about you, and nothing about the {opp}.", { morale: -2 })),
        ch('Give the floor to the veterans',
          o(c => up(c.m.culture), "Four players speak and none of them runs over. It is better than anything you had written down.", { morale: 4, culture: 4 }),
          o(2, "The third one goes on for a long time about a loss from years ago. The mood, which had been good, becomes thoughtful.", { morale: -3, culture: 2 }))
      ]
    },
    {
      id: 'lk_playoff_newcomers', cat: 'locker', when: ['playoffs'], roles: HC, w: 2, cd: 4, subj: 'youngster', scene: 'practice',
      title: 'Loud games, young player',
      text: "{p} has not played many games like this one. He is either perfectly calm or has not realized what is happening, and his position coach cannot tell which. The {opp} have a habit of finding the youngest man on the field early.",
      choices: [
        ch('Tell him they are coming',
          o(c => ti(c, 'Competitor', 5, 2), "He smiles for the first time all week. The {opp} may regret the attention.", { p: { form: 3, formW: 2, trust: 3 } }),
          o(2, "He was fine until you said that.", { p: { form: -2, formW: 1, morale: -3 } })),
        ch('Protect him in the plan',
          o(3, "He gets help on every obvious down. It costs you a man somewhere else, and he knows who asked for it.", { p: { trust: -1, form: 1, formW: 2 }, prepO: -1, prepD: -1 })),
        ch('Say nothing to anyone',
          o(c => ti(c, 'Quiet pro', 4, 2), "He turns out to be the calm kind. It is worth knowing for the next ten years.", { p: { dev: 2, form: 1, formW: 2 } }),
          o(1, "He turns out to be the other kind, and finds out during the walkthrough.", { p: { form: -3, formW: 1, dev: 1 } }))
      ]
    },
    {
      id: 'lk_star_wednesdays', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 30, subj: 'star', scene: 'practice',
      cond: c => c.p.age >= 28 && c.week >= 4,
      title: 'Wednesdays off',
      text: "{p} would like Wednesdays off for the rest of the year. The trainers back him, and the tape does too, since he plays better rested. The issue is the nine other men who would like Wednesdays off and do not have his tape.",
      choices: [
        ch('Give him Wednesdays',
          o(3, "He is fresh for Sundays. On Wednesdays he stands behind the drill in a hoodie, and everybody can see the hoodie.", { p: { form: 2, formW: 6, trust: 4, morale: 4 }, culture: -3 }),
          o(c => ti(c, 'Leader', 3, 1), "He spends the day off coaching the man taking his reps. The complaints never start.", { p: { form: 2, formW: 6, trust: 4 }, culture: 2, devAll: 1 })),
        ch('Set an age rule',
          o(3, "Everyone over thirty with enough snaps gets Wednesdays. It is fair, it is clear, and practice now looks like a youth league.", { culture: 1, fatigue: -4, prepO: -2, prepD: -2, p: { morale: 2 } })),
        ch('Everyone practices',
          o(c => ti(c, 'Quiet pro', 3, 1.5), "He shrugs and goes full speed, and that ends the subject for all nine of the others.", { culture: 4, p: { morale: -2 }, fatigue: 1 }),
          o(2, "He practices, at a speed that makes his point for him.", { p: { morale: -5, trust: -4, form: -1 }, culture: 1 }))
      ]
    },
    {
      id: 'lk_star_film_callout', cat: 'locker', when: ['week'], roles: HC, w: 2, cd: 25, subj: 'star', scene: 'film',
      cond: c => played(c),
      title: 'Clip number fourteen',
      text: "Clip fourteen in tomorrow's team film is {p} missing an assignment that a rookie would be benched for. He is your best player, and it was one play. The other thirteen clips feature men with less job security, and all of them will be waiting to see whether fourteen makes the cut.",
      choices: [
        ch('Show it with the rest',
          o(c => ti(c, 'Leader', 5, 2) * up(c.p.trust) / 2, "He puts his own hand up before you can say anything. That one hand does more for the room than a month of slogans.", { p: { trust: 3 }, culture: 6 }),
          o(2, "He sits through it without moving. He is excellent all week, and he does not speak to you during any of it.", { p: { trust: -5, morale: -4, form: 2, formW: 2 }, culture: 4 })),
        ch('Show him privately',
          o(3, "He sees it, winces, and thanks you for the courtesy. In the meeting, there is a small murmur after clip thirteen.", { p: { trust: 5, form: 1, formW: 2 }, culture: -3 })),
        ch('Cut the whole segment',
          o(3, "Nobody is embarrassed and nobody is corrected. The video coordinator puts the reel in a folder called someday.", { morale: 3, culture: -2, prepD: -1 }))
      ]
    },
    {
      id: 'lk_scout_star', cat: 'locker', when: ['week'], roles: HC, w: 1.6, cd: 25, subj: 'youngster', scene: 'practice',
      cond: c => !c.p.starter && c.p.ovr < 76 && !['K', 'P'].includes(c.p.pos),
      title: 'Too good on Wednesdays',
      text: "{p} is wrecking practice. He is on the scout team, playing the part of an opponent, and he has beaten the starters often enough that somebody asked him to ease up. The starters say he is guessing. He has guessed right nine times.",
      choices: [
        ch('Tell him to keep going',
          o(c => up(c.m.culture), "The starters fix their problems because they have no choice. He gets a round of applause at the Friday meeting, some of it sincere.", { p: { morale: 5, trust: 3, dev: 1 }, prepO: 2, prepD: 1, fatigue: 2 }),
          o(2, "The drill stops being about the {opp} and becomes about him. The timing work suffers, and so do a few reputations.", { p: { morale: 4, dev: 1 }, prepO: -2, morale: -2 })),
        ch('Give him five snaps Sunday',
          o(c => ti(c, 'Raw', 1.5, 3), "He learns the five snaps like scripture. You have never seen anyone so ready for so little.", { p: { dev: 2, morale: 6, trust: 4 }, fans: 1 }),
          o(2, "He knows the {opp} plays perfectly and his own team's plays approximately.", { p: { dev: 1, form: -1 }, prepD: -2 })),
        ch('Ask him to play the card',
          o(3, "He goes back to doing exactly what the card says. The starters win again and learn nothing, in good spirits.", { p: { morale: -5, trust: -3 }, prepO: 1, morale: 1, culture: -2 }))
      ]
    },
    {
      id: 'lk_hot_seat_room', cat: 'locker', when: ['week'], roles: HC, w: 3.5, cd: 14, scene: 'locker',
      cond: c => c.hot >= 65,
      title: 'They can read',
      text: "Your job security is the top story in {city}, with a graphic. The players have seen it. Some of them have been through a coaching change before and are quietly working out where they would fit in the next man's scheme. Nobody has brought it up, which makes it very loud.",
      choices: [
        ch('Bring it up yourself',
          o(c => up(c.m.morale), "You put the graphic on the big screen and ask if anyone has a better photo of you. They laugh, and then they work.", { morale: 5, prepO: 1, prepD: 1, xp: { mot: 1 } }),
          o(c => dn(c.m.morale), "You joke about it and the laugh is a bit late. A few of them had not known it was that bad.", { morale: -4 })),
        ch('Ask the captains for help',
          o(c => up(c.m.culture), "They hold the room together and never tell you how. You owe them, and they know that too.", { culture: -1, morale: 4, prepD: 2 }),
          o(2, "One of them tells you the truth about how many are still listening. You asked.", { morale: -2, xp: { mot: 1, mgmt: 1 } })),
        ch('Ignore it and coach',
          o(3, "The meetings start on time and the plan is good. If it is going to end, it will end organized.", { prepO: 2, prepD: 2, morale: -2 }))
      ]
    },
    {
      id: 'lk_kicker_alone', cat: 'locker', when: ['week'], roles: HC, w: 1.2, cd: 45, subj: 'k', scene: 'practice',
      title: "The specialists' field",
      text: "{p} and the other specialists practice on a separate field, finish at noon and have invented a sport involving a trash can. The rest of the team resents it lightly. On Sunday the game might come down to a man most of them have never spoken to.",
      choices: [
        ch('Put them in every meeting',
          o(3, "The specialists sit through two hours of protection install and ask some surprisingly good questions. The trash can sport goes into decline.", { culture: 2, p: { morale: -4 }, morale: 1 }),
          o(1, "{pl} spots a tell in the punt protection that eleven coaches had missed. He asks if he can go now.", { prepO: 1, prepD: 1, p: { trust: 2, morale: -2 } })),
        ch('Teach everyone the sport',
          o(3, "The linebackers are awful at it. The final draws a crowd, and people start learning the holder's name.", { morale: 4, p: { morale: 4, trust: 2 }, prepO: -2 })),
        ch('Leave them be',
          o(c => ti(c, 'Quiet pro', 4, 2), "Routine is the whole job for a specialist, and his is working.", { p: { form: 1, formW: 5, trust: 3 } }),
          o(1, "He has one bad day, and there is nobody within ten feet of him on the bench.", { p: { morale: -4, form: -1 } }))
      ]
    },
    {
      id: 'lk_busted_coverage', cat: 'locker', when: ['week'], roles: HD, w: 2, cd: 28, subj: 's', scene: 'film',
      cond: c => c.p.starter && c.p.ex >= 2 && played(c),
      title: 'Whose man was that',
      text: "There was a busted coverage on Sunday that went for a long gain, and the film shows two defenders pointing at each other. {p} was one of them. By the call sheet it was not his man. The one whose man it was is a rookie, and he is looking at the floor.",
      choices: [
        ch('Say whose bust it was',
          o(3, "The record is straight and {pl} is satisfied. The rookie will think about it every time he hears that call, for better or worse.", { p: { trust: 4, morale: 2 }, devAll: -1, prepD: 1 }),
          o(c => ti(c, 'Leader', 4, 1), "{pl} cuts in to say he should have echoed the call. It is generous, and also true.", { p: { trust: 5 }, culture: 5, prepD: 2 })),
        ch('Say it was your fault',
          o(c => up(c.m.morale), "You say the call came in late. Both of them know it did not, and both of them sit up.", { morale: 4, culture: 1, devAll: 1 }),
          o(2, "It ends the conversation before anyone has learned who was supposed to be where.", { morale: 2, prepD: -2 })),
        ch('Make the two sort it out',
          o(c => up(c.p.trust), "They come back in twenty minutes with a hand signal. They use it all week, including at lunch.", { prepD: 3, p: { trust: 2 }, culture: 2 }),
          o(1, "The veteran does the sorting and the rookie gets sorted.", { prepD: 1, morale: -2, p: { morale: 1 } }))
      ]
    }
  );
})();
