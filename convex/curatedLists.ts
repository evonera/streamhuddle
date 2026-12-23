/**
 * Editorial StreamLists behind /lists/<slug>. Plain data with no Convex
 * runtime imports, because the website, the sitemap config, and the live-status
 * poller all read it.
 *
 * Every Twitch channel was checked against the Twitch API on `updated`. When a
 * line-up changes, edit it here and bump that list's `updated` date. Slugs are
 * permanent: never put a year in one, and never rename one without a redirect.
 */

import { awardYears } from "./awardWinners"
import type { AwardWinner, AwardYear } from "./awardWinners"

export type CuratedPlatform = "twitch" | "kick"
export type CuratedLanguage = "en" | "es" | "de" | "fr" | "pt-BR" | "ja"
export type CuratedKind = "awards" | "game" | "community" | "language"

export type CuratedChannel = {
  platform: CuratedPlatform
  /** Lowercase login, as used in the channel URL. */
  channel: string
  name: string
}

/** Game art hosted by IGDB. `cover` is portrait box art, `art` is landscape. */
export type CuratedGame = { name: string; igdbUrl: string; cover: string; art: string }

export type CuratedList = {
  slug: string
  kind: CuratedKind
  language: CuratedLanguage
  /** Short name for cards and breadcrumbs. */
  name: string
  /** Page H1 and the start of the <title>. */
  heading: string
  /** Meta description, and the line under the H1. */
  description: string
  /** Why these streamers belong together, and how to watch them. */
  about: Array<string>
  game?: CuratedGame
  /** Set on award lists: every category and who won it. */
  awards?: { year: number; held: string; winners: Array<AwardWinner> }
  channels: Array<CuratedChannel>
  /** ISO date the line-up was last checked. */
  updated: string
}

const CHECKED = "2026-12-22"

/** "login" when the display name matches, or "login=Display Name". */
function on(platform: CuratedPlatform, ...entries: Array<string>): Array<CuratedChannel> {
  return entries.map((entry) => {
    const [channel, name] = entry.split("=")
    return { platform, channel, name: name ?? channel }
  })
}

function game(name: string, igdbSlug: string, cover: string, art: string): CuratedGame {
  return { name, igdbUrl: `https://www.igdb.com/games/${igdbSlug}`, cover, art }
}

// What happened each year. The winners themselves come from awardWinners.ts.
const AWARD_NOTES: Record<number, [description: string, story: string]> = {
  2026: [
    "Every Streamer Awards 2026 winner, from IShowSpeed and Jynxzi to Katie B, with their Twitch streams in one free grid.",
    "IShowSpeed was named Streamer of the Year for the third year running, Jynxzi took Gamer of the Year and Quackity received the Legacy Award. Katie B won for Minecraft, for breakout streamer and, with Vanillamace, for stream duo.",
  ],
  2025: [
    "All Streamer Awards 2025 winners, including IShowSpeed, CaseOh and Kai Cenat. Open their Twitch streams side by side.",
    "IShowSpeed won Streamer of the Year, CaseOh was Gamer of the Year for the second time and Doublelift received the Legacy Award. Kai Cenat left with the most awards of the night, including Just Chatting and streamed event for Streamer University.",
  ],
  2024: [
    "The full Streamer Awards 2024 winners list, from IShowSpeed and CaseOh to Caedrel and Clix, plus a grid of their streams.",
    "IShowSpeed took Streamer of the Year, CaseOh was Gamer of the Year and Shroud received the Legacy Award. It was also the year Caedrel won best MOBA streamer and JasonTheWeen won best breakout streamer.",
  ],
  2023: [
    "Streamer Awards 2023 winners: Kai Cenat, Jynxzi, Quackity, CaseOh and every other category, with streams to watch.",
    "Kai Cenat won Streamer of the Year, Jynxzi was both Gamer of the Year and best breakthrough streamer, and Maximilian_DOOD received the Legacy Award. The ceremony was billed at the time as the 2024 Streamer Awards.",
  ],
  2022: [
    "Streamer Awards 2022 winners, led by Kai Cenat, TenZ and Jerma985, with every category and a grid of their Twitch channels.",
    "Kai Cenat won Streamer of the Year, TenZ was Gamer of the Year and Jerma985 received the Legacy Award. The ceremony was billed at the time as the 2023 Streamer Awards.",
  ],
  2021: [
    "Winners of the first Streamer Awards, for 2021: Ludwig, shroud, Jerma985, pokimane and more, with their channels in one grid.",
    "This was the first edition of the show created by QTCinderella. Ludwig won Streamer of the Year, shroud was Gamer of the Year and pokimane received the Legacy Award. It was billed at the time as the 2022 Streamer Awards.",
  ],
}

