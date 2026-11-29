# Making Pixel Jet War Challenging and Fun with 1–5 Viewers (MVP 2)

Scope: game-design approaches for small-audience participation: PvE/waves, bosses, co-op goals, per-session progression, difficulty scaling, and switching between small-audience and large-audience PvP. Inputs available: comments (A/B, text), aggregated likes, optional gifts. One shared screen captured to TikTok LIVE. Current game: HP 15, 3 bots per team (10 s respawn), ~4 min rounds, kill target max(30, 4×peak players).

Source-quality note: primary developer documents were hard to get. The Valve L4D AI Director PDF downloaded but could not be parsed (no PDF tools in the environment). Several stream-game sources are vendor or itch.io pages. Fan wikis (RealmEye, DRG wiki) are the best available numeric sources for player-count scaling. All tuning numbers labeled "Inference" are my proposals, not sourced facts.

---

## 1. Wave/horde/boss design and formulas for scaling with participant count

### Takeaway
Shipped co-op games scale enemy HP **sub-linearly** with player count: a 1-player baseline plus about 10–20% per extra player, often with bigger bonuses for bosses. Count and toughness are tuned separately (Deep Rock Galactic). Linear or exponential wave ramps are known traps. Designers use a "threat budget" per wave and hand-tune it. Bosses should have 2–3 phases marked on a split HP bar, telegraph every attack, and get more intense toward the end.

