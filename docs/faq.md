## GTA 6 FAQ

Every number in this FAQ is computed from the datasets in `data/`, so it cannot drift from them. `renderFaq()` in `src/docs.ts` renders it, and `npm run docs` writes it to `docs/faq.md`.

### How many missions are in GTA 6?

91 mandatory story missions, in 5 chapters:

| Chapter | Title | Mandatory missions |
| --- | --- | --- |
| 1 | Just Like Paradise | 22 |
| 2 | Paradise Lost | 11 |
| 3 | Tits Ass Drug Money | 26 |
| 4 | Vice City, Baby | 25 |
| 5 | Top of the World, Ma | 7 |
| | Total | 91 |

Some lists say 93 instead. That total adds the 2 optional jobs this dataset keeps outside the mandatory counts, Thrillbillies and Twist Wrist, Smash, Grab.

Sources:

- <https://www.g2a.com/news/gta-6-news/gta-6-mission-and-chapter-list/>, checked on 2026-11-22

### How many chapters does GTA 6 have?

5, played in story order:

- Chapter 1, Just Like Paradise, 22 mandatory missions
- Chapter 2, Paradise Lost, 11 mandatory missions
- Chapter 3, Tits Ass Drug Money, 26 mandatory missions
- Chapter 4, Vice City, Baby, 25 mandatory missions
- Chapter 5, Top of the World, Ma, 7 mandatory missions

Chapter 3 is the longest with 26 mandatory missions, Chapter 5 the shortest with 7.

Sources:

- <https://www.g2a.com/news/gta-6-news/gta-6-mission-and-chapter-list/>, checked on 2026-11-22

### What do you need for 100% completion in GTA 6?

The dataset holds 23 cross-checked requirements, 9 of them all or nothing, where what you need is everything there is:

| Requirement | Category | Needed | Total | Unit | All or nothing |
| --- | --- | --- | --- | --- | --- |
| Card sets | collectibles | 15 | 18 | sets | no |
| Kenton treasure sets | collectibles | 5 | 7 | sets | no |
| Underwater discoveries | collectibles | 33 | 33 | discoveries | yes |
| WAiNK location scans | collectibles | 100 | unknown | scans | no |
| Magazines, books and comics | collectibles | 30 | 34 | items | no |
| Meditation spots | collectibles | 15 | 18 | spots | no |
| Cocaine flamingos | collectibles | 100 | 125 | flamingos | no |
| Discovered styles | collections | 70 | 79 | styles | no |
| Unique playlists | collections | 2 | 2 | playlists | yes |
| Base-model vehicles scanned | collections | 200 | 277 | vehicles | no |
| Standard-issue weapons discovered | collections | 50 | 66 | weapons | no |
| Animals studied | collections | 100 | 255 | animals | no |
| Gang operations | crime | 39 | 39 | operations | yes |
| Bank jobs | crime | 22 | 22 | jobs | yes |
| Payday loan jobs | crime | 7 | 7 | jobs | yes |
| Vaults | crime | 8 | 8 | vaults | yes |
| Shooting range gold medals | activities | 42 | 42 | medals | yes |
| Drone time trials | activities | 42 | 42 | trials | yes |
| Bret's target decks | activities | 15 | 15 | decks | yes |
| Fenced narcotics | fencing | 100000 | unknown | usd | no |
| Fenced jewellery | fencing | 100000 | unknown | usd | no |
| Fenced marked bills | fencing | 250000 | unknown | usd | no |
| Fenced vehicles | fencing | 200000 | unknown | usd | no |

The list is incomplete while `data/requirements.json` carries `complete: false`. Launch guides list 35 requirements for 100% completion. This file holds the 23 entries cross-checked against both sources so far; the rest are left out until they can be checked, never guessed.

Sources:

- <https://gtaside.com/tips/gta6/100-percent-completion/>, checked on 2026-11-22
- <https://www.pushsquare.com/guides/gta-6-100percent-completion-checklist>, checked on 2026-11-22

### Does GTA 6 have cheat codes?

Yes, 61 of them. A Cheats entry appears in the Progress tab of the pause menu after the final story mission, so no cheat can be used from the start.

Input sequences are entered on the d-pad on PlayStation 5 and Xbox Series X|S. There are no PC inputs in the dataset.

The file lists the 4 cheats reported to unlock when the story ends, not all 61:

| Cheat | Id | Unlock | Input |
| --- | --- | --- | --- |
| $250,000 | `cash-250000` | story-complete | unverified |
| Unlimited Focus | `unlimited-focus` | story-complete | unverified |
| Attack Force | `attack-force` | story-complete | unverified |
| Cycle Weather | `cycle-weather` | story-complete | unverified |

No input sequence is published for 4 of them: a sequence is printed only once two independent sources report the same one.

Sources:

- <https://www.pcguide.com/news/gta-6-cheat-codes-list-for-playstation-5-xbox-series-xs-and-how-to-unlock-them/>, checked on 2026-11-22
- <https://www.redbull.com/us-en/gta-6-cheat-codes>, checked on 2026-11-22

### Is GTA 6 on PC?

Not in this dataset. `data/cheats.json` carries `pcInputs: false` because no PC version is announced, and the inputs it describes are the PlayStation 5 and Xbox Series X|S ones.

That is everything the dataset states about platforms, so nothing more is claimed here.

Sources:

- <https://www.pcguide.com/news/gta-6-cheat-codes-list-for-playstation-5-xbox-series-xs-and-how-to-unlock-them/>, checked on 2026-11-22
- <https://www.redbull.com/us-en/gta-6-cheat-codes>, checked on 2026-11-22