function awardList({ year, held, winners, channels }: AwardYear): CuratedList {
  const [description, story] = AWARD_NOTES[year]
  return {
    slug: `streamer-awards-${year}-winners`,
    kind: "awards",
    language: "en",
    name: `Streamer Awards ${year}`,
    heading: `Streamer Awards ${year} Winners`,
    description,
    about: [
      story,
      "The grid holds the winners who have a Twitch channel. Some creators stream mainly on YouTube or were honoured for an event, so they appear in the table without a channel in the grid. Winners are listed as recorded on Wikipedia's page for that year.",
    ],
    awards: { year, held, winners },
    channels: channels.map(([channel, name]) => ({ platform: "twitch", channel, name })),
    updated: "2026-12-23",
  }
}

const awardLists = awardYears.map(awardList)

const gameLists: Array<CuratedList> = [
  {
    slug: "gta-6-streamers",
    kind: "game",
    language: "en",
    name: "GTA 6",
    heading: "GTA 6 Streamers",
    description: "Watch the biggest GTA 6 streamers live side by side, from ohnePixel and CaseOh to DarkViperAU, in one free grid.",
    about: [
      "GTA 6 has pulled in streamers who normally play something else. ohnePixel comes from Counter-Strike, NickEh30 from Fortnite, and Jynxzi from Rainbow Six Siege, so each of them plays Vice City differently.",
      "DarkViperAU is the one to keep open if you care about how the game works: DarkViperAU has spent years on GTA speedruns and challenge runs. Put a story playthrough beside a chaos stream and switch the audio when something kicks off. Watch for spoilers, since not everyone is at the same point.",
    ],
    game: game("Grand Theft Auto VI", "grand-theft-auto-vi", "cocv1v", "ar6w51"),
    channels: on("twitch", "ohnepixel=ohnePixel", "caseoh_", "nickeh30=NickEh30", "theburntpeanut=TheBurntPeanut", "missmikkaa=MissMikkaa", "shroud", "darkviperau=DarkViperAU", "jynxzi=Jynxzi"),
    updated: CHECKED,
  },
  {
    slug: "rob-run-streamers",
    kind: "game",
    language: "en",
    name: "ROB RUN",
    heading: "ROB RUN Streamers",
    description: "Every big ROB RUN streamer in one grid: Tfue, TheBurntPeanut, CoconutB, Symfuhny and more, live together.",
    about: [
      "ROB RUN came out in November 2026 and quickly became a second home for shooter streamers. Tfue and CoconutB had the most ROB RUN broadcasts among the biggest English channels when we checked this list.",
      "Symfuhny, HutchMF, Nadeshot and cloakzy often turn up in the same games, which is what makes a grid worth it: you can watch one run from several sides. Keep one stream loud and the rest muted, then swap when a squad gets caught.",
    ],
    game: game("ROB RUN", "rob-run", "cod5g2", "ar6zmn"),
    channels: on("twitch", "tfue=Tfue", "theburntpeanut=TheBurntPeanut", "coconutb=CoconutB", "symfuhny=Symfuhny", "dezignful=Dezignful", "hutchmf=HutchMF", "nadeshot=Nadeshot", "cloakzy"),
    updated: CHECKED,
  },
  {
    slug: "path-of-exile-2-streamers",
    kind: "game",
    language: "en",
    name: "Path of Exile 2",
    heading: "Path of Exile 2 Streamers",
    description: "Follow a Path of Exile 2 league from several builds at once with Fubgun, Quin69, Zizaran, GhazzyTV and more.",
    about: [
      "Path of Exile 2 is a good fit for a multi-stream, because nobody plays the same character. Fubgun and jungroan push fast endgame builds, GhazzyTV is known for minions, and Zizaran explains the game as well as playing it.",
      "Open the grid at a league start to compare how far each streamer has got. Later in the league, use it to see a few builds clear the same bosses before you commit your own currency to one.",
    ],
    game: game("Path of Exile 2", "path-of-exile-2", "codxst", "ar6zqv"),
    channels: on("twitch", "fubgun", "quin69=Quin69", "zizaran=Zizaran", "ghazzytv=GhazzyTV", "darthmicrotransaction=DarthMicrotransaction", "eastonwins=EastonWins", "jungroan", "spicysushi_poe"),
    updated: CHECKED,
  },
  {
    slug: "world-of-warcraft-streamers",
    kind: "game",
    language: "en",
    name: "World of Warcraft",
    heading: "World of Warcraft Streamers",
    description: "Raids, arena and Classic in one grid: summit1g, Pikabooirl, sodapoppin, Xaryu, EsfandTV and more WoW streamers.",
    about: [
      "This list covers the different games people play inside World of Warcraft. Pikabooirl is an arena rogue, Naowh comes from high-end raiding and Mythic+, and Payo, Xaryu and EsfandTV are closely tied to Classic.",
      "summit1g and sodapoppin bring the biggest crowds and usually play with friends, so it's worth having both open on a raid night. Luxthos is the calmer pick, with a focus on guides and interface setups.",
    ],
    game: game("World of Warcraft", "world-of-warcraft", "co2l7z", "ar583d"),
    channels: on("twitch", "summit1g", "pikabooirl=Pikabooirl", "sodapoppin", "xaryu=Xaryu", "esfandtv=EsfandTV", "payo=Payo", "naowh=Naowh", "luxthos=Luxthos"),
    updated: CHECKED,
  },
  {
    slug: "league-of-legends-streamers",
    kind: "game",
    language: "en",
    name: "League of Legends",
    heading: "League of Legends Streamers",
    description: "Watch Caedrel, Tyler1, Thebausffs, Doublelift and other League of Legends streamers live on one screen.",
    about: [
      "The list mixes co-streamers with solo queue players. Caedrel, Doublelift and Jankos are former pros who watch and break down big matches, while Tyler1, Thebausffs and Nemesis are mostly there for the ranked grind.",
      "On match days, open the co-streamers together and pick whose call you want to hear. On quiet days, use the grid to follow several lanes at once: Thebausffs in top, Nemesis in mid and Doublelift in bot.",
    ],
    game: game("League of Legends", "league-of-legends", "coc99o", "ar6dk"),
    channels: on("twitch", "caedrel=Caedrel", "loltyler1", "thebausffs=Thebausffs", "doublelift=Doublelift", "nattynattlol=NattyNattLoL", "lol_nemesis", "midbeast", "jankos=Jankos"),
    updated: CHECKED,
  },
  {
    slug: "counter-strike-2-streamers",
    kind: "game",
    language: "en",
    name: "Counter-Strike 2",
    heading: "Counter-Strike 2 Streamers",
    description: "ohnePixel, fl0m, jLcs2 and more English CS2 streamers, plus the ESL match channel, live side by side.",
    about: [
      "ohnePixel is the best-known name in Counter-Strike skins and also one of its biggest co-streamers. fl0m and jLcs2 go live more often, and both watch matches with chat when a tournament is on.",
      "ESL's own Counter-Strike channel is in the list too, so you can keep the clean broadcast on one side and a co-stream on the other. Mute the official feed if you'd rather hear the streamer's take.",
    ],
    game: game("Counter-Strike 2", "counter-strike-2", "coaczd", "ar439t"),
    channels: on("twitch", "ohnepixel=ohnePixel", "fl0m", "jlcs2=jLcs2", "smooyacs", "xhocii", "wolfyyycs=Wolfyyycs", "eslcs=ESLCS"),
    updated: CHECKED,
  },
  {
    slug: "valorant-streamers",
    kind: "game",
    language: "en",
    name: "VALORANT",
    heading: "VALORANT Streamers",
    description: "tarik, Kyedae, TenZ, s0m and more VALORANT streamers live together, for ranked nights and VCT co-streams.",
    about: [
      "tarik is the co-streamer most VALORANT fans open first for VCT matches. Sliggy, a former coach, is the better pick if you want the tactics explained.",
      "Kyedae, TenZ, s0m and Zikz cover ranked play. Several of them queue together, so opening two of their streams can show you both sides of the same team call. If a match is on, keep one co-stream loud and the ranked games muted beside it.",
    ],
    game: game("VALORANT", "valorant", "cod8u8", "ar3zni"),
    channels: on("twitch", "tarik", "kyedae=Kyedae", "s0mcs", "tenz=TenZ", "zikzlol=Zikzlol", "sliggytv=Sliggytv"),
    updated: CHECKED,
  },
  {
    slug: "fortnite-streamers",
    kind: "game",
    language: "en",
    name: "Fortnite",
    heading: "Fortnite Streamers",
    description: "TypicalGamer, Clix, NickEh30, SypherPK and more Fortnite streamers live in one grid. Free, with no sign-in.",
    about: [
      "TypicalGamer had by far the most-viewed English Fortnite broadcasts in the month before we checked this list. Clix and MrSavage are the competitive picks, and AussieAntics is known for watching tournaments with chat.",
      "NickEh30 and SypherPK suit a more relaxed grid. On cup days, open Clix and MrSavage with AussieAntics as the main audio, and you get two players' screens plus someone following the whole lobby.",
    ],
    game: game("Fortnite", "fortnite", "codvcy", "ar6aet"),
    channels: on("twitch", "typicalgamer=TypicalGamer", "clix=Clix", "nickeh30=NickEh30", "aussieantics=AussieAntics", "happyhappygal=HappyHappyGal", "sypherpk=SypherPK", "mrsavage=MrSavage"),
    updated: CHECKED,
  },
  {
    slug: "apex-legends-streamers",
    kind: "game",
    language: "en",
    name: "Apex Legends",
    heading: "Apex Legends Streamers",
    description: "ImperialHal, Mande, NiceWigg, sweetdreams and more Apex Legends streamers and co-streamers live on one screen.",
    about: [
      "Apex is played in squads of three, which makes it one of the best games to multi-stream. ImperialHal, sweetdreams and Extesyy give you pro-level play, and Mande is one of the most consistent ranked streamers in Europe.",
      "NiceWigg is the one to open on tournament days for a co-stream of the whole lobby. Put NiceWigg in the main spot and fill the rest of the grid with players from the same match to see fights from more than one side.",
    ],
    game: game("Apex Legends", "apex-legends", "codd3d", "ar4zq"),
    channels: on("twitch", "imperialhal__=ImperialHal__", "mande=Mande", "nicewigg=NiceWigg", "extesyy=Extesyy", "sweetdreams", "panicapex=PanicApex", "shivfps=ShivFPS"),
    updated: CHECKED,
  },
  {
    slug: "minecraft-streamers",
    kind: "game",
    language: "en",
    name: "Minecraft",
    heading: "Minecraft Streamers",
    description: "Speedruns, hardcore worlds and server chaos: Feinberg, Philza, Tubbo and more Minecraft streamers in one grid.",
    about: [
      "These Minecraft streams have very little in common apart from the blocks. Feinberg is one of the best-known speedrunners, so expect a lot of resets and the occasional very fast run. Philza is famous for a long-running hardcore world.",
      "Tubbo is the pick for big group events and strange projects. If you like building servers more than speedruns, the Hermitcraft list has its own page with the members who stream.",
    ],
    game: game("Minecraft", "minecraft--1", "co8fu7", "ar4nm4"),
    channels: on("twitch", "feinberg=Feinberg", "philza=Philza", "tubbo=Tubbo", "realkatieb=RealKatieB", "flowtives", "infume", "jadenman_live"),
    updated: CHECKED,
  },
  {
    slug: "escape-from-tarkov-streamers",
    kind: "game",
    language: "en",
    name: "Escape from Tarkov",
    heading: "Escape from Tarkov Streamers",
    description: "Raid after raid with LVNDMARK, Glorious_E, VeryBadSCAV, WillerZ, Pestily and more Tarkov streamers in one grid.",
    about: [
      "LVNDMARK is the name most people know for aggressive Tarkov, and Glorious_E was the most active big English Tarkov channel in the month before we checked. WillerZ, SheefGG and VeryBadSCAV round out the fighters.",
      "Pestily is the teacher of the group and a good stream to have open when you're learning maps, though other games come up too. Raids have long quiet stretches, so four or more streams at once means there is nearly always a fight on screen.",
    ],
    game: game("Escape from Tarkov", "escape-from-tarkov", "coco22", "ar488y"),
    channels: on("twitch", "lvndmark=LVNDMARK", "glorious_e=Glorious_E", "verybadscav=VeryBadSCAV", "willerz=WillerZ", "sheefgg=SheefGG", "ticklemepink=TickleMePink", "pestily=Pestily"),
    updated: CHECKED,
  },
  {
    slug: "rainbow-six-siege-streamers",
    kind: "game",
    language: "en",
    name: "Rainbow Six Siege",
    heading: "Rainbow Six Siege Streamers",
    description: "Jynxzi, Mingo, Spoit, Beaulo, KingGeorge and more Rainbow Six Siege streamers live side by side.",
    about: [
      "Jynxzi is the reason many people started watching Siege at all, and the loudest stream on this page. Mingo, itsSpoit and Ricci were the most active alongside Jynxzi when we checked the list.",
      "Beaulo is worth a slot for aim alone, and KingGeorge explains more of the decisions behind a round. For a balanced grid, try Jynxzi with Beaulo and KingGeorge, and move the audio around between rounds.",
    ],
    game: game("Rainbow Six Siege", "rainbow-six-siege", "cocsnm", "kldwdvefwtpf2hltlqrh"),
    channels: on("twitch", "jynxzi=Jynxzi", "mingo=Mingo", "itsspoit=itsSpoit", "ricci=Ricci", "beaulo=Beaulo", "kinggeorge=KingGeorge"),
    updated: CHECKED,
  },
  {
    slug: "dead-by-daylight-streamers",
    kind: "game",
    language: "en",
    name: "Dead by Daylight",
    heading: "Dead by Daylight Streamers",
    description: "Killers and survivors on one screen: Otzdarva, Skermz, Zerbs, Hens and more Dead by Daylight streamers.",
    about: [
      "Otzdarva is the stream many Dead by Daylight players learn from, with careful killer play and clear explanations. Skermz was the most active big English channel in the game when we put this list together.",
      "Hens and Zerbs are strong picks if you prefer watching the survivor side, and Tru3Ta1ent has been playing killer on stream for years. Try one killer and one survivor side by side: they won't be in the same match, but the change of pace works.",
    ],
    game: game("Dead by Daylight", "dead-by-daylight", "co5zky", "ar8eg"),
    channels: on("twitch", "otzdarva=Otzdarva", "skermz=Skermz", "zerbs=Zerbs", "slate=Slate", "hens=Hens", "tru3ta1ent=TrU3Ta1ent", "ohtofu=OhTofu"),
    updated: CHECKED,
  },
  {
    slug: "overwatch-streamers",
    kind: "game",
    language: "en",
    name: "Overwatch",
    heading: "Overwatch Streamers",
    description: "Tanks, supports and damage players together: Emongg, mL7, Aspen, Unter and more Overwatch streamers live.",
    about: [
      "This grid is easiest to use by role. Emongg plays tank, mL7 is one of the best-known support players in the game, and Aspen and FroggerOW go live often enough that someone is usually on.",
      "Open the role you play in the main spot and use the others to see how the rest of a team thinks. If two of these streamers land in the same lobby, you can watch the fight from both teams.",
    ],
    game: game("Overwatch", "overwatch--1", "cod5so", "ar6zn6"),
    channels: on("twitch", "emongg=Emongg", "ml7support=mL7support", "aspen=Aspen", "froggerow=FroggerOW", "unter=Unter", "hadi_ow", "pge4"),
    updated: CHECKED,
  },
  {
    slug: "marvel-rivals-streamers",
    kind: "game",
    language: "en",
    name: "Marvel Rivals",
    heading: "Marvel Rivals Streamers",
    description: "Jay3, Kingsman265, iiTzTimmy, Kayjii and more Marvel Rivals streamers live together in one free grid.",
    about: [
      "Kingsman265 and Jay3 were the two most active big English Marvel Rivals channels when we checked this list. Jay3 came over from Overwatch, while iiTzTimmy is best known for climbing ranks in shooters.",
      "Kayjii, Necros and LukeTheNinja fill out the grid with more ranked play. Matches are short, so this is a list to leave running with one stream loud and the others muted until a team fight starts.",
    ],
    game: game("Marvel Rivals", "marvel-rivals", "codxci", "ar4kg0"),
    channels: on("twitch", "jay3=Jay3", "kingsman265_twitch=Kingsman265_Twitch", "iitztimmy=iiTzTimmy", "kayjii", "necros=Necros", "luketheninja=LukeTheNinja"),
    updated: CHECKED,
  },
  {
    slug: "old-school-runescape-streamers",
    kind: "game",
    language: "en",
    name: "Old School RuneScape",
    heading: "Old School RuneScape Streamers",
    description: "B0aty, Sick_Nerd, Alfie, Gnomonkey, Faux and more OSRS streamers live in one grid while you skill.",
    about: [
      "Old School RuneScape is already a second-monitor game, so a grid of other people playing it makes perfect sense. B0aty, Sick_Nerd and Alfie each had about 20 broadcasts in the month before we checked, which means one of them is usually live.",
      "Gnomonkey is a good pick for bossing and Faux has a long history with ironman accounts. Because the game is slow by design, you can follow four or more streams here without missing much.",
    ],
    game: game("Old School RuneScape", "old-school-runescape", "co1mo1", "ar6cel"),
    channels: on("twitch", "b0aty=B0aty", "sick_nerd=Sick_Nerd", "alfie=Alfie", "gnomonkey=Gnomonkey", "faux=Faux", "dino_xx=Dino_xx"),
    updated: CHECKED,
  },
  {
    slug: "chess-streamers",
    kind: "game",
    language: "en",
    name: "Chess",
    heading: "Chess Streamers",
    description: "Watch GothamChess, Hikaru, Anna Cramling, the Botez sisters and Chess.com's own channel live side by side.",
    about: [
      "The Chess.com channel is on this list because it carries the big events. Keep the official broadcast open and add GothamChess or Hikaru next to it for a second opinion on the same position.",
      "Anna Cramling, the Botez sisters and grandmaster Benjamin Bok are the ones to open between tournaments, when it's more about blitz games and playing viewers. Several of these streamers also play other games, so check the category before you settle in.",
    ],
    channels: on("twitch", "chess=Chess", "gothamchess=GothamChess", "gmhikaru=GMHikaru", "annacramling=AnnaCramling", "alexandrachess=AlexandraChess", "botezlive=BotezLive", "gmbenjaminbok=GMBenjaminBok"),
    updated: CHECKED,
  },
  {
    slug: "gta-rp-streamers",
    kind: "game",
    language: "en",
    name: "GTA RP",
    heading: "GTA RP Streamers",
    description: "Follow GTA roleplay from every side: NoPixel V, The Academy and ICONIC RP streamers live in one grid.",
    about: [
      "Roleplay is where a multi-stream really pays off, because one scene can be live on several channels. Chatterbox, Nakkida and Twinkles are all on NoPixel V, so open those three together to follow the same city.",
      "OfficerMesser and BobbyRayGray play on The Academy RP, and Tee Grizzley streams ICONIC RP. They are separate servers with separate stories. We checked each streamer's recent stream titles on 22 December 2026, and people do move between servers.",
    ],
    game: game("Grand Theft Auto V", "grand-theft-auto-v", "co2lbd", "ar6p36"),
    channels: on("twitch", "chatterbox=Chatterbox", "nakkida=Nakkida", "twinkles=Twinkles", "officermesser=OfficerMesser", "bobbyraygray=BobbyRayGray", "teegrizzley=TeeGrizzley"),
    updated: CHECKED,
  },
]

