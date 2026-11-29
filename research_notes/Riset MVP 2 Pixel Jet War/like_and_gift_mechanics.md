# Like-Tap Intensity and Gift Power-Up Mechanics for TikTok LIVE Games (Pixel Jet War)

Research date: 2026-11-29. TikTok policy and gift prices change often; dates are noted per source. Many sources are third-party vendor blogs (TikFinity, Livecade, BLIVE) because TikTok's own LIVE Creator Hub pages render without body text to automated fetchers.

## 1. How existing TikTok LIVE games and tools turn likes into effects (thresholds, meters, cooldowns)

### Takeaway
Commercial TikTok LIVE games almost always use likes as a slow, continuous "speed / charge / meter" input, not as a per-tap trigger. The one explicit public threshold found is "every 10 likes = +1 point". Big or instant effects come from gifts or from a shared goal filling up. No vendor publishes cooldowns or per-like tuning tables.

### Cited Findings
- BLIVE GAME "Hit 0 = Stream Ends": "Follow +30, every 10 likes +1". Gifts "add by coin value" — [BLIVE GAME](https://bliveai.com/game)
- BLIVE GAME uses likes as rate or speed multipliers, not as discrete shots. Zombie Defense: "likes speed up firepower". Pet Army Clash: "likes speed up the whole army". Monster Siege: "likes hit the monster directly". Star Core Wars: "comments and likes both charge your faction". Fishing Cup: likes make fish bite faster. Trivia and Beat the Bomb: likes add time to a countdown — [BLIVE GAME](https://bliveai.com/game)
- In BLIVE's Plinko and Lucky Wheel, gifts are the main trigger and "enough likes" can be set to give one free drop or spin. So likes act as a slow free path to the same action gifts buy — [BLIVE GAME](https://bliveai.com/game)
- BLIVE's Chat Royale has "likes restore health". Pixel Jet War has a no-healing rule, so this pattern does not apply — [BLIVE GAME](https://bliveai.com/game)
- Livecade says likes "stack up to power meters, speed things up, or fill a goal", and creators can rebind any trigger — [Livecade TikTok Live games](https://livecade.io/tiktok-live-games/)
- Chattok Gaming Emoji Arena: viewers join a team by commenting, then power up the arena with likes — [Chattok Gaming](https://www.chattokgaming.live/)
- Open-source "Live Tower Battle" maps likes to a power bar and a temporary boost mode. Its admin API has a `powerMode` endpoint that takes a duration in ms (a charge-meter-to-timed-overdrive pattern) — [k0d1r/tiktok-live-interactive-game](https://github.com/k0d1r/tiktok-live-interactive-game)
- TikFinity's native like features are stream-wide: a Like Goal (example target 50,000 likes with a reward action), a Top Liker ranking with medals for the top 3, and a Last Liker overlay. Updated 2026-08-25 — [TikFinity blog](https://blog.tikfinity.com/how-do-you-like-a-live-on-tiktok/)
- A TikTok-to-Minecraft integration counts likes in fixed blocks (for example one trigger per 100 likes) by checking how many full blocks have passed since the last check. Seen in search results; the page later returned 404 — [Tiktok2Mc Like Events](https://technikley.github.io/Tiktok2Mc/en/ch05-07-Like-Events.html)
- T.I.T.S. integration triggers actions from TikTok likes, follows or coins through TikFinity — [T.I.T.S. devlog](https://mundosvt.itch.io/tits-tiktok-trigger-integration/devlog/566575/gui-version-almost-finished)

### Inferences
- The common pattern is like → meter, speed or rate → gift-tier or goal reward. Plain "N likes = one action" thresholds sit at about 10 likes for tiny effects (+1 point) and 100+ likes for meaningful ones.
- Making likes a fire-rate multiplier ("likes speed up firepower") is the closest match to Pixel Jet War, and it rewards tap intensity directly.

### Gaps
- No vendor publishes like thresholds per action, cooldown values, or overdrive durations. Exact tuning has to come from your own playtests.

## 2. How TikTok likes arrive technically (LikeMessage aggregation, rate, reliability)

### Takeaway
TikTok sends likes as aggregated events per user, each with a `count` (likes in this batch) and a running `total`. On big streams like events are not always delivered. TikTok publishes no per-user tap limit. Any design that depends on exact likes per second per user will be noisy and bursty.

### Cited Findings
- TikTok-Live-Connector (Node) `like` event carries `likeCount` (likes in the event) and `totalLikeCount` (stream total). The README warns: "For streams with many viewers, this event is not always triggered by TikTok." The library is a reverse-engineering project, and TikTok can change the Webcast protocol without notice (README v2.4.4) — [TikTok-Live-Connector README](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)
- TikTokLive (Python) `LikeEvent` has `user`, `count` (number of likes) and `total`. Older versions lacked `count`, so check your version — [TikTokLive docs (Mintlify)](https://www.mintlify.com/isaackogan/TikTokLive/core-concepts/events); [TikTokLive docs](https://isaackogan.github.io/TikTokLive)
- The managed tiktok-live-api package describes the like event as a "like batch" with likeCount and totalLikes — [tiktok-live-api PyPI](https://pypi.org/project/tiktok-live-api/1.8.3/)
- TikTok publishes no LIVE like limit ("Not one that TikTok publishes"). On desktop, rapid clicks show a multiplier (for example "x17"). Likes are not paid. Dated 2026-08-25 — [TikFinity blog](https://blog.tikfinity.com/how-do-you-like-a-live-on-tiktok/)
- Third-party claims of limits (for example "200 hearts per minute") are unsourced and contradict each other. TikTok's help center only says liking videos too quickly can trigger an alert and a 24-hour wait — [TikTok discover page](https://www.tiktok.com/discover/whats-the-max-like-limit-on-tiktok-live); [TikFinity blog](https://blog.tikfinity.com/how-do-you-like-a-live-on-tiktok/)
- Livecade: authenticity flags are tied to "inflated likes, comments or follows" (a risk of auto-clickers) — [Livecade fix restrictions](https://livecade.io/docs/fix-live-restrictions/)
- Gift streaks: for `giftType` 1, events repeat with a rising `repeatCount`, and a final event comes with `repeatEnd: true`. Even a single send produces two events. Process the gift only on `repeatEnd`, or credit the difference in counts, to avoid double counting — [TikTok-Live-Connector README](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)

### Inferences
- Your measured data (count 12 to 14 per event, about 2 to 3 likes/s) implies TikTok flushes one viewer's likes about every 4.5 to 6 s (13 ÷ 2.5 ≈ 5.2 s). This is an inference from your data only; no source documents the flush interval.
- Consequence 1: the game never sees taps in real time. It sees about one packet of about 13 likes every about 5 s. Any rule of "one action per like event" ignores intensity, which is your current bug.
- Consequence 2: rewards should be computed from `count`, or from the change in each user's `total`, and then spread smoothly over the next about 5 s (a "drain" buffer). Firing all at once on packet arrival would look bursty.
- Consequence 3: a faster tapper likely sends a larger `count` per packet, not more packets. Intensity therefore equals `count ÷ seconds since that user's last packet`, which needs per-user timestamps.
- Consequence 4: on busy lives events may drop. Design so that a missed packet only costs a little (meters with decay) rather than breaking state.

### Gaps
- No public documentation exists of TikTok's like-aggregation interval, the maximum `count` per event, or a per-user cap. Log your own data across several lives with more viewers to verify.

## 3. Anti-domination patterns (diminishing returns, per-user caps, shared meters, catch-up)

### Takeaway
The safe pattern is a per-jet charge meter. Each user's contribution passes through diminishing returns and a per-window cap, so many moderate tappers beat one frantic tapper. With no healing allowed, any catch-up help must be offensive or defensive-but-not-healing.

### Cited Findings
- Commercial games tie likes to team or faction charge ("charge your faction", "score for your team") rather than to individual power — [BLIVE GAME](https://bliveai.com/game)
- TikFinity ranks the top likers publicly (social reward without gameplay power) — [TikFinity blog](https://blog.tikfinity.com/how-do-you-like-a-live-on-tiktok/)
- Livecade warns that "One gift wins the round" is the most pay-to-win option a game can show and suggests leaving instant wins unbound — [Livecade](https://livecade.io/docs/fix-live-restrictions/)

### Inferences (design guidance; no source gives numeric tuning)
- Per-user diminishing returns: effective_likes = cap × (1 − e^(−raw/k)), or sqrt(raw), measured over a rolling 5 to 10 s window. Example: count up to 10 likes per 5 s at full value, likes 11 to 20 at 50%, and ignore anything above 20.
- Per-user hard cap: about 4 to 5 effective likes/s maximum. A normal human sustains about 3 to 6 taps/s, so this cap mainly blunts auto-clickers.
- Shared meter per jet or team: everyone tapping for the same jet fills one meter, so it rewards crowd size.
- Meter decay: about 5 to 10% per second when nobody is tapping. This turns intensity into "keep it up", and a dropped packet only costs a little.
- Catch-up without healing: a "rage" bonus to fire rate or laser charge when a jet is below 30% HP, or a bounty bonus for hitting the leading jet. Note that a shield (absorbing damage) is not literally healing, but check it against your rule's intent.
- Show recognition through visuals (name tag on the laser, top-liker medal) instead of more power.

### Gaps
- No published free-to-play fairness studies were found that are specific to TikTok LIVE. These patterns are standard game design, not cited evidence.

## 4. TikTok gift catalog, coin values, Indonesia pricing and creator revenue

### Takeaway
The cheap gifts that games commonly map are Rose (1 coin), Finger Heart (5), Perfume (20), Doughnut (30) and Hand Heart(s) (100), with Corgi (299) and Galaxy (1,000) as high tiers. In Indonesia a coin costs about Rp170 to Rp243 depending on the channel. Creators reportedly get about 50% of coin value (unofficial).

### Cited Findings
- Rose 1, TikTok 1, Finger Heart 5, Ice Cream 5 (other lists say 1), Hand Heart 100, Corgi 299, Galaxy 1,000 coins. About 2 coins = 1 diamond, creator about 50% (the article says this is widely reported, not confirmed by TikTok). Web price about $0.89 per 70 coins. Dated 2026-07-25 — [GrowthScribe](https://growthscribe.com/tiktok-live-gifts/)
- Perfume 20, "I Love You" 49, Confetti 100, Lion 29,999, TikTok Universe 44,999 coins. Diamond ≈ $0.005. Dated 2024-06-25 — [Fourthwall](https://fourthwall.com/blog/a-guide-to-tiktok-gift-values-how-much-are-they-worth)
- Doughnut is consistently listed at 30 coins. Hand Hearts at 100 in one list and 10 in another, a conflict. Heart at 5 or 10, also a conflict — [CoinGate](https://coingate.com/en/gift-cards/articles/article/tiktok-gift-prices); [Legit.ng](https://www.legit.ng/ask-legit/guides/1637520-how-a-rose-tiktok-tiktok-gifts-price-list-revealed/); [Eklipse](https://blog.eklipse.gg/streaming-tips/how-much-is-a-rose-on-tiktok.html)
- The gift catalog varies by region and changes without notice — [GrowthScribe](https://growthscribe.com/tiktok-live-gifts/)
- Indonesia: 70 coins = Rp11,900 ([IDN Times](https://www.idntimes.com/tech/trend/cara-beli-koin-tiktok-00-v8jyb-bx26lc)), Rp12,000 ([Lapakgaming](https://www.lapakgaming.com/blog/id-id/others-nilai-tukar-koin-tiktok/)), or Rp17,000 in-app (Medcom, Sept 2025: [Medcom](https://www.medcom.id/teknologi/news-teknologi/VNnwEmjb-1-koin-tiktok-berapa-rupiah-ini-rinciannya); [Telkomsel](https://www.telkomsel.com/jelajah/jelajah-lifestyle/daftar-harga-gift-tiktok-ada-yang-sampai-rp-10-juta)). 30 coins = Rp5,700 (detikINET, 2025-06-21: [detikINET](https://inet.detik.com/tips-dan-trik/d-7978024/cara-beli-koin-tiktok-dan-harganya-2025-bisa-kirim-gift-ke-pengguna))
- Gifts BLIVE maps to game actions: Rose = normal spin or remove a wrong option or add time; Doughnut = queue-jump or double score; Hand Heart = deluxe wheel or freeze countdown; Corgi = swap question or lock keyboard; Galaxy = guaranteed big challenge or double everyone's score. Unbound gifts "fall into tiers automatically by diamond value" — [BLIVE GAME](https://bliveai.com/game)
- TikTok-Live-Connector `fetchAvailableGifts()` returns `diamond_count` per gift, and `enableExtendedGiftInfo` adds cost data, so the catalog can be read live instead of hard-coded — [TikTok-Live-Connector README](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)

### Inferences
- Approximate prices in Indonesia at Rp170 to Rp243 per coin: Rose ≈ Rp170 to Rp240; Finger Heart ≈ Rp850 to Rp1,200; Perfume ≈ Rp3,400 to Rp4,900; Doughnut ≈ Rp5,100 to Rp7,300; Hand Heart(s) ≈ Rp17,000 to Rp24,000; Corgi ≈ Rp51,000 to Rp73,000; Galaxy ≈ Rp170,000 to Rp243,000.
- The creator receives roughly half of those amounts (unofficial figure).
- Read gift IDs and diamond_count at startup from `fetchAvailableGifts` rather than hard-coding them, because the Indonesian catalog may differ.

### Gaps
- No official TikTok source for the coin-to-diamond ratio or the creator share. Heart Me and GG values were not found in fetched sources; they are commonly cited as 1 coin, but this is unverified here. Indonesia-specific gift availability is not confirmed.

## 5. Gift-triggered power-ups: TikTok policy, pay-to-win and gambling risk

### Takeaway
TikTok does not ban showing gift-to-action mappings. A Creator Hub example shown on screen is "Rose = Pick my next character". It does demonetize "gift baiting": mechanically and repeatedly soliciting gifts, two-sided "pick a side with gifts, likes or comments" battles that the creator does not host, and unattended or automated streams. Gambling promotion is prohibited, so avoid random gift outcomes. Gifting requires age 18+.

### Cited Findings
- Official LIVE Monetization Guidelines name "fake engagement and gift baiting": content that "tricks, manipulates, or mechanically and repeatedly solicits viewers to increase Gifts or engagement metrics through deceptive, inauthentic, baiting, or non-interactive behaviors". Content that "exploits platform mechanisms for unfair gain" is also ineligible. Text via search summary; the page body did not render to the fetcher — [TikTok LIVE Creator Hub – LIVE Monetization Guidelines](https://www.tiktok.com/live/creators/en-US/rules_and_guidance/live_monetization_guidelines)
- The guidelines were announced in May 2024; violators are notified and may have LIVE monetization restricted — [TikTok Newsroom, 2024-05-24](https://newsroom.tiktok.com/en-africa/tiktoklive)
- You must be 18+ to go LIVE, to send gifts and to use monetization. LIVE creators are "responsible for anything that happens during their sessions". Repeated violations can lead to permanent loss of monetization. Further detail is in the Virtual Items Policy and Rewards Policy — [TikTok Community Guidelines – Accounts & Features](https://www.tiktok.com/community-guidelines/en/accounts-features)
- Team battles are flagged when creators "solely present two or more opposing viewpoints and ask viewers to send Gifts, comments, likes, or shares". Content "without meaningful creator presence, interaction, or facilitation" or "largely passive or unattended" may be demonetized. On-screen gift info is allowed (example "Rose 🌹 = Pick my next character"). Recommendations: shrink the trigger panel, bind fewer gifts, keep gift instructions out of the title and description, show your face, read comments, and pause rather than leave a game unattended — [Livecade docs](https://livecade.io/docs/fix-live-restrictions/)
- Gambling: "Don't promote it." Other forbidden patterns: "pitting two opposing sides against each other and asking viewers to pick one with gifts, likes or comments", emotional pressure, like-for-like promises and "programmed loops". "A stream run mainly by automation or AI, without you actually taking part, isn't eligible for monetization." The current Community Guidelines took effect 2026-09-24 (article updated 2026-10-16) — [TikFinity blog – TikTok LIVE Rules](https://blog.tikfinity.com/tiktok-live-rules/)
- Restriction comes from automated moderation, false positives happen, and no fix is guaranteed — [Livecade docs](https://livecade.io/docs/fix-live-restrictions/)

### Inferences
- **Deterministic gift effects.** Every gift gives a known, fixed effect (no random rolls, no "chance of a mega laser"). This avoids loot-box or gambling optics. A Plinko- or wheel-style random gift reward is the highest-risk pattern here.
- **Pixel Jet War's A/B two-team format matches the flagged "two opposing sides" pattern.** Mitigate this by having the creator actively host and commentate, and by making comments and likes, not gifts, the core path to playing.
- **Gift power is temporary and bounded.** Cap it by duration, stack limits, and a per-jet cap on concurrent gift effects. No instant kills; for example a gift's damage should be at most about 30 to 40% of plane HP.
- **Give likes a parallel free path.** For example the like meter grants the same laser that a Rose grants instantly. Gifts then buy time and convenience, not exclusive power.
- **Keep the on-screen gift legend small and static.** Never verbally loop "send Rose to win".

### Gaps
- The full text of the Virtual Items Policy and Rewards Policy could not be fetched. No Indonesia-specific LIVE gifting or gaming rule was found.

## 6. Evaluation of the proposal: 10 likes → 1 s laser, +0.4 damage

### Takeaway
At 2 to 3 likes/s per tapper, 10 likes produces about one laser per TikTok like packet. That gives a single tapper about 20 to 30% laser uptime, adding only about +8 to 12% damage if "+0.4" means bullet damage 1.0 → 1.4. The effect is frequent but too weak to feel, and it still does not separate fast from slow tappers. The fix is a larger threshold, a stronger effect, and an intensity-based fire rate.

### Cited Findings
- The only comparable public threshold is "every 10 likes +1" point, a tiny incremental effect, not a timed super-weapon — [BLIVE GAME](https://bliveai.com/game)
- Comparable games use likes to "speed up firepower", which is a continuous rate mapping — [BLIVE GAME](https://bliveai.com/game)
- Timed power mode with a duration parameter (the open-source pattern) — [k0d1r repo](https://github.com/k0d1r/tiktok-live-interactive-game)

### Inferences (calculations from your measured data)

**Current baseline**
- Fire rate is 2.5 bullets/s × 1 damage × about 0.7 hit rate = about 1.75 DPS. A 15 HP plane dies in about 8.6 s of continuous fire.
- Ammo cap 10 at 2.5 shots/s lasts 4 s, while packets arrive about every 5 s. So any active tapper keeps near-continuous fire, and intensity is invisible.

**The proposal: 10 likes → 1 s laser, +0.4 damage**
- At 2.5 likes/s, one laser every 4 s, so about 25% uptime.
- If the laser simply raises damage to 1.4 for 1 s, extra damage per laser = 2.5 × 0.4 × 0.7 ≈ 0.7 HP, about 4.7% of plane HP. That is too small to notice.
- Because packets carry 12 to 14 likes, each packet triggers exactly 1 laser with a remainder of 2 to 4. A viewer tapping 4 likes/s (count about 20) gets 2 lasers per packet, so stacking is needed for intensity to show at all.

**Recommendation A: make fire rate scale with intensity**
- Per-jet charge is fed by diminishing-returns likes.
- Fire interval runs from 400 ms (idle or slow) down to about 200 ms at full charge (2.5 → 5 shots/s).
- Use per-user caps so one person reaches at most about 60 to 70% of max charge, and full charge needs 2 or more tappers.

**Recommendation B: laser as a charge-meter "overdrive"**
- Threshold about 25 to 40 effective likes, about 10 to 15 s for one fast tapper and faster as a group.
- Duration 1.5 to 2 s as a beam that always hits (no 65 to 77% miss roll).
- Deal about 3 to 4 HP per activation (20 to 27% of 15 HP), for example 2 damage/s ticks.
- Add a short cooldown (about 3 to 5 s) after firing.
- Overflow likes extend duration, up to a max of 3 s, rather than stacking damage.
- Result: about one visible laser every 10 to 15 s per active jet.

**Integer bookkeeping and display**
- Credit `count` into the meter, and drain or animate over about 5 s so the meter rises smoothly between packets.
- Express damage in integer HP (for example HP 150, bullet 10, laser tick 4) to avoid 0.4 float drift and to make UI numbers readable.

**Gift tier proposal (deterministic, capped, no healing)**
- Rose (1 coin): instant laser, the same laser the like meter grants.
- Finger Heart (5): 3 s double-fire.
- Perfume or Doughnut (20–30): homing missile salvo of about 4 HP.
- Hand Heart(s) (100): 5 s overdrive, about 6 HP max.
- Per-jet cap: one major gift effect at a time; others queue.
- Galaxy (1,000) and above: cosmetic or spectacle only (skin, screen effect), or a capped damage boost. Never an instant kill.

### Gaps
- No public source gives laser or overdrive durations or damage ratios for comparable TikTok games. The numbers above are calculations and recommendations to verify by playtest. Also check whether like packets from 3+ simultaneous tappers keep arriving reliably on larger lives.
