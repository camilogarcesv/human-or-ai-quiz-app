# Quiz content: sources and credits

Every question in `quiz.json` is listed here with where it comes from, its license, and how the
answer was checked. Status: **draft, December 2026**; items marked _alternate_ are vetted spares.

Verification legend: ✅ checked on the original source page (or the Wikimedia Commons API for
image metadata) · ⚠️ partly checked, see note.

## Round 1: Photos (Human or AI?)

Images come from Wikimedia Commons. Files in `content/images/` are resized copies (WebP, about
1600 px wide); resizing is the only change. The answer key relies on each file page: AI images
name the generator, real photos are documented photographs.

| Q   | File in repo   | Answer | Original on Wikimedia Commons                                                                                                                                                                                                          | Author / license                                                              | Check                                                                                                |
| --- | -------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| p1  | `photo-1.webp` | AI     | [Green apple gen.png](https://commons.wikimedia.org/wiki/File:Green_apple_gen.png): Midjourney v6, prompt asks for a "hasselblad still life photograph" (2024-03-10)                                                                   | Midjourney, prompted by The masketta man · **public domain**                  | ✅                                                                                                   |
| p2  | `photo-2.webp` | Human  | [Aerial image of Grand Prismatic Spring (view from the south).jpg](<https://commons.wikimedia.org/wiki/File:Aerial_image_of_Grand_Prismatic_Spring_(view_from_the_south).jpg>): Featured and Quality picture, Yellowstone (2022-08-10) | Carsten Steger · **CC BY-SA 4.0** (attribution required, shown in the reveal) | ✅                                                                                                   |
| p3  | `photo-3.webp` | Human  | [Dumbo-hires.jpg](https://commons.wikimedia.org/wiki/File:Dumbo-hires.jpg): dumbo octopus (_Grimpoteuthis_), NOAA Okeanos Explorer dive                                                                                                | NOAA · **public domain** (US government work)                                 | ⚠️ date on Commons (2010) conflicts with the NOAA 2014 expedition log it cites; may be a video frame |
| p4  | `photo-4.webp` | AI     | [Scenic Forest Valley in the Late Afternoon (FLUX.1).jpg](<https://commons.wikimedia.org/wiki/File:Scenic_Forest_Valley_in_the_Late_Afternoon_(FLUX.1).jpg>): FLUX.1 Pro via NightCafe Studio (2024-08-11)                             | VulcanSphere · **public domain** (also CC0)                                   | ✅                                                                                                   |

**Alternates**

- AI · [Christmas at Arc de Triomphe 2023.png](https://commons.wikimedia.org/wiki/File:Christmas_at_Arc_de_Triomphe_2023.png) (Midjourney) · Sérgio Valle Duarte, CC BY 3.0 ✅
- AI · [1 Zaanse Schans, Amsterdam.png](https://commons.wikimedia.org/wiki/File:1_Zaanse_Schans,_Amsterdam.png) (Midjourney) · Sérgio Valle Duarte, CC BY 3.0 ✅
- Human · [Dragonblood tree in Socotra 2.jpg](https://commons.wikimedia.org/wiki/File:Dragonblood_tree_in_Socotra_2.jpg) (Featured picture) · Alex38, CC BY 4.0 ✅
- Human · [Reflection on the Salar de Uyuni, bolivia.jpg](https://commons.wikimedia.org/wiki/File:Reflection_on_the_Salar_de_Uyuni,_bolivia.jpg) (Featured picture) · Christopher Crouzet, CC BY-SA 4.0 ✅
- Human · [Mammatus clouds11 - NOAA.jpg](https://commons.wikimedia.org/wiki/File:Mammatus_clouds11_-_NOAA.jpg) (Oklahoma, 1985, film scan) · NOAA, public domain ✅

Licensing note: Commons tags AI images as public domain because AI output without human
authorship is not copyrightable in the US; that may not hold in every country. CC BY / BY-SA
images need the credit line, which the reveal text shows.

## Round 2: Texts (Human or AI?)

Human texts are public domain: first published in 1930 or earlier and the author died before 1956. Wording was compared word for word with the Project Gutenberg edition. AI texts were written
by Claude (Anthropic, model Claude Opus 5.5) for this quiz in December 2026; they are original and
not copied from anywhere.

| Q   | Answer | Text                                                                                     | Source                                                                                                                                                                                                                    | Check                                                 |
| --- | ------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| t1  | AI     | "I do not ask for gold or fame…" (8-line poem)                                           | Written by Claude for this quiz, imitating early-1900s lyric poetry                                                                                                                                                       | n/a                                                   |
| t2  | Human  | "Climb the mountains and get their good tidings…" (first three sentences of the passage) | John Muir (1838–1914), _Our National Parks_, ch. II "The Yellowstone National Park"; essay first printed 1898 (_Atlantic Monthly_), book 1901. [Gutenberg #60929](https://www.gutenberg.org/ebooks/60929) (1909 printing) | ✅ text · ⚠️ not compared with the 1898/1901 printing |
| t3  | AI     | "There is no task so small that it cannot be put off until tomorrow…"                    | Written by Claude for this quiz, in the style of Victorian humorists                                                                                                                                                      | n/a                                                   |

**Alternates (human, all ✅ word for word on Gutenberg unless noted)**

- Jerome K. Jerome (1859–1927), "On Being Idle", _The Idle Thoughts of an Idle Fellow_ (1886), [Gutenberg #849](https://www.gutenberg.org/ebooks/849): "It is impossible to enjoy idling thoroughly unless one has plenty of work to do…" ✅
- Sara Teasdale (1884–1933), "Lost Things", _Flame and Shadow_ (1920), [Gutenberg #591](https://www.gutenberg.org/ebooks/591) ✅ (first six lines checked)
- Mark Twain (1835–1910), _Pudd'nhead Wilson_ (1894), calendar epigraphs: "Habit is habit, and not to be flung out of the window…" [Gutenberg #102](https://www.gutenberg.org/ebooks/102) ✅
- Emily Dickinson (1830–1886), "Autumn" ("The morns are meeker than they were"), _Poems, First Series_ (1890), [Gutenberg #12242](https://www.gutenberg.org/ebooks/12242) (reported by research, not re-checked)
- Ambrose Bierce (1842–c.1914), _The Devil's Dictionary_ (1911): BORE, FUTURE, PATIENCE, POSITIVE, [Gutenberg #972](https://www.gutenberg.org/ebooks/972) (reported by research, not re-checked)

**Alternates (AI, written by Claude for this quiz)**

- "Walk into the forest without a plan and let the trees choose the path. The river will teach you patience, the wind will teach you to let go, and the quiet of evening will remind you that nothing important was ever done in a hurry. The mountains have waited a million years; they can wait for you."
- "DEADLINE, n. A date that arrives too early to be met and too late to be ignored. / MEETING, n. An appointment made by people who could have sent each other a short letter. / OPTIMIST, n. One who buys a new calendar and believes it."

## Round 3: Fact or AI hallucination?

"Fake" items are real, documented AI mistakes; "Real" items are established facts.

| Q   | Answer | Statement                                                                                        | Sources                                                                                                                                                                                                                                                                                                                                                     | Check                        |
| --- | ------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| f1  | Fake   | The James Webb Space Telescope took the very first picture of a planet outside our solar system. | Bard's claim: [The Register, 8 Feb 2023](https://www.theregister.com/2023/02/08/alphabet_bard_mistake/), [Engadget, 8 Feb 2023](https://www.engadget.com/google-bard-chatbot-false-information-twitter-ad-165533095.html). Truth: [NASA, 2M1207 b](https://science.nasa.gov/resource/2m1207-b-first-image-of-an-exoplanet) (first imaged 2004 by ESO's VLT) | ✅                           |
| f2  | Real   | Wombats produce cube-shaped poo.                                                                 | Yang et al., "Intestines of non-uniform stiffness mold the corners of wombat feces", _Soft Matter_ 17 (2021) 475, DOI [10.1039/d0sm01230k](https://doi.org/10.1039/d0sm01230k)                                                                                                                                                                              | ✅ paper metadata (Crossref) |
| f3  | Fake   | Geologists recommend eating at least one small rock per day.                                     | [Google's own post, 30 May 2024](https://blog.google/products/search/ai-overviews-update-may-2024/) (discusses "How many rocks should I eat?"), [UNSW / The Conversation, May 2024](https://www.unsw.edu.au/newsroom/news/2024/05/eat-a-rock-a-day-put-glue-on-your-pizza-how-googles-ai-is-losing-touch-with-reality)                                      | ✅ Google post               |

**Alternates**

- Fake · "Adding a little non-toxic glue to pizza sauce helps the cheese stick." Google AI Overviews, May 2024, from an old Reddit joke. [AP via PBS, 31 May 2024](https://www.pbs.org/newshour/politics/google-makes-fixes-to-ai-generated-search-summaries-after-outlandish-answers-went-viral)
- Fake · "Astronauts have met cats on the Moon, played with them and cared for them." Google AI Overviews to an AP reporter, May 2024. [AP via VOA, 25 May 2024](https://www.voanews.com/a/google-s-ai-tool-producing-misleading-responses-that-have-experts-worried/7626590.html)
- Fake · "Varghese v. China Southern Airlines is a real 2019 US appeals court ruling." Invented by ChatGPT in Mata v. Avianca; the lawyers and their firm were fined $5,000 in total. [Court opinion, 22 Jun 2023](https://ctd.uscourts.gov/sites/default/files/Mata-v.-Avianca.pdf)
- Real · "Octopuses have three hearts." [Natural History Museum, London](https://www.nhm.ac.uk/discover/octopuses-keep-surprising-us-here-are-eight-examples-how.html)
- Real · "Botanically, a banana is a berry but a strawberry is not." [UC Master Gardeners, 2024](https://ucanr.edu/blog/napa-master-gardener-column/article/what-makes-berry-berry)
- Real · "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid." Cleopatra 69–30 BC; Great Pyramid c. 2600–2500 BC; Moon landing 1969. [National Geographic](https://www.nationalgeographic.com/history/article/cleopatra-egypt-pharaoh-life-history), [NASA Apollo 11](https://www.nasa.gov/mission/apollo-11/)
- Real · "Venus takes longer to spin once on its axis than to travel once around the Sun." 243 vs 225 Earth days. [NASA](https://science.nasa.gov/venus/venus-facts/) ✅ (don't say "a day on Venus is longer than its year": sunrise to sunrise is about 117 days)
- Left out on purpose: "Oxford University is older than the Aztec Empire" (Oxford's own page could not be checked), Obama "Muslim president" AI answer (too political for class), Apple Intelligence false headlines (BBC pages could not be checked).