const communityLists: Array<CuratedList> = [
  {
    slug: "hermitcraft-streamers",
    kind: "community",
    language: "en",
    name: "Hermitcraft",
    heading: "Hermitcraft Members Live",
    description: "Every Hermitcraft POV in one grid: GoodTimesWithScar, GeminiTay, PearlescentMoon, TangoTek and more Hermits live.",
    about: [
      "Hermitcraft is a private Minecraft server where a group of creators build, trade and prank each other over long seasons. Most Hermits are best known for YouTube episodes, but the streams are where you see the building happen.",
      "These channels come from Hermitcraft's own team page on Twitch. When two Hermits are working on the same project, open both and you get the conversation from each side.",
    ],
    game: game("Minecraft", "minecraft--1", "co8fu7", "ar4qpp"),
    channels: on("twitch", "goodtimeswithscar=GoodTimesWithScar", "geminitay=GeminiTay", "pearlescentmoon=PearlescentMoon", "tangotek=TangoTek", "impulsesv=impulseSV", "rendogtv", "skizzleman=Skizzleman", "zombiecleo=ZombieCleo", "falsesymmetry", "cubfan135", "smallishbeans=Smallishbeans", "docm77live=docm77LIVE"),
    updated: CHECKED,
  },
  {
    slug: "otk-streamers",
    kind: "community",
    language: "en",
    name: "OTK",
    heading: "OTK Members (One True King)",
    description: "Watch One True King streamers together: sodapoppin, EsfandTV, Emiru, CYR and Nmplol live in one free grid.",
    about: [
      "One True King, or OTK, is a creator organization based in Austin, Texas, that grew out of the World of Warcraft community. Its streamers still turn up in each other's games and shows, which is why they work well in one grid.",
      "OTK doesn't publish an official roster, and people have come and gone, so we kept this list to streamers who recent sources agree on. Asmongold and Mizkif are no longer listed as members in the latest reports.",
    ],
    channels: on("twitch", "sodapoppin", "esfandtv=EsfandTV", "emiru=Emiru", "cyr=CYR", "nmplol=Nmplol"),
    updated: CHECKED,
  },
  {
    slug: "core-streamers",
    kind: "community",
    language: "en",
    name: "CORE",
    heading: "CORE Members: Every POV",
    description: "Stable Ronaldo, JasonTheWeen, Marlon, Adapt, Silky and Lacy: watch the six CORE founders live at the same time.",
    about: [
      "CORE is the content house that six former FaZe Clan creators announced at the end of April 2026: Stable Ronaldo, JasonTheWeen, Marlon, Adapt, Silky and Lacy. They stream from the same house, so one event is often live on several channels.",
      "Reports disagree about whether Lacy is still a member, and Lacy is listed here as a founder. Open everyone who is live, keep the main camera loud, and use the other tiles to catch what happens off to the side.",
    ],
    channels: on("twitch", "stableronaldo", "jasontheween", "marlon=Marlon", "adapt=Adapt", "silky=Silky", "lacy=Lacy"),
    updated: CHECKED,
  },
  {
    slug: "amp-streamers",
    kind: "community",
    language: "en",
    name: "Kai Cenat & AMP",
    heading: "Kai Cenat & AMP Members",
    description: "Kai Cenat, Fanum, Agent 00, Duke Dennis, Chrisnxtdoor and ImDavisss: every AMP stream in one grid.",
    about: [
      "AMP stands for Any Means Possible. The group is Kai Cenat, Fanum, Agent 00, Duke Dennis, Chrisnxtdoor and ImDavisss, who make videos together and stream on their own Twitch channels.",
      "The grid is at its best on group nights and marathon streams, when several members are live from the same place. Kai Cenat, Fanum, Agent 00 and Chrisnxtdoor had all streamed within a few days of our last check.",
    ],
    channels: on("twitch", "kaicenat=KaiCenat", "fanum=Fanum", "agent00=Agent00", "dukedennis=Dukedennis", "chrisnxtdoor=Chrisnxtdoor", "imdavisss=ImDavisss"),
    updated: CHECKED,
  },
  {
    slug: "offlinetv-streamers",
    kind: "community",
    language: "en",
    name: "OfflineTV & Friends",
    heading: "OfflineTV Members & Friends",
    description: "LilyPichu, Masayoshi, QuarterJade, Sydeon, Yvonnie, Scarra and Disguised Toast live together in one grid.",
    about: [
      "OfflineTV is a Los Angeles creator group known for house videos and big friend-group game nights. This list covers the group and the friends who play with them most, so not everyone here is a formal member.",
      "It's a great list for party games: when they're in the same lobby, every tile shows a different player's screen. Keep only one stream unmuted, because the voice chat is the same on all of them.",
    ],
    channels: on("twitch", "lilypichu", "masayoshi=Masayoshi", "quarterjade=QuarterJade", "sydeon=Sydeon", "yvonnie", "scarra=Scarra", "disguisedtoast=DisguisedToast", "michaelreeves"),
    updated: CHECKED,
  },
  {
    slug: "vtuber-streamers",
    kind: "community",
    language: "en",
    name: "VTubers",
    heading: "VTubers on Twitch",
    description: "Ironmouse, Shylily, Filian, Vedal's Neuro-sama, Nyanners and more English VTubers live on Twitch in one grid.",
    about: [
      "VTubers stream as animated characters, and collabs are a big part of the scene. Ironmouse is one of the most popular on Twitch, Shylily and Nyanners mix games with long chats, and Filian is known for physical comedy in 3D.",
      "Vedal's channel is the odd one out, because its star is Neuro-sama, an AI character. When two of these streamers collab, open both to see each avatar's reactions full size.",
    ],
    channels: on("twitch", "ironmouse", "shylily=Shylily", "vedal987", "filian", "nyanners", "zentreya=Zentreya", "shxtou"),
    updated: CHECKED,
  },
  {
    slug: "just-chatting-streamers",
    kind: "community",
    language: "en",
    name: "Just Chatting",
    heading: "Just Chatting Streamers",
    description: "xQc, CaseOh, Emiru, HasanAbi, zackrawrr and more of the biggest Just Chatting streamers on Twitch in one grid.",
    about: [
      "Just Chatting is Twitch's catch-all for talking, reacting and everything that isn't a game. These channels had some of the most-viewed English broadcasts in the category in the month before we checked.",
      "They cover very different ground: HasanAbi is mostly politics and news, zackrawrr is Asmongold's channel, and xQc reacts to nearly anything. When a big show or announcement is on, open three or four and compare the reactions.",
    ],
    channels: on("twitch", "xqc=xQc", "caseoh_", "emiru=Emiru", "zackrawrr", "hasanabi=HasanAbi", "kaicenat=KaiCenat", "extraemily=ExtraEmily"),
    updated: CHECKED,
  },
  {
    slug: "kick-streamers",
    kind: "community",
    language: "en",
    name: "Kick",
    heading: "Top Kick Streamers",
    description: "Watch the biggest Kick streamers side by side: Westcol, DavoOxeneize, xQc, Absi, Maherco, Eray and more.",
    about: [
      "Kick's biggest channels are far more international than most English lists suggest. Westcol and DavoOxeneize lead the Spanish-speaking side, Absi, Maherco and Drb7h stream in Arabic, and Eray and RRaenee in Turkish.",
      "xQc also streams on Kick, so you can compare both chats. We left out channels that mostly stream gambling. You can mix platforms in the same grid, so feel free to add Twitch streams next to these.",
    ],
    channels: on("kick", "westcol=Westcol", "davooxeneize=DavoOxeneize", "xqc=xQc", "absi=Absi", "maherco=Maherco", "drb7h=Drb7h", "eray=Eray", "rraenee=RRaenee"),
    updated: CHECKED,
  },
]

