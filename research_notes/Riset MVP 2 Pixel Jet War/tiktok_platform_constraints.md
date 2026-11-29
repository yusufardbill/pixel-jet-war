# TikTok LIVE Platform Rules, Programs, and Technical Limits for a Third-Party Interactive Game (Pixel Jet War)

Research date: 2026-11-29. Policies change often; dates are noted where the source gives them. Many "rules" pages found are third-party vendor paraphrases (marked as such). Official TikTok pages are preferred where they could be fetched.

## Q1. Official TikTok programs/APIs for interactive LIVE games, and whether third-party game overlays are allowed

### Takeaway
TikTok has an official "Interactive Games" feature inside LIVE Studio (gifts trigger in-game effects through a "Viewer Wishes" template), but the help page lists only TikTok-curated games and mentions no third-party developer program or public API. No official LIVE comment/like/gift event API for third parties was found. Third-party browser games captured in LIVE Studio are a widespread practice, but TikTok does not explicitly sanction them. Read the "do not show information from a third-party platform" rule as a constraint on what the overlay may display.

### Cited Findings
- Official LIVE Studio help: "Interactive Games lets viewers influence the game you are playing by sending Gifts that trigger in-game effects" while the creator "remains in control". Games are found under Tools > Engage > Interactive Games. The flow is Download game > Start gameplay > add a layout or game-capture source > Go LIVE. LIVE Studio then enables a matching "Viewer Wishes" template so gifts trigger linked effects, and an "In-game effects" tab maps each gift to its effect. When the game ends, the template is disabled. The only example game named is "Metro Rush" (effects: Random Ally, Random Kaiju, Random Mech). The page gives no eligibility (region/age/followers) and says nothing about third-party developer integration or APIs. — [TikTok LIVE Studio Help: Bring Gifts into your gameplay](https://www.tiktok.com/live/studio/help/article/Boost-viewer-engagement/Bring-Gifts-into-your-gameplay)
- The closest developer-facing official program found is the "Mini Game Gaming Incentive Program", a matchmaking platform that connects mini-game developers with creators for promotional videos. It is not a LIVE event or integration API. — [TikTok for Developers: Game incentive creator videos](https://developers.tiktok.com/doc/game-incentive-creator-videos); TikTok Mini Games publication docs: [developers.tiktok.com/doc/mini-games-publication-stage](https://developers.tiktok.com/doc/mini-games-publication-stage)
- A third-party guide (2025/2026) says complex interactive games are typically streamed from PC through LIVE Studio, with the game added as a browser source/overlay. — [ScreenApp guide (third party)](https://www.screenapp.io/blog/how-to-play-interactive-games-tiktok-live)
- A large third-party ecosystem exists of viewer-controlled TikTok LIVE games driven by chat, gifts, and likes (itch.io stores, launchers, Steam apps, hosted vendors such as Livecade, TikLiveGames, TikPlay). — [itch.io tiktok-interactive-games](https://tiktok-interactive-games.itch.io), [RD Launcher](https://rockduckdev.itch.io/rdlauncher), [Livecade](https://livecade.io/), [tik.tools game dev guide](https://tik.tools/guides/tiktok-live-game)
- Official LIVE Studio Community Guidelines page: "Do not show information from a third-party platform"; avoid text sources with third-party information or links; "Do not display QR codes." — [TikTok LIVE Studio Help: Community Guidelines](https://www.tiktok.com/live/studio/help/article/Before-you-go-LIVE/Community-Guidelines)
- 2022 history: TechCrunch reported TikTok preparing interactive mini-games for LIVE. — [TechCrunch 2022-05-19](https://techcrunch.com/2022/05/19/tiktok-is-gearing-up-for-games-including-interactive-minigames-for-tiktok-live/amp)
- The LIVE Studio download/eligibility thresholds conflict across secondary sources: 1,000 followers (ScreenApp) vs 2,000 followers plus a 30-day-old account (CapCut page). — [CapCut LIVE Studio page](https://www.capcut.com/resource/tiktok-live-studio-download), [ScreenApp](https://www.screenapp.io/blog/how-to-play-interactive-games-tiktok-live)

### Inferences
- Pixel Jet War cannot plug into the official Interactive Games / Viewer Wishes pipeline. That catalogue appears curated by TikTok, and no onboarding path for outside developers was found. Gift-triggered power-ups in MVP 2 would therefore rely on the unofficial connector, not an official hook.
- Show only in-game, TikTok-native information in the overlay: usernames, avatars, gift icons. Do not show external URLs, Discord/website links, QR codes, or branding of other platforms (for example "powered by X.com").
- The lack of an official event API means every gift-driven mechanic depends on reverse-engineered access (see Q3).

### Gaps
- No official TikTok for Developers API for LIVE comments/likes/gifts was found. The developer portal's documented products (Login Kit, Display, Content Posting, Research API, Mini Games) were not exhaustively checked in this session, and the Research API's LIVE coverage was not verified.
- LIVE Effects (Effect House interactive effects) was not researched in depth. It is unclear whether Effect House LIVE effects can react to gifts in a way that could replace part of the game.
- Indonesia availability of the Interactive Games tab was not found.

## Q2. LIVE eligibility and content rules (age, followers, presence, static/looped content, gift solicitation, gambling, violence), including Indonesia

### Takeaway
The working baseline is 18+ to go LIVE (per TikTok Newsroom) with about 1,000 followers. Gifts can only be sent or received by people aged 18+. TikTok's LIVE guidance strongly prefers the creator's face on camera and present throughout. Game-only or looped streams risk being treated as "recorded/low-interaction" content and getting restricted. Asking for small gifts in exchange for in-game fun is officially encouraged. Donation/fundraising framing, chance-based rewards, and gambling-like mechanics are prohibited. Graphic violence is prohibited, so cartoon pixel-jet combat should stay non-graphic.

### Cited Findings
**Eligibility**
- TikTok Newsroom (May 2024): creators must be at least 18 to go LIVE. Viewers must be 18+ to buy coins or use LIVE Gifting. — [TikTok Newsroom: TikTok LIVE (2024-05-24)](https://newsroom.tiktok.com/en-africa/tiktoklive)
- Conflict: several third-party guides (for example Buffer, Nov 2025) say 16+ to go LIVE and 18+ to monetize. — [Buffer](https://buffer.com/library/tiktok-live/); TikTok Newsroom says 18 ([link](https://newsroom.tiktok.com/en-africa/tiktoklive))
- The standard follower threshold is cited as 1,000, with rare exceptions that can't be triggered on purpose. — [Restream](https://restream.io/learn/platforms/how-many-followers-do-you-need-to-go-live-on-tiktok/), [Uppbeat](https://uppbeat.io/blog/tiktok/go-live-on-tiktok)
- Indonesia (Apr 2025, local media): to cash out gift earnings you must be 18+ with 1,000+ followers, and Business accounts do not qualify. — [Akurat](https://www.akurat.co/infotech/1305899082/begini-cara-cairkan-pendapatan-gift-dari-live-tiktok-cek-syaratnya-di-sini); official ID support hub: [support.tiktok.com/id/live-gifts-wallet](https://support.tiktok.com/id/live-gifts-wallet)
- Indonesia platform risk: TikTok voluntarily suspended LIVE nationwide from the evening of 2025-08-30 for "a few days" amid violent protests. Sellers and creators reported revenue losses. — [The Jakarta Post 2025-08-31](https://www.thejakartapost.com/indonesia/2025/08/31/tiktok-says-live-feature-temporarily-suspended-in-indonesia-over-protests.html), [Metro TV News](https://www.metrotvnews.com/read/NrWCoDqP-menkomdigi-tiktok-nonaktifkan-fitur-live-secara-sukarela), [Tirto](https://tirto.id/rugi-pedagang-usai-fitur-live-tiktok-ditangguhkan-hhe6)
- Indonesian coverage lists hate speech, incitement to violence, pornography, and disinformation as causes of LIVE restriction, termination, or permanent bans. — [IDN Times](https://www.idntimes.com/tech/trend/apakah-tiktok-matikan-live-di-indonesia-sesuai-pedoman-c1c2-01-w8826-4g6rss/amp)

**Presence / static / looped / NPC-style**
- Official LIVE Studio guidelines: "Make sure your face is visible on camera". Creators are recommended to be present and on screen for the whole LIVE, and to pause the LIVE if they must step away. "Streaming previously recorded content in TikTok LIVE is not recommended". Long stretches of still images or little interaction may be perceived as recorded content. — [LIVE Studio Help: Community Guidelines](https://www.tiktok.com/live/studio/help/article/Before-you-go-LIVE/Community-Guidelines)
- Third-party vendor: a stream that shows only a game with no host "looks empty to TikTok and is more likely to get restricted". — [TikLiveGames: restriction-safe games](https://tiklivegames.io/articles/tiktok-live-restriction-safe-games), [TikLiveGames: LIVE restricted](https://tiklivegames.io/articles/tiktok-live-restricted-what-to-do)
- TikTok Shop LIVE quality rules (2025) ban non-real-time verbal interaction (AI voices, recordings, radio) and restrict static imagery and looping footage. Still content may not cover more than 50% of the screen. Scope is TikTok Shop LIVE, and secondary sources disagree on how far it applies. — [PPC Land](https://ppc.land/tiktok-shops-quality-rules-ban-ai-voices-and-still-images-from-lives/), [Social Media Today](https://www.socialmediatoday.com/news/tiktok-bans-ai-generated-voices-in-shopping-livestreams/822977/)
- The NPC-streaming trend (2023) is gift-driven, looped performances by live humans. — [NBC News](https://www.nbcnews.com/pop-culture/viral/pinkydoll-ice-cream-so-good-npc-streaming-tiktok-rcna95188)

**Gift / like solicitation**
- Community Guidelines (Integrity & Authenticity): "Content that tries to manipulate people into giving gifts or inflating likes or follows isn't eligible for the FYF". "We strictly prohibit automation tools, scripts, or other tricks designed to bypass our systems"; "we'll remove fake likes, followers, or other inflated signals". — [TikTok Community Guidelines: Integrity & Authenticity](https://www.tiktok.com/community-guidelines/en/integrity-authenticity)
- The official LIVE Studio "Small Gift Guidance" encourages low-cost gift prompts such as "Drop a Rose and I'll give you a quick shoutout" (as quoted by a third-party article). — [LIVE Studio Help: Small Gift Guidance](https://www.tiktok.com/live/studio/help/article/Monetize-your-creativity/Small-Gift-Guidance-How-to-Encourage-Low-Cost-Gifts-in-Your-LIVE) via [TikLiveGames gift rules (2026-11-03)](https://tiklivegames.io/articles/tiktok-live-gift-game-rules)
- The EEA Rewards Policy counts "encouraging gifting through the representation of fundraising campaigns and/or donations without TikTok's consent" as a breach. Enforcement includes reward deductions or suspension from rewards programs. — [TikTok Rewards Policy (EEA)](https://www.tiktok.com/legal/rewards-policy-eea?lang=en)
- Vendor reports: repetitive begging and large donation overlays trigger automatic restrictions. Conditioning content on gifts "in ways that look like a transaction" is risky. — [TikLiveGames](https://tiklivegames.io/articles/tiktok-live-gift-game-rules), [Ravengames guide](https://ravengames.vercel.app/diretrizes-tiktok-jogos-interativos-regras-en.html), [TikPlay](https://tikplay.games/en/guide/tips-tiktok-live-restrictions)

**Gambling / violence**
- Official: "Do not promote gambling." "Do not show graphic or violent behavior." — [LIVE Studio Help: Community Guidelines](https://www.tiktok.com/live/studio/help/article/Before-you-go-LIVE/Community-Guidelines)
- Vendor interpretation: avoid raffles, lotteries, spin-the-wheel, and random draws where a gift buys a chance at money or money-like prizes. — [TikLiveGames](https://tiklivegames.io/articles/tiktok-live-gift-game-rules), [streamer.guide](https://streamer.guide/guides/tiktok-live-rules)

**Enforcement**
- Restrictions are automated on TikTok's side. Third-party tools can't lift them, and appeals go through Account Status in the app. Possible actions: ending the LIVE, reduced reach, LIVE feature or gift restrictions, and longer or permanent restrictions after repeated violations. — [TikLiveGames](https://tiklivegames.io/articles/tiktok-live-restricted-what-to-do), [Livecade: fix restrictions](https://livecade.io/docs/fix-live-restrictions/)

### Inferences
- MVP 2 design implications:
  - Keep a facecam and active host commentary in the portrait layout, for example a small camera window. A pure "game runs itself" NPC-style stream is the highest restriction risk.
  - Make gift power-ups deterministic, for example "Rose = shield for 10 s". Avoid random loot boxes or "gift for a chance to win" mechanics, and give no real-world or money-like prizes.
  - Avoid donation or fundraising framing and big "goal" bars that read as donation overlays. Prefer diegetic in-game effects.
- Likes-as-input is fine. Showing the game's TikTok-sourced counters is fine. Do not use scripts or bots to generate likes or comments on your own room, since that falls under the "automation tools" prohibition.
- Pixel shooter combat is very likely acceptable if non-graphic (no blood or gore).
- Indonesia has shown it can lose LIVE entirely for days due to political events, so the business should not depend on 100% LIVE uptime.

### Gaps
- No official TikTok page giving 2025–2026 LIVE age/follower thresholds specifically for Indonesia was retrieved. support.tiktok.com pages returned empty on fetch.
- The exact LIVE "low-quality" or "unoriginal LIVE" enforcement criteria for non-Shop gaming LIVEs are not published in a fetchable official page. The evidence is the LIVE Studio guidance plus vendor reports.
- No Indonesia-specific creator reports (Reddit or Indonesian forums) of bans for interactive-game LIVEs were found in this session.

## Q3. Unofficial connector risks (ToS, Euler Stream signing, breakage, like/gift aggregation, field-name mismatch)

### Takeaway
Using tiktok-live-connector conflicts with TikTok's ToS clauses on automated scripts and reverse engineering. In practice the main risks are operational: dependence on the Euler Stream signing service (rate limits, plan gating, outages, 404/429 errors seen in 2026) and protocol changes. Like events are aggregated: TikTok batches up to about 15 likes per event, and like events are not always emitted in busy rooms. Gift streaks need `giftType === 1` / `repeatEnd` handling. The observed raw field names (`content`, `user.id`, `user.displayId`, `user.avatarThumb.urlList`, `count`) match TikTok's underlying protobuf naming, not the library's documented typed shape. No GitHub issue documenting this exact mismatch was found.

### Cited Findings
**ToS**
- TikTok Terms of Service (last updated 2025-12-01), §5, prohibit users to "use automated scripts to collect information from or otherwise interact with the Services"; "reverse engineer, disassemble, decompile or create any derivative works of the Services"; and "bypass any measures we may use to prevent or restrict access to the Services". — [TikTok Terms of Service (ROW)](https://www.tiktok.com/legal/page/row/terms-of-service/en)
- The library describes itself as "Unofficial, Unaffiliated with ByteDance Ltd", "not a production-ready API. It is a reverse engineering project", and says "TikTok can change the Webcast protocol without notice". The license is a modified AGPL. — [tiktok-live-connector 2.4.4 README](https://unpkg.com/tiktok-live-connector@2.4.4/README.md), [GitHub repo](https://github.com/zerodytrash/TikTok-Live-Connector)

**Signing / Euler Stream**
- WebSocket URLs are signed by the Euler Stream sign server (`@eulerstream/euler-api-sdk`). Without a key you use "free community rate limits", and "an API key raises those limits". `signApiKey` maps to `SignConfig.apiKey` and must be set before the first connection, because SignConfig is cached. Limits can be queried via `connection.apiClient.webcast.getRateLimits()`. The README says to wait before reconnecting "to avoid being rate-limited". — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md), [GitHub repo](https://github.com/zerodytrash/TikTok-Live-Connector)
- Euler tiers (from Euler's SDK README, not verified against the live pricing page): Community is free, with 2,500 requests/day, 25 cloud WebSockets, and 5 LIVE alerts. Business is $50/month with 10,000 requests/day. Enterprise is custom. A competitor says Euler's terms let plan limits change without notice. — [eulerstream/euler-api-sdk](https://github.com/eulerstream/euler-api-sdk); competitor claims: [tik.tools vs Euler](https://tik.tools/compare/eulerstream) (biased)
- The anonymous free tier is described as per-IP, with a few connections per minute plus hourly and daily caps (third-party doc). — [Social Stream Ninja: TikTok signing](https://socialstream.ninja/docs/tiktok-signing.html)
- Breakage examples:
  - Issue #324 (opened 2026-06-09, still open): "SignatureError: Failed to sign request ... status code 404". Commenters saw 429s. The maintainer (Isaac, 2026-06-14) said a free key "should make this go away". Another user hit "This endpoint requires a Business plan" when connecting to multiple streams (2026-07-01). — [Issue #324](https://github.com/zerodytrash/TikTok-Live-Connector/issues/324)
  - Issue #330 (2026-09-10): HTTP 429 from Euler surfaced as a TypeError in 2.4.3/2.4.4. Fixed by PR #331 in v2.5.0, released 2026-09-16, which preserves `retry-after` and `x-ratelimit-reset` on `SignatureRateLimitError`. — [Issue #330](https://github.com/zerodytrash/TikTok-Live-Connector/issues/330), [PR #331](https://github.com/zerodytrash/TikTok-Live-Connector/pull/331), [v2.5.0 release](https://github.com/zerodytrash/TikTok-Live-Connector/releases/tag/v2.5.0)
  - v2.5.0 also changed connection auth behaviour: anonymous connections no longer send session cookies over the WebSocket, and `useMobile` now requires `authenticateWs`. — [v2.5.0 release](https://github.com/zerodytrash/TikTok-Live-Connector/releases/tag/v2.5.0)
  - Older 429 and limiter issues date back to 2023–2024. — [#97](https://github.com/zerodytrash/TikTok-Live-Connector/issues/97), [#176](https://github.com/zerodytrash/TikTok-Live-Connector/issues/176)
  - Historically, TikTok-side changes made all versions before v1.1.7 non-functional. — [socket.dev package overview](https://socket.dev/npm/package/tiktok-live-connector/overview/1.1.7)
- Release cadence: v1.2.2 (2024-12-13), v1.2.3 (2025-01-28), v2.3.0-beta1 (2026-05-01), v2.5.0 (2026-09-16). — [GitHub releases API](https://github.com/zerodytrash/TikTok-Live-Connector/releases)
- A competing signing service, tik.tools, offers a drop-in sign provider (vendor marketing, unverified). — [tik.tools migration guide](https://tik.tools/guides/migrate-from-euler-stream)

**Like/gift aggregation**
- README 2.4.4, like event: fields are `likeCount`, `totalLikeCount`, and `user.uniqueId`/`nickname`. Warning: "For streams with many viewers, this event is not always triggered by TikTok." — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)
- Issue #76 (2022): "TikTok sends maximum 15 likes to the pool". The suggested fix is to accumulate per user over a time window, because TikTok gives no streak start/end markers for likes. — [Issue #76](https://github.com/zerodytrash/TikTok-Live-Connector/issues/76); see also [Issue #7](https://github.com/zerodytrash/TikTok-Live-Connector/issues/7)
- Gift streaks: for `giftType === 1` gifts, repeated events arrive with increasing `repeatCount`, then a final one with `repeatEnd`. The recommended pattern is `if (giftType === 1 && !data.repeatEnd) { /* streak in progress, don't count yet */ }`. `enableExtendedGiftInfo: true` adds name, cost (diamonds), and image. — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)

**Field-name mismatch**
- The documented chat event is `WebcastChatMessage` with text in `data.comment` and author in `data.user?.uniqueId` / `data.user?.nickname`. `content` appears in the docs only on caption and room messages. Docs examples are inconsistent: the Getting Started example prints `uniqueId` in a `userId` slot. `profilePicture` is not documented. — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md), [GitHub repo](https://github.com/zerodytrash/TikTok-Live-Connector)
- A GitHub issue search for "displayId" in the repo returned no results (as of 2026-11-29). — [GitHub issues search](https://github.com/zerodytrash/TikTok-Live-Connector/issues?q=displayId)

### Inferences
- The observed fields (`content`, `user.id`, `user.displayId`, `user.avatarThumb.urlList`, `count`) look like TikTok's raw Webcast protobuf names. `displayId` is the @handle, equivalent to uniqueId. `count` on the like message corresponds to likeCount. Likely causes:
  - (a) the decoded proto schema shipped in the installed 2.x build differs from the README/type definitions;
  - (b) the app is reading `DECODED_DATA` / raw payloads;
  - (c) TikTok or Euler's schema changed.

  Treat this as not documented upstream. Mitigation: write a normalization adapter that accepts both shapes, for example `text = d.comment ?? d.content`, `handle = d.user?.uniqueId ?? d.user?.displayId`, `uid = d.user?.userId ?? d.user?.id`, `avatar = d.user?.profilePicture?.url?.[0] ?? d.user?.avatarThumb?.urlList?.[0]`, `likes = d.likeCount ?? d.count`. Pin the exact library version and add a contract test against recorded payloads.
- Recommended mitigations:
  - Get a free Euler API key at minimum, and consider a paid tier if running multiple rooms.
  - Upgrade to ≥2.5.0 so 429s are typed with `retryAfter`.
  - Use exponential backoff on reconnect and honour `retry-after`.
  - Treat likes as approximate: aggregate per user over 1–3 s windows and don't make like counts gameplay-critical.
  - Count gifts only on `repeatEnd` for streakable gifts, but show visual feedback during the streak.
  - Add a degraded "offline/demo" mode so the stream survives a connector outage.
  - Keep the game logic decoupled from the event source so a different provider (tik.tools, a hosted WebSocket) can be swapped in.
- ToS exposure: the risk mostly falls on whoever runs the automated client. Connecting anonymously as a viewer to your own room is lower-visibility than authenticated or message-sending use. Account-level enforcement specifically for read-only connector use was not documented in any source found. Do not use authenticated sessions or `sendMessage` from the creator's main account.

### Gaps
- No public, authoritative Euler rate-limit numbers for anonymous (keyless) use were found, only qualitative descriptions.
- No source documents TikTok banning or restricting a creator account specifically for using read-only connectors.
- The exact v2 type definitions (proto field names in the shipped `tiktok-live-connector` 2.x bundle) were not inspected in this session. Checking `node_modules/tiktok-live-connector/dist/types` locally would confirm the mismatch.

## Q4. Event rate realities in busy (Indonesian) LIVEs and undelivered events

### Takeaway
No measured data was found on chat/like/gift events per second in busy Indonesian LIVEs. The only firm statements: TikTok does not always emit like events in high-viewer rooms, and likes are batched (up to about 15 per event). So third-party listeners receive a sampled, aggregated view, not every tap.

### Cited Findings
- "For streams with many viewers, this event [like] is not always triggered by TikTok." — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)
- "TikTok sends maximum 15 likes to the pool" per like event. — [Issue #76](https://github.com/zerodytrash/TikTok-Live-Connector/issues/76)
- `totalLikeCount` on like events provides the room's running total, which can be used to reconcile missed batches. — [README 2.4.4](https://unpkg.com/tiktok-live-connector@2.4.4/README.md)

### Inferences
- Design for bursty, lossy input:
  - Treat likes as an aggregate "energy" meter driven by deltas of `totalLikeCount`, not as per-tap actions.
  - Rate-limit per-user commands, for example 1 action per user per N seconds.
  - Cap on-screen spawns per second so a spike can't tank frame rate on the macOS capture machine.
- Comments are probably more reliably delivered than likes (no documented sampling warning), but this is unverified.

### Gaps
- No quantitative events/sec figures for Indonesian or other busy rooms were found. A local load test measuring peak rates while connected to large Indonesian LIVEs would close this.
- Whether chat messages or gifts are also sampled or dropped for third-party listeners in very large rooms is undocumented.

## Q5. Audio/music copyright on TikTok LIVE (background music in game streams)

### Takeaway
Unlicensed copyrighted music in a LIVE risks muting, stream termination, or LIVE suspension. TikTok's official LIVE Studio guidance prohibits unauthorized copyrighted material and screen-captured video. For a game stream, the safest approach is original or explicitly licensed royalty-free music baked into the game, at modest volume under host voice. No authoritative TikTok page confirming a "LIVE sound library" safe harbour was found.

### Cited Findings
- Official LIVE Studio guidelines: do not use videos in LIVE, "including screen capturing, TV casting or other similar behaviors". Unauthorized streaming of copyrighted material (broadcast sports, movies, other creators' content) is prohibited. Music is not separately addressed. — [LIVE Studio Help: Community Guidelines](https://www.tiktok.com/live/studio/help/article/Before-you-go-LIVE/Community-Guidelines)
- Secondary sources say penalties include warnings, muted audio, stream termination, and temporary LIVE suspensions, and that short clips can be flagged. — [Bridge Legal](https://bridgelegal.org/can-i-play-copyrighted-music-tiktok-live/), [TopQLearn (2026)](https://topqlearn.com/is-background-music-allowed-on-tiktok-live)
- July 2025 reports say TikTok updated its LIVE music terms to prohibit altering copyrighted music or using standalone audio in livestreams, affecting DJs. — [EDM.com](https://edm.com/industry/tiktok-live-music-terms-of-service-djing-copyright/), [Daily Dot](https://www.dailydot.com/news/tiktok-live-djs-flee/)
- Sources disagree on whether TikTok's built-in sound library is safe for LIVE (one source says yes, another warns its licenses may not cover your use). — [TopQLearn](https://topqlearn.com/is-background-music-allowed-on-tiktok-live) vs [Soundstripe (2026)](https://www.soundstripe.com/blogs/tiktok-copyright)
- Royalty-free or licensed and AI-generated music is recommended for gaming lives, provided the license covers livestream use. — [Mubert blog](https://mubert.com/blog/how-to-use-music-legally-for-tiktok), [Thematic](https://hellothematic.com/music-rules-tiktok-instagram-youtube/), [StreamScheme licensing guide](https://www.streamscheme.com/music-licensing-for-content-creators/)

### Inferences
- Use original chiptune SFX/BGM, or tracks with explicit "livestream/broadcast" rights such as CC0 (OpenGameArt / Kenney-style CC0 packs) or paid licenses with live-stream coverage. Keep license records.
- Never play Indonesian pop or other commercial tracks through the game or system audio.
- A third-party Content ID-style match on game BGM is unlikely if it's original. Low BGM volume plus host voice also helps the "real-time interaction" signal.

### Gaps
- No official TikTok LIVE music policy page was retrieved. TikTok's Commercial Music Library terms for LIVE use were not verified.
- Indonesia-specific music collecting-society enforcement on TikTok LIVE (for example LMKN) was not researched.