### Cited Findings
- RealmEye (Realm of the Mad God fan wiki) describes a linear HP-scaling model: **Scaled HP = b·(1 − s + s·p)**, where b = base HP, p = player count, and s = per-player scaling rate of **0.1 or 0.2**. Bosses use a quadratic variant that adds a term growing with the square of extra players and get larger per-player increases than normal enemies. This is a fan wiki, not official documentation — [RealmEye HP Scaling](https://www.realmeye.com/wiki/hp-scaling) (page content would not load directly; formula from search extract)
- A Guild Wars 2 fan data page reports enemies scaling by a fixed ratio of **0.1 or 0.2 of base health per player**. It says there isn't enough data on the threshold for boss scaling — [GW2 Wiki: Intricity/Scaling data](https://wiki.guildwars2.com/wiki/User:Intricity/Scaling_data)
- Deep Rock Galactic scales by **both** Hazard level and player count, with separate multipliers for enemy count and for damage resistance (effective HP). Hazard 3 examples:
  - Enemy count: 0.50 (solo), 0.50 (2), 0.80 (3), 1.10 (4).
  - Extra-large ("boss-class") resistance: 0.50 → 0.55 → 0.90 → 1.20.
  - Normal-enemy resistance stays flat at 1.10 regardless of player count.

  So small enemies get *more numerous*, while big enemies get *tougher*, and a solo player faces roughly half the count and half the big-enemy HP of a 4-player team — [DRG Wiki: Hazard Level / Difficulty Scaling](https://deeprockgalactic.wiki.gg/wiki/Hazard_Level)
- DRG Hazard 5 big-enemy resistance runs from 0.75 solo to 1.70 at 4 players, about 2.3× from 1 to 4 players. Elite resistance runs from 1.30 to 1.65 — [DRG Wiki](https://deeprockgalactic.wiki.gg/wiki/Hazard_Level)
- Serious Sam: standard co-op has a hardcoded per-player enemy strength increase, and some boss types get *extra* per-player strength even in modes without general scaling (community forum source) — [Steam discussion](https://steamcommunity.com/app/564310/discussions/0/1471966894873061609)
- A Don't Starve Together community proposal suggests scaling **damage taken** instead of HP, with the per-player bonus **capped at about 20%** — [Klei forums](https://forums.kleientertainment.com/forums/topic/169689-boss-multiplayer-difficulty-scaling/)
- Wave ramps:
  - A naive `wave × 4` spawn count was rejected as too simplistic. The advice was to playtest and curve-fit — [gamedev.net thread](https://www.gamedev.net/topic/627974-zombie-game-wave-difficulty-progression/)
  - An exponential count of 10^(wave/2) reached about 30,000 enemies by wave 9 (cautionary example) — [itch.io devlog via search](https://itch.io/blog/636726/a-balancing-act-between-too-random-and-too-hard)
  - The "danger level" budget = wave × constant pattern separates spawn budget from enemy type — [GDevelop forum](https://forum.gdevelop.io/t/automatic-gradual-enemy-horde/64970)
  - Enemy-type spawn probabilities can be recalculated each wave to shift smoothly toward each type's "peak wave" — same search set ([itch.io post](https://itch.io/post/14431496))
- Shmup boss design (Game Developer):
  - Split the HP bar visually to mark pattern changes, and cycle several attacks within each section.
  - Vary dodge positions, not just bullet patterns.
  - An expert should beat a boss in about **½ the normal time**, and a struggler should not take more than about **4×**.
  - A mid-boss should never outlast the end boss.
  - The end of the fight should be more intense than the start, for example a death-burst of bullets.
  - Satisfying break-apart and charge sounds matter.

  — [Game Developer: Video game boss design for shmups](https://gamedeveloper.com/design/video-game-boss-design-for-shmups)
- Telegraphing:
  - Telegraphs are "one of the most important aspects" of shmup enemy design — [Game Developer: Enemy attacks and telegraphing](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing)
  - Heavier attacks should get longer wind-ups, ideally with two cues at once (pose/glow plus sound) — [Bugnet: How to design enemy attack telegraphs](https://bugnet.io/blog/how-to-design-enemy-attack-telegraphs)
  - 2–3 phases suit most bosses — [molbv: Boss phases](https://molbv.github.io/blog/2025-07-08-boss-phases.html)
  - If the player kills the enemy before the wind-up resolves, the telegraph is decorative — [scoutski: boss design](https://scoutski.github.io/posts/boss-design/)
- Arcade "rank" (classic, 1996): Battle Garegga raises hidden difficulty as you power up, collect options and survive, and lowers it when you die. Fewer lives at death means a bigger rank drop, so players suicide on purpose to control rank. Performance-based DDA that players can see and exploit becomes a meta-game — [Wikipedia: Battle Garegga](https://en.wikipedia.org/wiki/Battle_Garegga); [shmups.wiki Advanced Rank](https://shmups.wiki/library/Battle_Garegga/Advanced_Rank)

### Inferences
- **Boss HP formula for Pixel Jet War**, using the sourced sub-linear pattern: `bossHP = B × (1 + 0.6·(n−1))^0.85`, or simply `B × (1 + s·(n−1))` with s ≈ 0.5–0.7. Here n = active human jets in the last 30 s and B is tuned so **1 viewer tapping at a moderate rate kills it in ~60–75 s**. s is larger than the MMO's 0.1–0.2 because in this game each extra human adds a whole jet's DPS (likes→fire), not a fractional contribution. With likes as the damage source, measure **DPS per active player** in testing and set B = target_seconds × measured_DPS_1p.
- Alternative that is more robust for TikTok: scale on **likes per second** instead of player count, because likes are the real damage input. Use `bossHP = T_target × EMA(likes/s over last 20 s) × dmgPerLike × 1.2`, clamped to [min, max]. This is an "auto-tuned" time-to-kill.
- Follow DRG's split: as players increase, add **more small enemies** (bot count 3→5) but scale the **boss's toughness**. Do not make the boss shoot harder for 1 player.
- Wave curve proposal, threat budget per wave: `budget(w) = 4 + 3·w` (linear), plus a "spike" wave every 3rd wave at ×1.5, then a short breather. Enemy costs: scout drone 1, gunship 3, kamikaze 2, elite 5. Wave 1 = 7 points (about 4–5 weak enemies), wave 5 = 19 points. A boss on wave 5 or at minute 3 of a 4-min round gives 1 viewer a clear arc: warm-up → escalation → boss → victory/defeat.
- Boss shape for a ~60–90 s fight: 3 HP segments (100–66–33%). Each segment adds one new attack. Every attack gets about a 1.0–1.5 s glow+sound wind-up, and "big" attacks about 2 s with an on-screen countdown. The last segment adds an enrage at 2× fire rate.
- Avoid Garegga-style hidden rank, because viewers can't learn hidden systems in a 4-min drop-in session. If you use DDA, make it visible ("Threat Level 3").

### Gaps
- I could not confirm RealmEye's exact quadratic boss coefficients (the page didn't render).
- I found no published formula from a TikTok LIVE or stream game for boss HP vs participant count.
- I found no quantitative data on optimal wave escalation slope. All sources say "playtest and curve-fit".

---

## 2. Co-op/community goals on streams (Hype Train, Stream Raiders, raid bosses, tower defense)

### Takeaway
Shared progress bars with a **timer that resets if contributions stop** create urgency (Hype Train). So do visible attribution (names on screen, "last hit" crowns) and thresholds the platform sizes to the channel. Design for stream delay: avoid split-second decisions, and count *actual* participants, not chat size. Small groups coordinate, and large crowds make noise.

### Cited Findings
- Twitch Hype Train:
  - It starts when a burst of support events lands in a short window. The streamer sets the kickoff from **3 to 25 events within 5 minutes**.
  - Level goals have selectable difficulty (Easy → Insane).
  - The train resets if support stops before the timer runs out.
  - A cooldown of **1–8 h** applies afterward.
  - Rewards are tiered emotes by level reached (10/25/50/100, per a 2024 update).
  - Sources are third-party guides, not official Twitch docs.

  — [Streamlabs: What are Twitch Hype Trains](https://streamlabs.com/content-hub/post/what-are-twitch-hype-trains); [StreamScheme guide](https://www.streamscheme.com/twitch-hype-train-complete-guide/); [Dotesports rewards](https://dotesports.com/streaming/news/all-twitch-hype-train-rewards-how-to-get-infinitekappa-emote); [Engadget 2020 launch](https://www.engadget.com/2020/01/08/twitch-hype-train/)
- Streamlabs StreamBoss: every channel event (follow, sub, tip, cheer) damages an on-screen boss, and **the viewer who deals the last hit becomes the next boss**. That is a self-renewing loop with personal stakes — [Streamlabs blog](https://blog.streamlabs.com/streamboss-is-here-battle-your-way-to-fame-and-glory-9f814b0e5eb1)
- StreamAvatars `!boss` command starts a viewer boss battle with a default reward of 200 loyalty points, and custom loot can be set — [StreamAvatars docs](https://docs.streamavatars.com/stream-avatars/commands/minigames-and-fun-commands/boss)
- Stream Raiders (Captain.tv): the streamer is the "Captain" and viewers place units on a shared battlefield. Progress through campaign maps unlocks units and levels up a persistent army. Battles reportedly come in roughly 30-minute cycles. These are aggregator sources, and I found no official mechanics doc — [PlayPile](https://playpile.gg/games/stream-raiders); [Lutris](https://lutris.net/games/stream-raiders); [yespress Captain.tv profile](https://yespress.io/captain-tv)
- TikTok "Boss Fight" game (itch.io): viewers split into **attackers** who damage the boss and **donors who shield the boss**. That gives a two-sided tug-of-war around one boss — [smoo-games itch.io](https://smoo-games.itch.io/tiktok-live-game-boss-fight)
- TikTok LIVE dev guide:
  - Map gifts by diamond value: <10 small effect, 10+ power-up, **100+ triggers a boss**.
  - Use chat for commands with per-user cooldowns.
  - Use likes for difficulty/speed via running totals.
  - Show viewer names in-game and give clear feedback on every interaction.
  - The guide gives no small-audience guidance, and its viewer/100 spawn-rate formula breaks at small counts.

  — [tik.tools TikTok LIVE game guide](https://tik.tools/guides/tiktok-live-game)
- Choice Chamber / "Twitch Plays" lessons:
  - Polls stay open **up to 60 s** because stream delay is **≥20 s and can exceed 1 min**.
  - Pick decisions that "don't need to happen just this second".
  - Small groups strategize, and large crowds are noisy.
  - Periodically poll to count *actual* active participants and set critical-mass thresholds from that.
  - Immediate acknowledgement of each participant (hello bubbles) is "very satisfying".
  - Audiences start generous, then seek challenge.
  - Around 1,000 participants can justify a special boss.

  — [Game Developer: Twitch Plays Everything](https://www.gamedeveloper.com/design/twitch-plays-everything-designing-for-a-new-frontier); GDC postmortem listing: [Designing for One to One Million](https://gdcvault.com/play/1023042/Designing-for-One-to-One)
- Marbles on Stream: each viewer gets a named marble in a no-skill race, and bits trigger effects (weather, explosions) that create "hype moments". This is a low-effort, name-on-screen participation model (fan walkthrough) — [walkthrough](https://williams-blogger.blogspot.com/2025/05/marbles-on-stream-ultimate-walkthrough.html)
- Crowd Control on TikTok maps follows, likes, shares and gifts to effects in 150+ games — [Crowd Control TikTok](https://crowdcontrol.live/tiktok)

### Inferences
- What made these work: (1) one big shared bar, (2) a decaying timer (keep contributing or lose it), (3) attribution (names, last-hit crown), (4) tiers that celebrate progress (levels 1→5), and (5) rewards that are status, not power.
- For Pixel Jet War: add a **"Boss Train"** like-meter. Likes fill a meter; filling it calls a boss. If likes stop for about 15 s the meter drains about 5%/s. Set the threshold from the recent like-rate (e.g., 45 s of the trailing average like rate) so it fills in about a minute at any audience size.
- Because of 20–60 s stream delay, boss telegraphs that require viewers to *react* (e.g., "spam likes now to break shield") need windows ≥ 8–10 s. Make them **charge-ups** ("Shield break: 300 likes in 10 s") rather than reflex dodges. The jet itself auto-aims and orbits, so the dodging is done by the AI, not the viewer.
- Use StreamBoss's "last hit becomes the boss / gets a crown" for personal stakes even with 1 viewer. The single viewer always gets the crown, so pair it with a personal best ("Fastest boss kill: 52 s").
- The attacker-vs-shielder split is a good bridge mode for 2–5 viewers. Team A attacks the boss and team B charges its shield, or both teams race to deal more boss damage.

### Gaps
- No official Stream Raiders mechanics (unit cap, raid timer, scaling with viewer count) found.
- No retention or engagement data comparing co-op boss vs PvP formats on TikTok LIVE.
- No primary Twitch documentation fetched for current Hype Train thresholds.

---

## 3. Per-session progression and short-term goals without healing

### Takeaway
Use **non-heal** progression: session XP/levels that unlock cosmetics, titles or *offensive* perks; kill-streak and comeback rewards like Street Fighter 4's Ultra (power earned by taking a beating, not by being healed); and MVP recognition. Catch-up mechanics keep tension, but too much makes early play pointless, and hardcore players resent their lead being erased.

### Cited Findings
- Catch-up ("rubber band") mechanics give trailing players a boost to keep games tense, but **too much catch-up means the winner isn't decided until the very end**, making early moves meaningless — [MPRA paper on Catch-Up game](https://mpra.ub.uni-muenchen.de/108784/1/MPRA_paper_108784.pdf)
- Street Fighter 4's Ultra is a good catch-up: a high-damage move only available *after taking a beating* that still needs skill to land. Mario Kart's Blue Shell is a bad one, because it discourages good decisions — [Law of Game Design: Rubber Bands](https://lawofgamedesign.com/tag/mario-kart/)
- Mario Kart items aimed at leaders are stronger than those aimed backward, which builds a negative feedback loop — [Chemeketa: Feedback Loops](https://computerscience.chemeketa.edu/cis125greader/MechanicsDynamics/FeedbackLoops.html)
- Rubber banding suits casual audiences more than hardcore ones, since hardcore players are annoyed when their advantage is nullified — [Game Developer: Value of rubber banding](https://gamedeveloper.com/design/the-value-of-rubber-banding-an-engagement-driver-); in Split/Second it is the core point — [Game Developer: Rubber banding as a design requirement](https://gamedeveloper.com/design/rubber-banding-as-a-design-requirement)
- Garegga's rank shows a perverse incentive: when dying reduces difficulty, players die on purpose. Any "comeback" tied to death must not make dying optimal — [Wikipedia: Battle Garegga](https://en.wikipedia.org/wiki/Battle_Garegga)
- Stream Raiders keeps viewers through persistent unit unlocks and army levels across sessions — [Lutris](https://lutris.net/games/stream-raiders)
- Hype Train: tiered rewards by level reached, all status/cosmetic (emotes) — [Dotesports](https://dotesports.com/streaming/news/all-twitch-hype-train-rewards-how-to-get-infinitekappa-emote)
- Showing viewer names in-game makes them feel recognized — [tik.tools guide](https://tik.tools/guides/tiktok-live-game)

### Inferences (tuning proposals, no heals)
- **Session XP and pilot rank**, keyed to the viewer's username and kept in memory for the live session:
  - Earn 10 XP per kill, 3 per assist, 25 for a boss last hit, and 1 per 20 likes contributed.
  - Rank thresholds: 50/150/300/500 XP for Rookie → Ace → Veteran → Legend.
  - Each rank changes the jet's color/trail and title above the jet. An optional offensive perk is a +1 bullet in the spread at Veteran, or +10% fire rate at Legend.
  - Cap so a new joiner in a big room isn't hopeless: perks at most +20% DPS total.
- **Kill streaks (offense only):** 3 kills → "Twin guns" for 10 s; 5 → homing missile volley; 8 → "Bounty" (enemy bots focus you, and whoever kills you gets +50 XP). Bounties also act as a natural catch-up in PvP.
- **Comeback without healing (Ultra-style):** a "Rage" meter fills from damage taken. At 10 damage taken it unlocks one screen-wide bomb, spent by typing "!bomb" or automatically. This mirrors SF4: power earned by taking a beating. Respawn can carry 2 s of invulnerability (this is not healing, though check whether the "no heal" rule allows it).
- **Losing team comeback:** if the kill gap exceeds 30% of the target, the trailing team gets a temporary "Reinforcement wing" of 1 extra bot for 30 s. Do not reduce the leader's score.
- **MVP recognition:** end-of-round card with Top damage, Most kills, Boss slayer, and Longest life. With 1 viewer, show **personal bests** for the session and all-time ("New record: 14 kills") so solo play still has a goal.
- **Short goals each round:** 1–3 visible micro-objectives such as "Kill 5 gunships", "Survive 60 s at full HP", or "Break the boss shield in <10 s", each worth +XP. These give the solo viewer agency beyond "4 vs 3".

### Gaps
- No sourced data on kill-streak tuning (counts or durations) in shooters. The search for streak/bounty design returned nothing specific.
- No research on whether persistent cross-session progression on TikTok LIVE increases returning viewers.

---

## 4. Bot AI that feels challenging but fair (DDA, rubber-banding, targeting, personalities)

### Takeaway
DDA research mostly finds positive effects on enjoyment, flow and engagement, but warns about transparency and undermining the player's sense of competence. The L4D AI Director model of pacing (build-up → peak → relax, modulated by player "stress"/intensity) is the classic template. It shapes *experience and pacing*, not just stats. Fairness comes from readable telegraphs and from always leaving the player a viable response.

### Cited Findings
- A systematic review (Mortazavi, Moradi & Vahabie, 2024, *Multimedia Tools & Applications*) covers performance-, emotion- and personality-based DDA. Most studies report significant DDA effects on enjoyment, flow, motivation, engagement and immersion (from abstract) — via search; related open overview: [Sepulveda et al., arXiv 2007.07220 "Exploring Dynamic Difficulty Adjustment"](https://arxiv.org/pdf/2007.07220.pdf)
- Fisher & Kulshreshth (2025, IntechOpen chapter) review performance-, emotion- and hybrid-based DDA. Their case study compares five difficulty strategies in a custom FPS. They flag limits: **transparency** and the **risk of undermining player competence** — [IntechOpen](https://www.intechopen.com/online-first/1228576)
- A Jyväskylä systematic mapping found DDA generally made difficulty more suitable and the experience more pleasant. **About a third of the articles didn't measure experience at all** — [JYX](https://jyx.jyu.fi/jyx/Record/jyx_123456789_95499)
- A controlled experiment on performance-based DDA and flow: Robb & Zhang, *Acta Ludologica* 2022 — [PDF](https://cejsh.icm.edu.pl/cejsh/element/bwmeta1.element.desklight-b63cd1f4-ca47-41c1-a000-22d136588c5a/c/AL_2022-5-1_Study-1_Robb__Zhang__1_.pdf)
- Hamlet (Hunicke & Chapman, classic 2004, on the Half-Life engine) watches inventory spending (health, ammo) to predict shortfalls and adjusts supply or enemy pressure (more weapons, faster recovery, fewer opponents when the player is struggling) — [Hamlet paper](https://users.cs.northwestern.edu/~hunicke/pubs/Hamlet.pdf)
- L4D AI Director (classic 2008–09): cycles **Build Up → Peak → Relax** using intensity. After a peak it stops spawning extra enemies to give a relax period. When players dominate they get more hordes, and when they struggle they get fewer infected and more health kits (secondary sources) — [Giant Bomb: AI Director](https://giantbomb.com/wiki/Concepts/A_I_Director); Valve primary deck (downloaded but not parsed here): [Booth, "The AI Systems of Left 4 Dead"](https://cdn.fastly.steamstatic.com/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf); [GDC2009 Replayable Cooperative Game Design](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf)
- The Director computes a per-player "stress level" from activity. It is procedural pacing rather than simple stat tweaking. Disruption only works if players have viable responses, otherwise it feels unfair — [Game Developer: The Discomfort Zone](https://www.gamedeveloper.com/design/the-discomfort-zone-the-hidden-potential-of-valve-s-ai-director)
- A secondary site claims L4D stress thresholds of 0.75/0.25 and a 60% special-spawn cut in relax mode. This is **uncorroborated**, so do not cite as fact — [ofzenandcomputing](https://www.ofzenandcomputing.com/ultimate-left-dead-legacy-guide/)
- A 2025 game (Mecha Ritz: Steel Rondo) advertises **500 self-adjusting difficulty ranks** — [Siliconera](https://siliconera.com/?p=567184)

### Inferences (bot design for Pixel Jet War)
- **Measure the human's state every 5 s.** perf = (kills − deaths×2) over the last 60 s, plus HP%. Map it to a "threat level" from 1 to 5 shown on screen. The levels tune bot fire rate (0.6×–1.3×), bot accuracy spread (±18° → ±6°), and spawn budget. Clamp changes to 1 level per 20 s so it is never jarring. Keep it visible ("Threat ▲"), which respects the transparency concern.
- **Pacing loop (Director-style) inside a 4-min round:**
  - 0:00–0:40 build-up (scouts).
  - 0:40–1:30 first peak (gunships).
  - 1:30–1:50 relax (no spawns, music drops).
  - 1:50–2:50 escalation wave.
  - 2:50–3:50 boss.
  - 3:50–4:00 results.

  If the human dies twice in 30 s, insert an early relax. If they are dominating, pull the boss earlier.
- **Bot targeting:** bots should *prefer* the human jets (weight 3:1 vs other bots) so the viewer is the protagonist. Never focus-fire with all bots at once; cap it at 2 bots targeting the same human simultaneously.
- **Bot personalities** (name and color-tag each so viewers can read them):
  - "Rookie": slow fire, poor aim, flees at low HP.
  - "Hunter": targets the highest-scoring human, announced on screen.
  - "Sniper": long telegraphed charge shot, 1.5 s glow.
  - "Kamikaze": dives at the human and is killable before impact.

  Readable archetypes beat invisible stat buffs.
- Do not use classic racing rubber-banding (secret buffs to the losing AI). Use the visible threat level and the comeback perks in section 3 instead.
- Allied bots on the human's team should be "wingmen": slightly weaker than enemies and deferring the last hit to the human when possible (e.g., bots deal 0 damage below 2 HP to enemies the human has damaged recently). That gives the viewer more kill credit without changing outcomes much.

### Gaps
- Could not extract Booth's slide numbers (intensity decay rate, relax duration). The PDF wasn't parseable without tools. A follow-up should read the slides directly.
- No DDA studies specific to livestream/audience-controlled games found.

---

## 5. Blending PvP team battle with PvE as the audience grows (mode switching)

### Takeaway
No source gives a canonical threshold. The best evidence says: count *active* participants (not viewers), set critical-mass thresholds from that count, and scale counts and toughness separately. The design implication is a tiered mode ladder with hysteresis, switching only at round boundaries, with "both teams vs boss" as the mixed mode.

### Cited Findings
- Count actual active participants periodically and set critical-mass thresholds from that (Choice Chamber). Chat size is not player count. With around 1,000 participants, special bosses or challenges fit — [Game Developer: Twitch Plays Everything](https://www.gamedeveloper.com/design/twitch-plays-everything-designing-for-a-new-frontier)
- Test with both small private groups and large channels, because small groups coordinate and large crowds are noisy — same source
- DRG solo vs 4-player tables show designers tune lower player counts to fewer enemies and less tanky big enemies, not to a different game — [DRG Wiki](https://deeprockgalactic.wiki.gg/wiki/Hazard_Level)
- A DRG mod forces 4-player scaling regardless of player count, which shows some solo players *want* harder-than-default scaling (an opt-in "hard mode" demand signal) — [Nexus Mods DRG mod 21](https://www.nexusmods.com/deeprockgalactic/mods/21)
- Boss-as-event triggered by a big gift (100+ diamonds or a "Universe" gift) is a common TikTok pattern for a PvE spike inside any mode — [tik.tools](https://tik.tools/guides/tiktok-live-game); [ScreenApp TikTok interactive games guide](https://www.screenapp.io/blog/how-to-play-interactive-games-tiktok-live)
- Attackers-vs-shielders around a single boss works as a two-faction PvE/PvP hybrid — [smoo-games itch.io](https://smoo-games.itch.io/tiktok-live-game-boss-fight)

### Inferences (proposed mode ladder)
Let H = distinct humans who commented A/B or liked in the last 60 s, measured at round start.

| H | Mode | Structure |
|---|---|---|
| 0 | Attract / demo | Bot vs bot, "Comment A or B to join!" banner, short loops |
| 1–2 | **Co-op Survival (PvE)** | All humans on one side with 2 wingmen. Waves → boss at about 2:50. Goal: beat boss / survive. Personal best shown. |
| 3–5 | **Boss Race (hybrid)** | Teams A/B both fight the same boss + waves. Score = boss damage + kills. Last hit gets a team bonus. Optional: losing team's dead pilots respawn as boss minions (PvP flavor). |
| 6+ | **Team PvP (current)** | A vs B, kill target max(30, 4×peak). A gift or like-meter boss appears mid-round as a neutral threat both teams can farm. |

- Switch modes **only between rounds**, with hysteresis: go up when H ≥ threshold for 2 consecutive checks, go down when H < threshold − 1. Show "Next round: BOSS RACE — 4 pilots online" for 10 s before the round so viewers understand.
- Inside a round, scale continuously via boss HP (`× (1 + s(n−1))`) and bot count (2–5) rather than switching modes.
- Keep A/B meaningful in co-op: A = "Strike wing" (+fire rate), B = "Heavy wing" (+bullet damage, slower). In PvP the choice becomes the team.
- A large-room fallback when PvP is lopsided: if one team has 2× the other's humans, auto-fill the smaller side with bots tuned up by 1 threat level.

### Gaps
- No sourced threshold data for when audience games switch modes. All thresholds above are proposals to A/B test.
- No source found on TikTok-specific active-participant ratios (e.g., what fraction of viewers comment).

---

## 6. Keeping pace and tension: event frequency, short cycles, escalating stakes, countdowns

### Takeaway
Use Director-style pacing (build → peak → relax) and decaying timers (the Hype Train resets if support stops). End each cycle more intensely than it began. Stream delay sets a floor of about 10–60 s on audience decision windows, so countdowns for audience actions need to be long. Moment-to-moment spectacle can be fast.

### Cited Findings
- Build-up/peak/relax cycling, with relax enforced by halting spawns after a peak — [Giant Bomb: AI Director](https://giantbomb.com/wiki/Concepts/A_I_Director); [GDC2009 L4D deck](https://cdn.fastly.steamstatic.com/apps/valve/2009/GDC2009_ReplayableCooperativeGameDesign_Left4Dead.pdf)
- A Hype Train timer that resets on inactivity, a visible "Hype-o-Meter", and tiered levels — [Streamlabs](https://streamlabs.com/content-hub/post/what-are-twitch-hype-trains)
- Boss fights should end more intense than they start; mid-bosses should be shorter than end bosses; fight length should scale with level length — [Game Developer: shmup boss design](https://gamedeveloper.com/design/video-game-boss-design-for-shmups)
- Poll windows of up to 60 s because of ≥20 s stream delay — [Game Developer: Twitch Plays Everything](https://www.gamedeveloper.com/design/twitch-plays-everything-designing-for-a-new-frontier)
- Bits/gifts that trigger hype moments (weather, explosions) create spikes in streams — [Marbles walkthrough](https://williams-blogger.blogspot.com/2025/05/marbles-on-stream-ultimate-walkthrough.html)

### Inferences (pacing spec)
- **Something notable every 15–20 s:** a wave spawn, elite arrival, streak announcement, or meter milestone (25/50/75%).
- **One "big beat" every 60–90 s:** a mini-boss, shield-break challenge, or "Double XP 20 s".
- **Countdowns:**
  - Boss incoming: 10 s with siren plus music shift.
  - Audience challenges ("300 likes in 15 s to stop the nuke"): ≥10–15 s windows to absorb delay.
  - Round end: last-30 s "SUDDEN DEATH: damage ×1.5" banner for stakes without healing.
- **Escalating stakes in one round:** threat level climbs about 1 step per minute by default. The boss's final third enrages. A 10 s results screen shows MVP + personal best, then the "Next round" mode banner. Keep total round length about 4 min, since short cycles let a late joiner get in within about 4 min.
- **Like-target challenges should be relative**, e.g., 15 s × current like-rate × 1.3, so they are achievable but stretching for 1 viewer and for 500.
- **Audio:** distinct stingers for wave start, boss telegraph, streak, and victory, plus music intensity layers tied to threat level, mirroring Director pacing.

### Gaps
- No empirical data on optimal event frequency for TikTok LIVE retention. The 15–20 s / 60–90 s cadence is a design proposal.
- TikTok LIVE's actual end-to-end latency was not measured in the sources. The 20–60 s delay figure comes from Twitch (2015-era).