const languageLists: Array<CuratedList> = [
  {
    slug: "spanish-streamers",
    kind: "language",
    language: "es",
    name: "Streamers en español",
    heading: "Streamers en español en directo",
    description: "IlloJuan, Rubius, AuronPlay, Ibai, TheGrefg y más streamers en español, todos en directo en una sola pantalla.",
    about: [
      "Esta lista reúne a los streamers en español con más público en Twitch. IlloJuan, Peereira7 y Rubius tuvieron las retransmisiones más vistas del último mes en las categorías que revisamos.",
      "Es ideal para los grandes eventos, cuando muchos juegan juntos o comentan lo mismo a la vez. Abre varios canales, deja el sonido en uno y cambia cuando pase algo en otro.",
    ],
    channels: on("twitch", "illojuan=IlloJuan", "rubius=Rubius", "auronplay", "ibai", "peereira7=Peereira7", "thegrefg=TheGrefg", "juansguarnizo", "vegetta777=VEGETTA777", "elmariana=ElMariana"),
    updated: CHECKED,
  },
  {
    slug: "german-streamers",
    kind: "language",
    language: "de",
    name: "Deutsche Streamer",
    heading: "Deutsche Twitch-Streamer live",
    description: "Trymacs, Papaplatte, NoWay4u, BastiGHG, HandOfBlood und weitere deutsche Streamer live auf einem Bildschirm.",
    about: [
      "Hier findest du große deutschsprachige Twitch-Kanäle an einem Ort. Trymacs, Zarbex und Papaplatte gehörten im letzten Monat zu den meistgesehenen, und NoWay4u ist die erste Adresse für League of Legends.",
      "Bei gemeinsamen Events lohnt sich das Raster besonders: Öffne mehrere Kanäle, lass den Ton nur bei einem an und wechsle, sobald woanders etwas passiert.",
    ],
    channels: on("twitch", "trymacs=Trymacs", "papaplatte=Papaplatte", "zarbex", "noway4u_sir=NoWay4u_Sir", "bastighg=BastiGHG", "handofblood=HandOfBlood", "letshugotv=LetsHugoTV", "eliasn97"),
    updated: CHECKED,
  },
  {
    slug: "french-streamers",
    kind: "language",
    language: "fr",
    name: "Streamers français",
    heading: "Streamers français en direct",
    description: "Kameto, Squeezie, Gotaga, ZeratoR, Domingo, JLTomy et d'autres streamers français en direct sur un seul écran.",
    about: [
      "Cette liste regroupe de grandes chaînes Twitch francophones. JLTomy, Kameto et Squeezie figuraient parmi les plus regardées du dernier mois dans les catégories que nous avons vérifiées.",
      "Elle est parfaite pour les grands événements, quand plusieurs streamers jouent ensemble. Ouvre plusieurs chaînes, garde le son sur une seule et change dès qu'il se passe quelque chose ailleurs.",
    ],
    channels: on("twitch", "kamet0=Kamet0", "squeezie=Squeezie", "gotaga=Gotaga", "zerator=ZeratoR", "domingo=Domingo", "michou=Michou", "jltomy=JLTomy", "anyme023=Anyme023"),
    updated: CHECKED,
  },
  {
    slug: "brazilian-streamers",
    kind: "language",
    language: "pt-BR",
    name: "Streamers brasileiros",
    heading: "Streamers brasileiros ao vivo",
    description: "Alanzoka, Cellbit, Gaules, Casimiro, RicFazeres e mais streamers brasileiros ao vivo em uma única tela.",
    about: [
      "Esta lista junta grandes canais brasileiros da Twitch. Alanzoka e Cellbit tiveram as transmissões mais vistas do último mês nas categorias que verificamos, e Gaules é referência em Counter-Strike.",
      "Funciona muito bem em dia de campeonato ou de lançamento, quando vários canais mostram a mesma coisa. Abra alguns ao mesmo tempo, deixe o som em um só e troque quando algo acontecer em outro.",
    ],
    channels: on("twitch", "alanzoka", "cellbit=Cellbit", "gaules=Gaules", "casimito", "ricfazeres=RicFazeres", "roman", "forever=Forever"),
    updated: CHECKED,
  },
  {
    slug: "japanese-streamers",
    kind: "language",
    language: "ja",
    name: "日本の配信者",
    heading: "日本の人気ストリーマー同時視聴",
    description: "加藤純一、k4sen、SHAKA、StylishNoob、sasatikkなど、日本の配信者を1つの画面でまとめて視聴。",
    about: [
      "日本語で配信している人気のTwitchチャンネルを集めたリストです。気になる配信者をまとめて開いて、同じ画面で見られます。",
      "大型コラボやサーバー企画の日は、複数の視点を並べて見るのがおすすめです。音声は1つだけオンにして、動きがあった配信に切り替えてください。",
    ],
    channels: on("twitch", "kato_junichi0817=加藤純一", "k4sen", "fps_shaka=SHAKA", "stylishnoob4=StylishNoob", "sasatikk"),
    updated: "2026-12-23",
  },
]

export const curatedLists: Array<CuratedList> = [...awardLists, ...gameLists, ...communityLists, ...languageLists]

const bySlug = new Map(curatedLists.map((list) => [list.slug, list]))

export function getCuratedList(slug: string): CuratedList | undefined {
  return bySlug.get(slug)
}

export function channelKey(channel: { platform: string; channel: string }): string {
  return `${channel.platform}:${channel.channel}`
}

/** Unique logins for one platform across every list, for the live-status poll. */
export function curatedLogins(platform: CuratedPlatform): Array<string> {
  const logins = curatedLists.flatMap((l) => l.channels).filter((c) => c.platform === platform)
  return [...new Set(logins.map((c) => c.channel))]
}

/** Lists that feature a Twitch login, for links from streamer profiles. */
export function listsWithTwitchChannel(login: string): Array<CuratedList> {
  const wanted = login.toLowerCase()
  return curatedLists.filter((l) => l.channels.some((c) => c.platform === "twitch" && c.channel === wanted))
}

/** Other lists to suggest: shared streamers first, then the same kind. */
export function relatedLists(list: CuratedList, limit = 6): Array<CuratedList> {
  const own = new Set(list.channels.map(channelKey))
  return curatedLists
    .filter((other) => other.slug !== list.slug)
    .map((other) => ({
      other,
      score:
        // Capped so the big award line-ups don't crowd out closer matches.
        Math.min(other.channels.filter((c) => own.has(channelKey(c))).length, 3) * 2 +
        (other.kind === list.kind ? 1 : 0) +
        // Award years always link to each other.
        (list.awards && other.awards ? 10 : 0) +
        (list.game && other.game?.name === list.game.name ? 3 : 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ other }) => other)
}

/** The page <title>. "Live" suits a line-up to watch, not a list of past winners. */
export function listTitle(list: CuratedList): string {
  const live = list.language === "en" && list.kind !== "awards" && !list.heading.endsWith(" Live")
  return `${list.heading}${live ? " Live" : ""} | StreamHuddle`
}

/** Streamer of the Year for every edition, newest first. */
export const streamersOfTheYear = awardYears.map(({ year, winners }) => ({
  year,
  slug: `streamer-awards-${year}-winners`,
  winner: winners.find((w) => w.category === "Streamer of the Year")?.winner ?? "",
}))

const IGDB_IMAGES = "https://images.igdb.com/igdb/image/upload"

/** 264x374 box art. */
export function gameCoverUrl(g: CuratedGame): string {
  return `${IGDB_IMAGES}/t_cover_big/${g.cover}.jpg`
}

/** Landscape key art, at most 1280px or 1920px wide. */
export function gameArtUrl(g: CuratedGame, size: "720p" | "1080p" = "720p"): string {
  return `${IGDB_IMAGES}/t_${size}/${g.art}.jpg`
}
