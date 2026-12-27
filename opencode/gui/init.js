const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");

const PET_SPECIES = ["cat", "fox", "owl"];
const PET_LABELS = { cat: "Cat", fox: "Fox", owl: "Owl" };
const PET_EMOJI = { cat: "🐱", fox: "🦊", owl: "🦉" };
const STAGE_NEXT = { baby: 5, young: 10, adult: 15, elder: null };
const STAGE_COLOR = { baby: "text-strong", young: "status-success", adult: "status-info", elder: "status-warning" };

const ABILITIES = {
  guard: { name: "Guard", rule: "a missed spin doesn't count toward escape" },
  jingle: { name: "Jingle", rule: "a triple deals 4x power" },
  fetch: { name: "Fetch", rule: "after a miss, spin all three reels again once" },
  snack: { name: "Snack", rule: "every missed spin gives +2 XP" },
  tease: { name: "Tease", rule: "one missed reel gets a second chance every spin" },
  mark: { name: "Mark", rule: "a single hit deals 2x power" },
  lucky: { name: "Lucky", rule: "a triple gives one extra spin before escape" },
  wild: { name: "Wild", rule: "the first reel is always a hit" },
};

const BOONS = {
  fury: { name: "Fury", rule: "two hits deal 3x power instead of 2x" },
  giant: { name: "Giant", rule: "a triple deals +1x power" },
  bounty: { name: "Bounty", rule: "fuses for +2 extra power" },
};

const RARITY = {
  common: { color: "text-weak", badge: "subtle", border: "border-weak" },
  rare: { color: "status-info", badge: "accent", border: "status-info" },
  epic: { color: "accent", badge: "accent", border: "accent" },
  mythic: { color: "status-warning", badge: "warning", border: "status-warning" },
};

const VERDICT_TEXT = {
  first: "FIRST CHARM",
  upgrade: "BETTER STATS",
  sidegrade: "MIXED STATS",
  downgrade: "WEAKER STATS",
  same: "SAME STATS",
};

const MEDALS = {
  clutch: "CLUTCH",
  flawless: "FLAWLESS",
  "one-spin": "ONE-SPIN KO",
  "triple-threat": "TRIPLE THREAT",
  overkill: "OVERKILL",
};

const BOSS_GLYPHS = {
  "The Sleepy Zombie": "🧟",
  "The Grumpy Mushroom": "🍄",
  "The Stone Hand": "✋",
  "The Watching Eye": "👁️",
  "The Blanket Ghost": "👻",
  "The Rattlebones": "🦴",
  "The Flame Skull": "💀",
  "The Hungry Plant": "🌿",
  "The Hedge Wizard": "🧙",
  "The Pocket Demon": "😈",
  "The Garden Snake": "🐍",
  "The Sleepy Ogre": "👹",
  "The Snow Golem": "❄️",
  "The Moss Troll": "🧌",
  "The Hearth Fire": "🔥",
  "The Bubble Wave": "🌊",
  "The Pebble Titan": "🪨",
  "The Violet Gazer": "🔮",
  "The Garden Dragon": "🐉",
  "The Bone King": "👑",
};

const STYLE_MARKS = {
  emoji: { heavy: "⚔", precise: "🗡", wild: "✦", blank: "·" },
  ascii: { heavy: "H", precise: "P", wild: "*", blank: "." },
};

const TRIGGER_RULES = [
  ["first reel hit", "WILD locked"],
  ["one miss rerolled", "TEASE saved a reel"],
  ["miss rerolled", "FETCH reroll"],
  ["single hit x2", "MARK ×2"],
  ["triple x4", "JINGLE ×4"],
  ["triple +1x", "GIANT +1x"],
  ["two hits x3", "FURY ×3"],
  ["miss didn't count", "GUARD didn't count"],
  ["+1 spin", "LUCKY +1 spin"],
  ["+2 XP", "SNACK +2 XP"],
];

function rarityOf(rarity) {
  return RARITY[rarity] || RARITY.common;
}

function abilityOf(id) {
  return ABILITIES[id] || { name: String(id || "Ability"), rule: "" };
}

function boonOf(id) {
  return BOONS[id] || { name: String(id || "Boon"), rule: "" };
}

function charmAbilitiesOf(charm) {
  if (charm.secondAbility !== null && charm.secondAbility !== undefined && charm.secondAbility !== charm.ability) {
    return [charm.ability, charm.secondAbility];
  }
  return [charm.ability];
}

function charmAbilityTextOf(charm) {
  return charmAbilitiesOf(charm).map((id) => abilityOf(id).name).join(" + ");
}

function charmBoonTextOf(charm) {
  return charm.boon === null || charm.boon === undefined ? "" : boonOf(charm.boon).name;
}

function abilityKeyOf(charm) {
  return charmAbilitiesOf(charm).slice().sort().join("|");
}

function signed(value) {
  return value > 0 ? `+${value}` : `${value}`;
}

function charmVerdictOf(drop, equipped) {
  if (equipped === null || equipped === undefined) return "first";
  const power = drop.power - equipped.power;
  const xp = drop.xp - equipped.xp;
  const luck = Math.round((drop.luck - equipped.luck) * 100);
  if (power === 0 && xp === 0 && luck === 0) return "same";
  if (power >= 0 && xp >= 0 && luck >= 0) return "upgrade";
  if (power <= 0 && xp <= 0 && luck <= 0) return "downgrade";
  return "sidegrade";
}

function charmChangeOf(drop, equipped) {
  const verdict = charmVerdictOf(drop, equipped);
  const deltas = [];
  if (equipped !== null && equipped !== undefined) {
    const power = drop.power - equipped.power;
    const xp = drop.xp - equipped.xp;
    const luck = Math.round((drop.luck - equipped.luck) * 100);
    if (power !== 0) deltas.push({ kind: "power", value: power, text: `${signed(power)} power` });
    if (xp !== 0) deltas.push({ kind: "xp", value: xp, text: `${signed(xp)} XP` });
    if (luck !== 0) deltas.push({ kind: "luck", value: luck, text: `${signed(luck)}% hit chance` });
  }
  const abilityChanged = equipped !== null && equipped !== undefined && abilityKeyOf(drop) !== abilityKeyOf(equipped);
  const boonChanged = equipped !== null && equipped !== undefined && drop.boon !== equipped.boon;
  return {
    verdict,
    label: VERDICT_TEXT[verdict],
    deltas,
    deltaText: deltas.map((delta) => delta.text).join(" · "),
    abilityChange: abilityChanged ? `NEW ABILITY · ${charmAbilityTextOf(drop)}` : null,
    boonChange: boonChanged ? (drop.boon === null ? "NO BOON" : `BOON · ${boonOf(drop.boon).name}`) : null,
  };
}

function verdictColor(verdict) {
  if (verdict === "upgrade") return "status-success";
  if (verdict === "first") return "status-warning";
  if (verdict === "sidegrade") return "status-info";
  return "text-weak";
}

function chanceText(chance) {
  if (!Number.isFinite(chance) || chance <= 0) return "0%";
  const percent = Math.min(100, chance * 100);
  if (percent < 0.1) return `${parseFloat(percent.toFixed(3))}%`;
  if (percent < 10) return `${parseFloat(percent.toFixed(2))}%`;
  return `${parseFloat(percent.toFixed(1))}%`;
}

function oneInText(chance) {
  if (!Number.isFinite(chance) || chance <= 0 || chance > 1) return "";
  const oneIn = Math.round(1 / chance).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `1 in ${oneIn}`;
}

function winPercentOf(chance) {
  if (!Number.isFinite(chance)) return 0;
  return Math.round(Math.min(1, Math.max(0, chance)) * 100);
}

function winToneOf(chance) {
  const percent = winPercentOf(chance);
  if (percent >= 75) return "status-success";
  if (percent >= 40) return "status-warning";
  return "status-danger";
}

function hitsLeftOf(hp, power) {
  if (!Number.isFinite(hp) || hp <= 0) return 0;
  return Math.ceil(hp / Math.max(1, power));
}

function hitsTextOf(state) {
  const hits = hitsLeftOf(state.boss.hp, state.pet.power);
  return hits === 1 ? "1 hit left · FINISH IT" : `${hits} hits left`;
}

function themeNameOf(cycle) {
  const names = ["", "Frosted", "Moonlit", "Ember", "Emerald"];
  return names[(Math.max(1, Math.floor(cycle)) - 1) % names.length] || "";
}

function bossDisplayNameOf(boss) {
  const theme = themeNameOf(boss.cycle);
  if (theme === "") return boss.name;
  return boss.name.startsWith("The ") ? `The ${theme} ${boss.name.slice(4)}` : `${theme} ${boss.name}`;
}

function bossGlyphOfName(name) {
  return BOSS_GLYPHS[name] || "👹";
}

function bossGlyphOf(boss) {
  return bossGlyphOfName(boss.name);
}

function petGlyphOf(state) {
  if (state.options && state.options.glyphs === "ascii") {
    return state.pet.species.slice(0, 1).toUpperCase();
  }
  return state.pet.glyph || PET_EMOJI[state.pet.species] || "🐾";
}

function petTitleOf(state) {
  const label = PET_LABELS[state.pet.species] || "Pet";
  return state.pet.name === "" ? label : `${state.pet.name} the ${label}`;
}

function petShortNameOf(state) {
  return state.pet.name === "" ? petTitleOf(state) : state.pet.name;
}

function evolveStatusTextOf(state) {
  const pet = state.pet;
  const next = STAGE_NEXT[pet.stage] === undefined ? null : STAGE_NEXT[pet.stage];
  if (pet.canEvolve) return "★ Evolve ready · +10% damage forever";
  if (pet.evolutions > 0) {
    const bonus = `+${Math.round(pet.evolutions * 10)}% damage`;
    return next === null
      ? `Evolve ${pet.evolutions} · finish the waiting charm first · ${bonus}`
      : `Evolve ${pet.evolutions} · next form at Lv.${next} · ${bonus}`;
  }
  if (pet.level >= 13) {
    return next === null
      ? "Evolve ready · finish the waiting charm first · +10% damage forever"
      : "Evolve at Lv.15 · +10% damage forever";
  }
  return "";
}

function momentTextOf(moment) {
  if (!moment) return "";
  if (moment.kind === "boss-down") {
    const head = moment.champion ? "CHAMPION DOWN" : moment.elite ? "ELITE DOWN" : "BOSS DOWN";
    const tail = moment.champion ? `Cycle ${moment.cycle + 1} begins` : `next: ${moment.nextBoss}`;
    return moment.mythic === null
      ? `${head} · ${moment.boss} · ${tail}`
      : `${head} · MYTHIC! ${moment.mythic} · ${tail}`;
  }
  return `BOSS ESCAPED · ${moment.boss} · ${moment.hpLeft} HP left · rematch +2 spins`;
}

function momentColor(moment) {
  if (!moment) return "text-base";
  if (moment.kind === "boss-down") return moment.elite || moment.mythic !== null ? "status-warning" : "status-success";
  return "status-warning";
}

function closeEscapeOf(state) {
  const moment = state.lastStrike && state.lastStrike.moment;
  if (!moment || moment.kind !== "escape") return false;
  return hitsLeftOf(moment.hpLeft, state.pet.power) <= 1;
}

function streakTextOf(record) {
  return record && record.streak >= 2 ? `WIN STREAK ×${record.streak}` : null;
}

function isStreakMilestone(streak) {
  return streak === 3 || streak === 5 || (streak >= 10 && streak % 5 === 0);
}

function queuedCountTextOf(count) {
  const full = count >= 8 ? " (full)" : "";
  return `${count} work turn${count === 1 ? "" : "s"} waiting${full}`;
}

function queuedHelpTextOf(count) {
  return `${queuedCountTextOf(count)} · equip or fuse the charm to play ${count === 1 ? "it" : "them"}`;
}

function triggerLabelsOf(note) {
  if (note === null || note === undefined || note.trim() === "") return [];
  const labels = [];
  for (const part of note.split(" · ")) {
    const text = part.trim();
    if (text === "") continue;
    const match = TRIGGER_RULES.find(([needle]) => text.includes(needle));
    if (match && !labels.includes(match[1])) labels.push(match[1]);
  }
  return labels;
}

function spinCountedOf(note) {
  const text = note || "";
  return !text.includes("miss didn't count") && !text.includes("+1 spin");
}

function spinHistoryOf(strike, ascii) {
  const limit = strike.spinLimit;
  let countedSoFar = 0;
  const rounds = Array.isArray(strike.rounds) ? strike.rounds : [];
  return rounds.map((round, index) => {
    const triggers = triggerLabelsOf(round.note);
    const hits = round.reels.filter(Boolean).length;
    const triple = hits === 3;
    const counted = spinCountedOf(round.note);
    if (counted) countedSoFar += 1;
    const spinsLeft = limit === undefined ? 0 : Math.max(0, limit - countedSoFar);
    const final = strike.warmUp !== true && limit !== undefined && counted && spinsLeft === 0;
    const jingle = triggers.includes("JINGLE ×4");
    const giant = triggers.includes("GIANT +1x");
    const jackpot = triple && (jingle || giant);
    return {
      spin: index + 1,
      reels: Array.isArray(round.reels) ? round.reels : [],
      hit: hits > 0,
      damage: round.damage,
      triple,
      jackpot,
      jackpotPower: jackpot ? (jingle && giant ? 5 : 4) : 0,
      triggers,
      counted,
      spinsLeft,
      final,
      hp: round.hp,
      hpMax: strike.bossMaxHp || Math.max(1, round.hp),
    };
  });
}

function roundNotesTextOf(rounds) {
  const counts = new Map();
  for (const round of rounds || []) {
    const note = round.note && round.note.trim ? round.note.trim() : "";
    if (note === "") continue;
    counts.set(note, (counts.get(note) || 0) + 1);
  }
  if (counts.size === 0) return null;
  return [...counts.entries()].map(([note, count]) => (count > 1 ? `${note} ×${count}` : note)).join(" · ");
}

function fightSummaryOf(strike) {
  const spins = strike.rounds && strike.rounds.length > 0 ? strike.rounds.length : strike.rolls;
  return `${spins} spin${spins === 1 ? "" : "s"} · ${strike.damage} dmg`;
}

function fightHighlightsOf(strike) {
  const highlights = [];
  if (strike.warmUp && strike.killed) highlights.push({ kind: "warm-up", text: "WARM-UP CLEAR" });
  if (strike.evolved && strike.form !== null) highlights.push({ kind: "form", text: `NEW FORM · ${String(strike.form).toUpperCase()}` });
  const rounds = strike.rounds || [];
  let jackpots = 0;
  let top = 0;
  let triples = 0;
  for (const round of rounds) {
    const hits = round.reels.filter(Boolean).length;
    if (hits === 3) {
      triples += 1;
      const note = round.note || "";
      const jingle = note.includes("triple x4");
      const giant = note.includes("triple +1x");
      if (jingle || giant) {
        jackpots += 1;
        top = Math.max(top, jingle && giant ? 5 : 4);
      }
    }
  }
  if (jackpots > 0) highlights.push({ kind: "jackpot", text: jackpots > 1 ? `✦ JACKPOT! ${top}x POWER · ${jackpots} JACKPOTS ✦` : `✦ JACKPOT! ${top}x POWER ✦` });
  else if (triples > 0) highlights.push({ kind: "triple", text: triples > 1 ? `✦✦✦ TRIPLE! ×${triples} ✦✦✦` : "✦✦✦ TRIPLE! ✦✦✦" });
  for (const medal of strike.medals || []) highlights.push({ kind: "medal", text: MEDALS[medal] || String(medal).toUpperCase() });
  return highlights;
}

function reelMarks(ascii) {
  return ascii ? STYLE_MARKS.ascii : STYLE_MARKS.emoji;
}

function reelFaces(ascii) {
  const marks = reelMarks(ascii);
  return [marks.heavy, marks.precise, marks.wild, marks.blank];
}

function rollingFace(ascii, frame, index) {
  const faces = reelFaces(ascii);
  const offset = Math.max(0, Math.floor(frame)) + index * 2;
  return faces[offset % faces.length];
}

function reelMark(style, ascii) {
  const marks = reelMarks(ascii);
  return marks[style] || marks.wild;
}

function reelText(reels, style, ascii) {
  const marks = reelMarks(ascii);
  const mark = reelMark(style, ascii);
  return `[${reels.map((hit) => (hit ? mark : marks.blank)).join(ascii ? "|" : "│")}]`;
}

function isTriple(reels) {
  return reels && reels.length === 3 && reels.every(Boolean);
}

function pluginSetup(ctx) {
  const Layout = ctx.GetService("Layout");
  const Server = ctx.GetService("Server");
  const Toast = ctx.GetService("Toast");
  const System = ctx.GetService("System");
  const Dialog = ctx.GetService("Dialog");
  const Popover = ctx.GetService("Popover");
  const App = ctx.GetService("App");

  const changed = ctx.CreateSignal();
  let disposed = false;
  let stateRef = null;
  let lastStateJson = "";
  let lastError = null;
  let loading = true;
  let refreshRun = null;
  let refreshQueued = null;
  let lastSerial = -1;
  let playback = null;
  let playbackToken = 0;
  let bandPulse = false;
  let bandPulseToken = 0;
  let pillPulseOn = false;
  let pillPulseToken = 0;
  let evolveFx = null;
  let evolveFxToken = 0;
  let panelMounted = false;
  let equipOpen = false;
  let playtestInfo = null;
  let playtestInfoError = null;
  let playtestInfoLoading = false;
  let playtestBusy = false;
  let playtestOpen = true;
  let slotHandle = null;
  let panelHandle = null;
  let pillHandle = null;
  let pollHandle = null;

  function asciiMode() {
    return Boolean(stateRef && stateRef.options && stateRef.options.glyphs === "ascii");
  }

  function reducedMotion() {
    try {
      return Boolean(App && App.ReducedMotion && App.ReducedMotion());
    } catch {
      return false;
    }
  }

  function notifyChanged() {
    changed.Fire();
    for (const handle of [slotHandle, panelHandle, pillHandle]) {
      if (handle && typeof handle.Refresh === "function") {
        try {
          handle.Refresh();
        } catch {
          // A reloading window can withdraw a contribution mid-refresh.
        }
      }
    }
  }

  function pulseBand() {
    if (reducedMotion()) return;
    const token = ++bandPulseToken;
    bandPulse = true;
    notifyChanged();
    task.spawn(async () => {
      await task.wait(SPIN_TIMING.bandPulse);
      if (disposed || token !== bandPulseToken) return;
      bandPulse = false;
      notifyChanged();
    });
  }

  function pulsePill() {
    if (reducedMotion()) return;
    const token = ++pillPulseToken;
    pillPulseOn = true;
    notifyChanged();
    task.spawn(async () => {
      for (let step = 0; step < 6; step += 1) {
        await task.wait(SPIN_TIMING.pillPulse);
        if (disposed || token !== pillPulseToken) return;
        pillPulseOn = false;
        notifyChanged();
        await task.wait(SPIN_TIMING.pillPulse);
        if (disposed || token !== pillPulseToken) return;
        pillPulseOn = true;
        notifyChanged();
      }
      if (disposed || token !== pillPulseToken) return;
      pillPulseOn = false;
      notifyChanged();
    });
  }

  function startEvolveFx() {
    if (reducedMotion()) return;
    const token = ++evolveFxToken;
    evolveFx = { frame: 0 };
    notifyChanged();
    task.spawn(async () => {
      for (let frame = 1; frame <= 4; frame += 1) {
        await task.wait(SPIN_TIMING.evolveFrame);
        if (disposed || token !== evolveFxToken) return;
        evolveFx = { frame };
        notifyChanged();
      }
      await task.wait(SPIN_TIMING.evolveFrame);
      if (disposed || token !== evolveFxToken) return;
      evolveFx = null;
      notifyChanged();
    });
  }

  function closePill() {
    try {
      if (Popover && Popover.Close) Popover.Close();
    } catch {
      // The pill can already be closed.
    }
  }

  async function rpc(method, input) {
    const response = await Server.RpcAsync("side-quest", method, input || {});
    if (!response || !response.ok) {
      throw new Error((response && (response.error || response.text)) || `Server answered ${response ? response.status : 0}`);
    }
    return response.json.output;
  }

  async function callAction(method, input) {
    try {
      const result = await rpc(method, input);
      await refreshNow();
      return result;
    } catch (err) {
      Toast.Error("Side Quest", err && err.message ? err.message : String(err));
      return null;
    }
  }

  async function playtestRpc(method, input) {
    const response = await Server.RpcAsync("side-quest-playtest", method, input || {});
    if (!response || !response.ok) {
      throw new Error((response && (response.error || response.text)) || `Server answered ${response ? response.status : 0}`);
    }
    return response.json.output;
  }

  function loadPlaytestInfo() {
    if (playtestInfo !== null || playtestInfoLoading || playtestInfoError !== null) return;
    playtestInfoLoading = true;
    void playtestRpc("info", {})
      .then((info) => {
        playtestInfo = info;
        playtestInfoLoading = false;
        playtestInfoError = null;
        notifyChanged();
      })
      .catch((err) => {
        playtestInfoLoading = false;
        playtestInfoError = err && err.message ? err.message : String(err);
        notifyChanged();
      });
  }

  async function runPlaytestAction(method, input) {
    if (playtestBusy) return;
    playtestBusy = true;
    notifyChanged();
    try {
      await playtestRpc(method, input || {});
      await refreshNow();
    } catch (err) {
      Toast.Error("Side Quest", err && err.message ? err.message : String(err));
    } finally {
      playtestBusy = false;
      notifyChanged();
    }
  }

  async function promptName() {
    try {
      const answered = await Dialog.PromptAsync({
        title: "Name your pet",
        body: "Pick a short name. You can rename anytime with /pets name Mochi.",
        initial: stateRef ? stateRef.pet.name : "",
        placeholder: "Mochi",
        confirmLabel: "Name it",
      });
      if (answered === null || answered === undefined) return;
      const name = String(answered).trim();
      if (name === "") return;
      await callAction("name", { name });
    } catch (err) {
      Toast.Error("Side Quest", err && err.message ? err.message : "Could not name the pet");
    }
  }

  async function evolveAction() {
    const current = stateRef;
    if (current && !current.pet.canEvolve) {
      Toast.Info(
        "Side Quest",
        current.drop !== null ? "Equip or fuse the waiting charm first" : "You can Evolve at Elder Lv.15",
      );
      return;
    }
    const result = await callAction("evolve");
    if (result === null) return;
    const next = stateRef;
    const percent = next ? Math.round(next.pet.evolutions * 10) : 0;
    Toast.Success("Side Quest", next ? `★ Evolved · back to Lv.1 Baby · Star ${next.pet.evolutions} · +${percent}% damage` : "Evolved");
  }

  async function runDuel(code) {
    try {
      const reply = await rpc("duel", { code });
      if (!reply || !reply.ok) {
        Toast.Info("Side Quest", (reply && reply.text) || "Could not run the duel");
        return;
      }
      const copy = reply.link || reply.code || reply.text;
      if (copy) System.CopyText(String(copy));
      Toast.Success("Side Quest", reply.link ? `Duel link copied · ${reply.summary}` : "Duel code copied");
    } catch (err) {
      Toast.Error("Side Quest", err && err.message ? err.message : "Could not run the duel");
    }
  }

  async function handlePetsCommand(input) {
    const words = String(input || "").trim().split(/\s+/).filter(Boolean);
    const verb = (words[0] || "").toLowerCase();
    const word = (words[1] || "").toLowerCase();
    const rest = words.slice(1).join(" ").trim();

    if (verb === "") {
      Layout.TogglePanel("pets");
      return;
    }
    if (verb === "duel") {
      await runDuel(rest);
      return;
    }
    if (verb === "equip" || verb === "fuse" || verb === "redraw") {
      await callAction(verb);
      return;
    }
    if (verb === "evolve") {
      await evolveAction();
      return;
    }
    if (verb === "pet") {
      const species = PET_SPECIES.find((name) => name === word);
      if (!species) {
        Toast.Info("Side Quest", "Pick cat, fox or owl");
        return;
      }
      await callAction("pet", { species });
      return;
    }
    if (verb === "name") {
      if (rest === "") {
        Toast.Info("Side Quest", "Name your pet: /pets name <name>");
        return;
      }
      await callAction("name", { name: rest });
      return;
    }
    Toast.Info("Side Quest", "Try /pets, /pets equip, /pets fuse, /pets redraw, /pets evolve, /pets pet cat, /pets name Mochi or /pets duel");
  }

  async function handleCardCommand(input) {
    const args = String(input || "").toLowerCase();
    const footerOnly = args.includes("--footer");
    const linkOnly = args.includes("--link");
    try {
      const card = await rpc("card", {});
      const text = linkOnly ? card.link || card.card : footerOnly ? card.footer : card.card;
      System.CopyText(String(text));
      Toast.Success("Side Quest", linkOnly ? "Link copied" : footerOnly ? "Footer copied" : "Card copied");
    } catch (err) {
      Toast.Error("Side Quest", err && err.message ? err.message : "Could not copy the card");
    }
  }

  const REEL_FRAME_STEP = 0.05;
  const SPIN_TIMING = {
    intro: 0.42,
    normal: {
      roll: 0.3,
      firstStop: 0.04,
      stopGap: 0.08,
      thirdGap: 0.09,
      twoHitPause: 0.12,
      twoMissRush: -0.04,
      impact: 0.07,
      triggerGap: 0.06,
      hold: 0.46,
    },
    last: {
      roll: 0.68,
      firstStop: 0.06,
      stopGap: 0.14,
      thirdGap: 0.17,
      twoHitPause: 0.14,
      twoMissRush: -0.05,
      finalPause: 0.2,
      impact: 0.1,
      triggerGap: 0.07,
      hold: 0.92,
    },
    jackpotStep: 0.045,
    lootDelay: 0.32,
    shimmerTime: 1.05,
    bandPulse: 0.55,
    pillPulse: 0.18,
    evolveFrame: 0.11,
  };

  function basePlayback(serial, overrides) {
    return Object.assign(
      {
        serial,
        index: 0,
        phase: "done",
        revealed: 3,
        frame: 0,
        popped: -1,
        triggersShown: 0,
        shake: 0,
        burst: false,
        lootReady: true,
        lootShimmer: false,
        done: true,
      },
      overrides || {},
    );
  }

  function finishPlayback(strike, serial) {
    playbackToken += 1;
    const lines = spinHistoryOf(strike, asciiMode());
    const last = lines.length > 0 ? lines[lines.length - 1] : null;
    playback = basePlayback(serial, {
      index: Math.max(0, lines.length - 1),
      phase: "done",
      revealed: 3,
      triggersShown: last ? last.triggers.length : 0,
      lootReady: true,
      lootShimmer: false,
      done: true,
    });
    notifyChanged();
    pulseBand();
    if (stateRef && (stateRef.drop !== null || stateRef.pet.canEvolve)) pulsePill();
  }

  function startPlayback(strike, serial) {
    const token = ++playbackToken;
    const lines = spinHistoryOf(strike, asciiMode());
    if (lines.length === 0 || reducedMotion()) {
      const last = lines.length > 0 ? lines[lines.length - 1] : null;
      playback = basePlayback(serial, {
        index: Math.max(0, lines.length - 1),
        phase: "done",
        revealed: 3,
        triggersShown: last ? last.triggers.length : 0,
        done: true,
        lootReady: true,
      });
      notifyChanged();
      return;
    }

    const withIntro = panelMounted;
    const hasDrop = Boolean(stateRef && stateRef.drop);
    playback = basePlayback(serial, {
      phase: withIntro ? "intro" : "rolling",
      revealed: 0,
      triggersShown: 0,
      lootReady: !hasDrop,
      done: false,
    });
    notifyChanged();

    task.spawn(async () => {
      if (withIntro) {
        await task.wait(SPIN_TIMING.intro);
        if (token !== playbackToken) return;
      }

      for (let index = 0; index < lines.length; index += 1) {
        if (token !== playbackToken) return;
        const last = index === lines.length - 1;
        const timing = last ? SPIN_TIMING.last : SPIN_TIMING.normal;
        const line = lines[index];
        const frameCount = Math.max(1, Math.round(timing.roll / REEL_FRAME_STEP));
        const spinning = {
          index,
          phase: "rolling",
          revealed: 0,
          frame: 0,
          popped: -1,
          triggersShown: 0,
          shake: 0,
          burst: false,
          lootReady: false,
          lootShimmer: false,
          done: false,
        };
        playback = basePlayback(serial, spinning);
        notifyChanged();

        for (let frame = 1; frame <= frameCount; frame += 1) {
          await task.wait(REEL_FRAME_STEP);
          if (token !== playbackToken) return;
          playback = basePlayback(serial, Object.assign({}, spinning, { frame }));
          notifyChanged();
        }

        await task.wait(timing.firstStop);
        if (token !== playbackToken) return;
        playback = basePlayback(serial, Object.assign({}, spinning, { phase: "settling", revealed: 1, frame: frameCount, popped: 0 }));
        notifyChanged();

        await task.wait(timing.stopGap);
        if (token !== playbackToken) return;
        playback = basePlayback(serial, Object.assign({}, spinning, { phase: "settling", revealed: 2, frame: frameCount, popped: 1 }));
        notifyChanged();

        const reels = Array.isArray(line.reels) ? line.reels : [];
        const twoHits = Boolean(reels[0] && reels[1]);
        const twoMisses = !reels[0] && !reels[1];
        const thirdDelay = Math.max(
          0.04,
          timing.thirdGap + (twoHits ? timing.twoHitPause : twoMisses ? timing.twoMissRush : 0) + (last ? timing.finalPause : 0),
        );
        if (last) {
          playback = basePlayback(serial, Object.assign({}, spinning, { phase: "suspense", revealed: 2, frame: frameCount, popped: 1 }));
          notifyChanged();
        }
        await task.wait(thirdDelay);
        if (token !== playbackToken) return;

        const impact = {
          index,
          phase: "impact",
          revealed: 3,
          frame: frameCount,
          popped: 2,
          triggersShown: 0,
          shake: 0,
          burst: false,
          lootReady: false,
          lootShimmer: false,
          done: false,
        };
        playback = basePlayback(serial, impact);
        notifyChanged();
        await task.wait(timing.impact);
        if (token !== playbackToken) return;

        if (line.jackpot) {
          const burst = {
            index,
            phase: "jackpot",
            revealed: 3,
            frame: frameCount,
            popped: -1,
            triggersShown: 0,
            shake: 0,
            burst: true,
            lootReady: false,
            lootShimmer: false,
            done: false,
          };
          playback = basePlayback(serial, burst);
          notifyChanged();
          for (const shake of [2, -2, 1, 0]) {
            await task.wait(SPIN_TIMING.jackpotStep);
            if (token !== playbackToken) return;
            playback = basePlayback(serial, Object.assign({}, burst, { shake }));
            notifyChanged();
          }
        }

        if (line.triggers.length > 0) {
          for (let shown = 1; shown <= line.triggers.length; shown += 1) {
            await task.wait(timing.triggerGap);
            if (token !== playbackToken) return;
            playback = basePlayback(serial, Object.assign({}, playback, { triggersShown: shown, popped: -1, lootReady: false, done: false }));
            notifyChanged();
          }
        } else {
          await task.wait(timing.triggerGap);
          if (token !== playbackToken) return;
          playback = basePlayback(serial, Object.assign({}, playback, { popped: -1, lootReady: false, done: false }));
          notifyChanged();
        }

        await task.wait(timing.hold);
        if (token !== playbackToken) return;
      }

      if (token !== playbackToken) return;
      const finalLine = lines[lines.length - 1];
      playback = basePlayback(serial, {
        index: lines.length - 1,
        phase: "done",
        revealed: 3,
        triggersShown: finalLine.triggers.length,
        popped: -1,
        lootReady: !hasDrop,
        done: true,
      });
      notifyChanged();
      pulseBand();
      if (stateRef && stateRef.drop === null && stateRef.pet.canEvolve) pulsePill();

      if (hasDrop) {
        await task.wait(SPIN_TIMING.lootDelay);
        if (token !== playbackToken) return;
        const mythic = Boolean(stateRef && stateRef.drop && stateRef.drop.rarity === "mythic");
        const shimmer = mythic && !reducedMotion();
        playback = basePlayback(serial, Object.assign({}, playback, { lootReady: true, lootShimmer: shimmer }));
        notifyChanged();
        if (stateRef && stateRef.drop !== null) pulsePill();
        if (shimmer) {
          const shimmerToken = token;
          task.spawn(async () => {
            await task.wait(SPIN_TIMING.shimmerTime);
            if (disposed || shimmerToken !== playbackToken) return;
            if (!playback) return;
            playback = Object.assign({}, playback, { lootShimmer: false });
            notifyChanged();
          });
        }
      }
    });
  }

  async function refreshOnce() {
    let dirty = false;
    try {
      const next = await rpc("getState", {});
      const json = JSON.stringify(next);
      if (json !== lastStateJson) {
        const previous = stateRef;
        lastStateJson = json;
        stateRef = next;
        dirty = true;
        if (next && next.playtest) loadPlaytestInfo();
        const strike = next ? next.lastStrike : null;
        const newStrike = Boolean(strike && next.strikeSerial !== lastSerial);
        if (previous && next && previous.pet && next.pet && next.pet.evolutions > previous.pet.evolutions) {
          startEvolveFx();
        }
        if (previous && next && !newStrike) {
          const wasReady = previous.drop !== null || (previous.pet && previous.pet.canEvolve);
          const nowReady = next.drop !== null || (next.pet && next.pet.canEvolve);
          if (!wasReady && nowReady) pulsePill();
        }
        if (newStrike) {
          lastSerial = next.strikeSerial;
          startPlayback(strike, next.strikeSerial);
        }
      }
      if (loading) {
        loading = false;
        dirty = true;
      }
      if (lastError !== null) {
        lastError = null;
        dirty = true;
      }
    } catch (err) {
      const message = err && err.message ? err.message : String(err);
      if (lastError !== message) {
        lastError = message;
        dirty = true;
      }
      if (loading) {
        loading = false;
        dirty = true;
      }
    }
    if (dirty) notifyChanged();
  }

  function refreshNow() {
    if (disposed) return Promise.resolve();
    if (refreshRun) {
      if (!refreshQueued) {
        refreshQueued = refreshRun.then(() => {
          refreshQueued = null;
          return refreshNow();
        });
      }
      return refreshQueued;
    }
    refreshRun = refreshOnce().finally(() => {
      refreshRun = null;
    });
    return refreshRun;
  }

  // UI helpers -------------------------------------------------------------

  function text(value, props) {
    return ui.text(String(value), props || {});
  }

  function badge(value, variant, props) {
    return ui.badge(Object.assign({ text: String(value), variant: variant || "neutral" }, props || {}));
  }

  function button(label, onPress, props) {
    return ui.button(Object.assign({ text: label, size: "small", variant: "outline", onPress }, props || {}));
  }

  function row(children, props) {
    const items = children.filter(Boolean);
    if (items.length === 0) return null;
    return ui.row(Object.assign({ gap: 6, align: "center", wrap: true }, props || {}), items);
  }

  function col(children, props) {
    const items = children.filter(Boolean);
    return ui.col(Object.assign({ gap: 6, w: "full" }, props || {}), items);
  }

  function card(children, props) {
    const items = children.filter(Boolean);
    return ui.frame(
      Object.assign(
        {
          direction: "col",
          w: "full",
          gap: 6,
          pad: 10,
          fill: "surface-1",
          border: "border-weak",
          borderWidth: 1,
          radius: 10,
        },
        props || {},
      ),
      items,
    );
  }

  function cycleLadder(boss) {
    const position = ((Math.max(1, boss.depth) - 1) % 20) + 1;
    const pips = [];
    for (let spot = 1; spot <= 20; spot += 1) {
      const elite = spot % 5 === 0 && spot !== 20;
      const champion = spot === 20;
      const done = spot < position;
      const now = spot === position;
      const help = `Boss ${spot}${elite ? " · elite" : champion ? " · champion" : ""}${done ? " · cleared" : now ? " · current" : ""}`;
      pips.push(
        ui.box({
          key: `pip-${spot}`,
          w: 5,
          h: champion ? 7 : elite ? 6 : 4,
          minW: 3,
          grow: 1,
          maxW: 8,
          radius: 3,
          fill: done || now ? "accent" : champion ? "status-warning" : "surface-3",
          opacity: done ? 0.55 : 1,
          help,
        }),
      );
    }
    return ui.row({ w: "full", gap: 2, align: "center", grow: 1 }, pips);
  }

  function actorGlyph(pet, ascii) {
    if (ascii) return String(pet.species || "p").slice(0, 1).toUpperCase() || "P";
    return pet.glyph || PET_EMOJI[pet.species] || "🐾";
  }

  function petSpriteSrc(pet) {
    const species = PET_SPECIES.includes(pet.species) ? pet.species : "fox";
    const stage = ["baby", "young", "adult", "elder"].includes(pet.stage) ? pet.stage : "baby";
    return `sprites/${species}-${stage}.svg`;
  }

  function bossSpriteSrc(depth) {
    const safe = Number.isFinite(depth) ? Math.max(1, Math.floor(depth)) : 1;
    const index = ((safe - 1) % 20) + 1;
    return `sprites/boss-${String(index).padStart(2, "0")}.svg`;
  }

  function spriteNode(src, size, key, label, fallbackGlyph, extra) {
    const props = Object.assign(
      {
        key,
        src,
        w: size,
        h: size,
        fit: "contain",
        label,
      },
      extra || {},
    );
    return ui.image(props, [text(fallbackGlyph, { size: Math.max(10, Math.round(size * 0.72)), weight: "bold" })]);
  }

  function petArtNode(pet, ascii, size, key, label) {
    if (ascii) {
      return text(actorGlyph(pet, true), { key, size: Math.max(11, Math.round(size * 0.62)), weight: "bold" });
    }
    return spriteNode(petSpriteSrc(pet), size, key, label, actorGlyph(pet, false));
  }

  function bossArtNode(depth, name, ascii, size, key, label) {
    if (ascii) {
      return text("B", { key, size: Math.max(11, Math.round(size * 0.62)), weight: "bold" });
    }
    return spriteNode(bossSpriteSrc(depth), size, key, label, bossGlyphOfName(name));
  }

  function stagePlaybackText(phase, line) {
    if (phase === "settling") return "Locking reels…";
    if (phase === "suspense") return "Final reel…";
    if (phase === "impact" || phase === "jackpot") return line && line.hit ? "Reels locked!" : "Reels locked…";
    return "Spinning…";
  }

  function stagePetReaction(line, phase, playbackState) {
    if (phase === "rolling") {
      const frame = playbackState ? playbackState.frame || 0 : 0;
      return { dy: frame % 2 === 0 ? 0 : -1, dx: 0, scale: 1, opacity: 1, rotate: 0, sparkle: false };
    }
    if (phase === "impact" || phase === "jackpot") {
      if (line.triple) return { dy: -4, dx: 0, scale: 1.15, opacity: 1, rotate: 0, sparkle: true };
      if (line.hit) return { dy: -5, dx: 0, scale: 1.08, opacity: 1, rotate: 0, sparkle: false };
      return { dy: 2, dx: 0, scale: 0.96, opacity: 0.62, rotate: 3, sparkle: false };
    }
    return { dy: 0, dx: 0, scale: 1, opacity: 1, rotate: 0, sparkle: false };
  }

  function stageBossReaction(line, phase, playbackState, lowHp) {
    if (phase !== "impact" && phase !== "jackpot") {
      return { dx: 0, dy: 0, rotate: 0, scale: 1, opacity: 1, sweat: false };
    }
    if (line.hp <= 0) {
      return { dx: 0, dy: 2, rotate: 8, scale: 0.94, opacity: 0.58, sweat: false };
    }
    if (line.hit) {
      const shake = playbackState && playbackState.shake ? playbackState.shake : 0;
      return { dx: shake !== 0 ? shake : lowHp ? 3 : 2, dy: lowHp ? 1 : -1, rotate: lowHp ? -7 : -4, scale: 0.97, opacity: 1, sweat: lowHp };
    }
    return { dx: 0, dy: 1, rotate: 0, scale: 0.96, opacity: 0.72, sweat: false };
  }

  function stageReelRow(line, playbackState, ascii, style) {
    const marks = reelMarks(ascii);
    const mark = reelMark(style, ascii);
    const revealed = Math.max(0, Math.min(3, playbackState ? playbackState.revealed : 3));
    const frame = playbackState ? playbackState.frame : 0;
    const popped = playbackState ? playbackState.popped : -1;
    const boxes = [0, 1, 2].map((index) => {
      const settled = revealed > index;
      const poppedNow = settled && popped === index;

      if (!settled) {
        return ui.box(
          {
            key: `reel-${index}`,
            w: 26,
            h: 32,
            center: true,
            fill: "surface-2",
            border: "accent",
            borderWidth: 1,
            radius: 6,
            scale: 1,
            bounce: true,
          },
          [text(rollingFace(ascii, frame, index), { size: 16, weight: "bold", color: "status-warning" })],
        );
      }

      const hit = Boolean(line.reels && line.reels[index]);
      return ui.box(
        {
          key: `reel-${index}`,
          w: 26,
          h: 32,
          center: true,
          fill: poppedNow ? "surface-3" : "surface-2",
          border: hit ? "status-warning" : "border-weak",
          borderWidth: 1,
          radius: 6,
          scale: poppedNow ? 1.14 : 1,
          bounce: true,
        },
        [text(hit ? mark : marks.blank, { size: 16, weight: "bold", color: hit ? "status-warning" : "text-weaker" })],
      );
    });
    return ui.row({ gap: 4, align: "center" }, boxes);
  }

  function stageFrame(state, strike, line, lines, playbackState, ascii) {
    const total = lines.length;
    const phase = playbackState ? playbackState.phase : "done";
    const playing = Boolean(playbackState && playbackState.done === false);
    const revealed = playbackState ? playbackState.revealed : 3;
    const settled = revealed >= 3;
    const impact = phase === "impact" || phase === "jackpot";
    const kill = line.hp <= 0;
    const hitsLeft = hitsLeftOf(line.hp, state.pet.power);
    const lowHp = line.hp > 0 && hitsLeft <= 1;
    const triggersShown = settled ? (playing ? playbackState.triggersShown || 0 : line.triggers.length) : 0;
    const shake = phase === "jackpot" && playbackState && playbackState.shake ? playbackState.shake : 0;

    const pips = lines.map((entry, index) => {
      const spot = index + 1;
      const active = spot <= line.spin;
      const free = entry.counted === false;
      const current = spot === line.spin;
      const pulseCurrent = current && active && !free && playing && !reducedMotion();

      return ui.box({
        key: `spin-pip-${spot}`,
        w: current ? 12 : 8,
        h: 3,
        radius: 2,
        fill: active ? (free ? "status-info" : "accent") : "surface-3",
        opacity: spot < line.spin ? 0.45 : 1,
        scale: current && playing ? 1.12 : 1,
        bounce: true,
        loop: pulseCurrent ? "blink:0.9:0.55" : undefined,
      });
    });

    const resultBits = [];
    if (!settled) {
      resultBits.push(text(`Spin ${line.spin} of ${total}`, { size: 12, color: "text-weak" }));
    } else {
      resultBits.push(
        text(line.hit ? `HIT ${line.damage}` : "MISS", {
          size: phase === "jackpot" && line.jackpotPower >= 5 ? 18 : 16,
          weight: "bold",
          color: line.hit ? "text-strong" : "text-weak",
        }),
      );
      if (!line.counted) resultBits.push(badge("FREE SPIN", "accent", { key: "result-free-spin" }));
      if (line.triple && !line.jackpot) resultBits.push(badge("TRIPLE!", "warning", { key: "result-triple" }));
      if (line.jackpot) resultBits.push(badge(`JACKPOT! ${line.jackpotPower}x POWER`, "warning", { key: "result-jackpot" }));
    }

    const visibleTriggers = line.triggers.slice(0, triggersShown);
    const animateChips = playing && !reducedMotion();
    const triggers = settled && visibleTriggers.length > 0
      ? ui.row(
          { key: "stage-triggers", gap: 4, align: "center", wrap: true },
          visibleTriggers.map((trigger, index) =>
            ui.box(
              {
                key: `trigger-pop-${index}`,
                enter: animateChips ? "fade scale" : undefined,
                bounce: true,
              },
              [badge(trigger, "accent", { key: `trigger-${index}` })],
            ),
          ),
        )
      : null;

    const bossName = strike.bossName || state.boss.name;
    const bossDepth = Number.isFinite(strike.bossDepth) ? strike.bossDepth : state.boss.depth;
    const bossReaction = stageBossReaction(line, phase, playbackState, lowHp);
    const bossAvatar = ui.box(
      {
        key: "boss-reaction",
        center: true,
        offset: { x: bossReaction.dx, y: bossReaction.dy },
        rotate: bossReaction.rotate,
        scale: bossReaction.scale,
        opacity: bossReaction.opacity,
        bounce: true,
      },
      [bossArtNode(bossDepth, bossName, ascii, 24, "stage-boss", bossName)],
    );
    const sweat = bossReaction.sweat ? text(ascii ? "!" : "💧", { key: "boss-sweat", size: 10, color: "status-info" }) : null;
    const hpPop = impact ? (line.hit ? 1.1 : 0.98) : 1;
    const hpMeter = ui.box(
      { key: "hp-pulse", scale: hpPop, bounce: true },
      [
        row([
          ui.progressBar({ key: "stage-hp-bar", value: line.hp, max: line.hpMax, tone: kill ? "warning" : "danger", height: 5, w: 84 }),
          text(`${line.hp}/${line.hpMax} HP`, { size: 10, color: kill ? "status-warning" : "text-weak" }),
        ], { gap: 4 }),
      ],
    );
    const ruler = ui.row({ gap: 4, align: "center", wrap: true }, [bossAvatar, sweat, hpMeter].filter(Boolean));

    const petReaction = stagePetReaction(line, phase, playbackState);
    const petAvatar = ui.box(
      {
        key: "stage-pet",
        w: 36,
        h: 36,
        center: true,
        fill: "surface-2",
        border: petReaction.sparkle ? "status-warning" : "border-weak",
        borderWidth: 1,
        radius: 8,
        offset: { x: petReaction.dx, y: petReaction.dy },
        rotate: petReaction.rotate,
        scale: petReaction.scale,
        opacity: petReaction.opacity,
        bounce: true,
      },
      [petArtNode(state.pet, ascii, 28, "stage-pet-art", petTitleOf(state))],
    );
    const petNode = ui.row({ key: "stage-pet-wrap", gap: 1, align: "center" }, [
      petAvatar,
      petReaction.sparkle ? text("✦", { key: "pet-sparkle", size: 12, weight: "bold", color: "status-warning" }) : null,
    ].filter(Boolean));

    const resultScale = phase === "impact"
      ? (line.jackpot ? 1.12 : 1.06)
      : phase === "jackpot"
        ? (line.jackpotPower >= 5 ? 1.36 : 1.22)
        : 1;
    const resultRow = row(resultBits, { gap: 4 });
    const result = settled
      ? ui.box({ key: "result-pop", scale: resultScale, bounce: true }, [resultRow])
      : resultRow;

    const showBurst = settled && line.jackpot && (phase === "jackpot" || phase === "done");
    const burst = showBurst
      ? ui.row(
          { key: "jackpot-burst", gap: 2, align: "center" },
          Array.from({ length: line.jackpotPower >= 5 ? 7 : 5 }, (_, index) =>
            text("✦", {
              key: `jackpot-star-${index}`,
              size: index % 2 === 0 ? (line.jackpotPower >= 5 ? 16 : 13) : (line.jackpotPower >= 5 ? 12 : 10),
              color: "status-warning",
              opacity: phase === "done" ? 0.8 : 1,
              offset: { x: 0, y: index % 2 === 0 ? (phase === "jackpot" ? -2 : -1) : 0 },
            }),
          ),
        )
      : null;

    const gold = line.final || line.triple || line.jackpot;
    const flash = phase === "impact" && (kill || line.jackpot);
    const frameFill = (line.jackpot && (phase === "jackpot" || phase === "done")) || flash ? "status-warning-bg" : "surface-2";
    const frameOffset = shake !== 0 ? { x: shake * 2, y: 0 } : undefined;

    return ui.frame(
      {
        key: "stage-frame",
        direction: "col",
        w: "full",
        gap: 6,
        pad: 8,
        fill: frameFill,
        border: gold || (impact && kill) ? "status-warning" : "border-weak",
        borderWidth: 1,
        radius: 8,
        outline: playing && (phase === "impact" || phase === "jackpot") && line.jackpot ? "status-warning" : undefined,
        outlineWidth: playing && (phase === "impact" || phase === "jackpot") && line.jackpot ? 1 : undefined,
        offset: frameOffset,
        bounce: true,
      },
      [
        row(
          [
            ui.row({ gap: 3, align: "center" }, pips),
            line.final ? badge("FINAL SPIN", "warning", { key: "final-spin-badge" }) : null,
            line.hp > 0 && hitsLeft <= 1
              ? ui.box(
                  { key: "finish-it", scale: phase === "suspense" ? 1.08 : 1, bounce: true },
                  [badge("FINISH IT", "warning")],
                )
              : null,
          ],
          { w: "full" },
        ),
        ui.row({ gap: 8, align: "center", wrap: true }, [
          petNode,
          stageReelRow(line, playbackState, ascii, strike.style),
          col(
            [
              burst,
              result,
              triggers,
              ruler,
            ],
            { gap: 3, grow: 1, minW: 120 },
          ),
        ]),
      ].filter(Boolean),
    );
  }

  function spinHistoryRow(line, style, ascii, options) {
    const opts = options || {};
    const current = Boolean(opts.current);
    const muted = Boolean(opts.muted);
    const cues = [];
    if (!line.counted) cues.push("FREE SPIN");
    if (line.triple) cues.push("TRIPLE");
    if (line.jackpot) cues.push("JACKPOT");
    for (const trigger of line.triggers) cues.push(trigger);
    if (line.final) cues.push("FINAL SPIN");
    const rowProps = /** @type {any} */ ({
      gap: 6,
      align: "center",
      wrap: true,
      key: `history-${line.spin}${opts.live ? "-live" : ""}`,
      opacity: muted ? 0.58 : 1,
      fill: current ? "surface-3" : undefined,
      pad: current ? 2 : undefined,
      radius: current ? 4 : undefined,
    });
    if (opts.enter && !reducedMotion()) rowProps.enter = "fade slide-up";
    return ui.row(
      rowProps,
      [
        text(`${line.spin}.`, { size: 11, color: current ? "status-warning" : "text-weak", mono: true }),
        text(reelText(line.reels, style, ascii), { size: 11, mono: true, color: "status-warning" }),
        text(line.hit ? `HIT ${line.damage}` : "MISS", {
          size: 11,
          weight: "bold",
          color: current ? "text-strong" : line.hit ? "text-base" : "text-weaker",
        }),
        cues.length > 0 ? text(cues.join(" · "), { size: 10, color: current ? "text-base" : "text-weak", wrap: true }) : null,
      ].filter(Boolean),
    );
  }

  function dropVisibleInPanel(state) {
    if (!state || !state.drop) return false;
    const active = playback && playback.serial === state.strikeSerial;
    if (!active) return true;
    if (!playback.done) return false;
    return playback.lootReady !== false;
  }

  function renderStageSection(view, state) {
    const strike = state.lastStrike;
    if (!strike) return null;
    const ascii = Boolean(state.options && state.options.glyphs === "ascii");
    const lines = spinHistoryOf(strike, ascii);
    const active = playback && playback.serial === state.strikeSerial;
    const done = !active || playback.done;

    if (!done && lines.length > 0) {
      const index = Math.max(0, Math.min(lines.length - 1, playback.index));
      const line = lines[index];
      const skipButton = button("Skip", () => finishPlayback(strike, state.strikeSerial), {
        variant: "ghost",
        help: "Show the final result",
      });

      if (playback.phase === "intro") {
        const bossName = strike.bossName || state.boss.name;
        const bossDepth = Number.isFinite(strike.bossDepth) ? strike.bossDepth : state.boss.depth;
        return card(
          [
            row([
              badge("FIGHT!", "warning"),
              text(`You vs ${bossName}`, { size: 13, weight: "bold" }),
              skipButton,
            ]),
            ui.box({ key: "intro-arena", w: "full", center: true, py: 6 }, [
              row(
                [
                  ui.box(
                    { key: "intro-pet", w: 48, h: 48, center: true, fill: "surface-3", border: "border-weak", radius: 10 },
                    [petArtNode(state.pet, ascii, 38, "intro-pet-art", petTitleOf(state))],
                  ),
                  text("VS", { key: "intro-vs", size: 16, weight: "bold", color: "status-warning" }),
                  ui.box(
                    { key: "intro-boss", w: 48, h: 48, center: true, fill: "surface-3", border: "border-weak", radius: 10 },
                    [bossArtNode(bossDepth, bossName, ascii, 38, "intro-boss-art", bossName)],
                  ),
                ],
                { gap: 12, align: "center" },
              ),
            ]),
            text(`Spin 1 of ${lines.length}`, { size: 11, color: "text-weak" }),
          ],
          { fill: "surface-2", border: "status-warning" },
        );
      }

      const settledNow = playback.revealed >= 3;
      const liveRows = lines
        .filter((entry, rowIndex) => rowIndex < playback.index || (rowIndex === playback.index && settledNow))
        .map((entry, rowIndex) =>
          spinHistoryRow(entry, strike.style, ascii, {
            live: true,
            current: rowIndex === playback.index && settledNow,
            muted: entry.spin < line.spin,
            enter: rowIndex === playback.index && settledNow,
          }),
        );
      const liveHistory = liveRows.length > 0 ? ui.col({ key: "live-history", gap: 2, w: "full" }, liveRows) : null;
      return card(
        [
          row([
            badge("FIGHT", "accent"),
            text(stagePlaybackText(playback.phase, line), { size: 11, color: "text-weak" }),
            text(`Spin ${line.spin} of ${lines.length}`, { size: 11, color: "text-weak" }),
            skipButton,
          ]),
          stageFrame(state, strike, line, lines, playback, ascii),
          liveHistory,
        ].filter(Boolean),
        { fill: "surface-2", border: "border-weak" },
      );
    }

    const items = [];
    if (strike.moment) {
      const momentRow = row([
        text(momentTextOf(strike.moment), { size: 12, weight: "bold", color: momentColor(strike.moment) }),
        closeEscapeOf(state) ? badge("SO CLOSE", "warning") : null,
      ]);
      items.push(!reducedMotion() ? ui.box({ key: "result-banner", enter: "fade scale", bounce: true }, [momentRow]) : momentRow);
    }

    const summaryBits = [text(`Last: ${fightSummaryOf(strike)}`, { size: 12, weight: "bold", color: "text-strong" })];
    let highlightIndex = 0;
    for (const highlight of fightHighlightsOf(strike)) {
      const tone = highlight.kind === "jackpot" || highlight.kind === "triple" || highlight.kind === "warm-up"
        ? "warning"
        : highlight.kind === "medal"
          ? "accent"
          : "success";
      const node = badge(highlight.text, tone);
      summaryBits.push(
        !reducedMotion()
          ? ui.box({ key: `highlight-pop-${highlightIndex}`, enter: "fade scale", bounce: true }, [node])
          : node,
      );
      highlightIndex += 1;
    }
    summaryBits.push(text(`+${strike.xp} XP`, { size: 11, weight: "bold", color: strike.killed ? "status-success" : strike.escaped ? "status-warning" : "text-weak" }));
    if (strike.leveled) {
      const levelBadge = badge(`LEVEL UP · Lv.${state.pet.level}`, "success");
      summaryBits.push(
        !reducedMotion()
          ? ui.box({ key: "level-up-pop", enter: "fade scale", bounce: true }, [
              row([text("✦", { size: 12, weight: "bold", color: "status-warning" }), levelBadge], { gap: 3 }),
            ])
          : levelBadge,
      );
    }
    if (lines.length > 0) {
      summaryBits.push(button("↻ Replay", () => startPlayback(strike, state.strikeSerial), { variant: "ghost", help: "Replay the fight spins" }));
    }
    items.push(row(summaryBits));

    if (lines.length > 0) {
      const finalLine = lines[lines.length - 1];
      const donePlayback = {
        phase: "done",
        revealed: 3,
        frame: 0,
        popped: -1,
        triggersShown: finalLine.triggers.length,
        done: true,
      };
      items.push(stageFrame(state, strike, finalLine, lines, donePlayback, ascii));
      items.push(ui.col({ key: "final-history", gap: 2, w: "full" }, lines.map((line) => spinHistoryRow(line, strike.style, ascii))));
    } else if (strike.note) {
      items.push(text(strike.note, { size: 11, color: "status-info" }));
    }

    return card(items, { fill: "surface-2", border: strike.moment ? (strike.moment.kind === "boss-down" ? "status-success" : "status-warning") : "border-weak" });
  }

  function renderChampionSplash(state) {
    const moment = state.lastStrike && state.lastStrike.moment;
    if (!moment || moment.kind !== "boss-down" || !moment.champion) return null;
    if (playback && playback.serial === state.strikeSerial && !playback.done) return null;
    return card(
      [
        text("CYCLE CHAMPION DOWN", { size: 10, weight: "bold", color: "status-warning" }),
        text(`${moment.boss} fell · Cycle ${moment.cycle + 1} begins`, { size: 14, weight: "bold", color: "text-strong" }),
        text(`Charms from Cycle ${moment.cycle + 1} are stronger${moment.mythic === null ? "" : ` · MYTHIC! ${moment.mythic}`}`, { size: 11, color: "text-base" }),
      ],
      { border: "status-warning", fill: "surface-2" },
    );
  }

  function renderEquipped(state) {
    const charm = state.charm;
    if (!charm) return text("Empty charm slot · defeat a boss to find one.", { size: 11, color: "text-weak" });
    const tone = rarityOf(charm.rarity);
    const boon = charm.boon === null ? null : boonOf(charm.boon);
    const details = [];
    for (const id of charmAbilitiesOf(charm)) {
      const ability = abilityOf(id);
      details.push(text(`${ability.name}: ${ability.rule}`, { size: 11, color: "status-info" }));
    }
    if (boon) details.push(text(`${boon.name}: ${boon.rule}`, { size: 11, color: "status-warning" }));
    details.push(text(charm.effect, { size: 11, color: "text-base" }));
    const oneIn = oneInText(charm.dropChance);
    details.push(text(`rarity ${chanceText(charm.dropChance)}${oneIn ? ` · ${oneIn}` : ""} drops · avg spin ${state.avgSpin} dmg`, { size: 10, color: "text-weak" }));
    return ui.collapsible(
      {
        key: "equipped-charm",
        title: `Equipped · ${charm.name}`,
        badge: `avg ${state.avgSpin} dmg`,
        open: equipOpen,
        onToggle: (event) => {
          equipOpen = Boolean(event && event.open);
          notifyChanged();
        },
      },
      details,
    );
  }

  function renderDropActions(state) {
    const drop = state.drop;
    if (!drop) return [];
    const old = state.charm;
    const tone = rarityOf(drop.rarity);
    const change = charmChangeOf(drop, old);
    const showRules = old === null || change.abilityChange !== null || change.boonChange !== null;
    const rules = charmAbilitiesOf(drop).map((id) => {
      const ability = abilityOf(id);
      return `${ability.name}: ${ability.rule}`;
    });
    if (drop.boon !== null) {
      const boon = boonOf(drop.boon);
      rules.push(`${boon.name}: ${boon.rule}`);
    }

    const buttons = [];
    buttons.push(
      button("Equip", () => {
        void callAction("equip");
      }, { variant: "primary", help: old ? `Equip this charm. Your old charm fuses for +${old.fuse} power.` : "Equip this charm." }),
    );
    buttons.push(
      button(`Fuse +${drop.fuse}`, () => {
        void callAction("fuse");
      }, { help: `Fuse for +${drop.fuse} permanent power. Your equipped charm stays.` }),
    );
    if (drop.redrawn) buttons.push(badge("Redraw used", "subtle", { help: "This charm was already redrawn." }));
    else {
      buttons.push(
        button("Redraw", () => {
          void callAction("redraw");
        }, { variant: "ghost", help: "Swap for a new charm of the same rarity, once" }),
      );
    }

    const rows = [
      row([
        badge(`NEW ${String(drop.rarity).toUpperCase()} CHARM`, tone.badge),
        text(change.label, { size: 11, weight: "bold", color: verdictColor(change.verdict) }),
      ]),
      row([
        text(drop.name, { size: 12, weight: "bold", color: tone.color }),
        text(`${charmAbilityTextOf(drop)}${drop.boon === null ? "" : ` · ${charmBoonTextOf(drop)} boon`}`, { size: 11, color: "status-info" }),
      ]),
      old === null ? text(drop.effect, { size: 11, color: "text-weak" }) : null,
      old === null || change.deltas.length > 0 || change.abilityChange !== null || change.boonChange !== null
        ? row(
            [
              ...change.deltas.map((delta) => text(delta.text, { size: 11, weight: "bold", color: delta.value > 0 ? "status-success" : "status-danger" })),
              change.abilityChange ? text(change.abilityChange, { size: 11, color: "status-info" }) : null,
              change.boonChange ? text(change.boonChange, { size: 11, color: "status-warning" }) : null,
            ],
          )
        : null,
      showRules && rules.length > 0 ? text(rules.join(" · "), { size: 11, color: "text-weak", wrap: true }) : null,
      state.spinPreview
        ? text(`Avg spin ${state.spinPreview.now} → ${state.spinPreview.equip} dmg if equipped · ${state.spinPreview.fuse} if fused`, { size: 11, color: "status-success" })
        : null,
      state.winPreview
        ? text(
            `Win chance ${winPercentOf(state.winPreview.now)}% → ${winPercentOf(state.winPreview.equip)}% if equipped · ${winPercentOf(state.winPreview.fuse)}% if fused`,
            { size: 11, color: "status-success" },
          )
        : null,
      row(buttons),
      state.queuedTurns > 0 ? text(queuedHelpTextOf(state.queuedTurns), { size: 11, color: "status-warning" }) : null,
    ];
    return rows.filter(Boolean);
  }

  function buildPlaytestCard(state) {
    if (!state.playtest) return null;
    if (playtestInfoError !== null) {
      return card(
        [
          row([badge("PLAYTEST", "warning"), text("Could not load playtest controls.", { size: 11, color: "status-danger" })]),
          text(playtestInfoError, { size: 10, color: "text-weak", wrap: true }),
          row([
            button("Try again", () => {
              playtestInfoError = null;
              playtestInfoLoading = false;
              loadPlaytestInfo();
              if (playtestInfo === null) notifyChanged();
            }),
          ]),
        ],
        { fill: "surface-2", border: "status-danger" },
      );
    }
    if (playtestInfo === null) {
      return card(
        [row([badge("PLAYTEST", "warning"), text("Loading playtest controls…", { size: 11, color: "text-weak" })])],
        { fill: "surface-2", border: "status-warning" },
      );
    }

    const busy = playtestBusy;
    const turns = playtestInfo.turns.map((turn) =>
      button(
        turn.label,
        () => {
          void runPlaytestAction("turn", { preset: turn.id });
        },
        { key: `playtest-turn-${turn.id}`, help: turn.hint, disabled: busy },
      ),
    );
    const groups = ["Fight", "Progress", "State"]
      .map((group) => {
        const list = playtestInfo.scenarios.filter((scenario) => scenario.group === group);
        if (list.length === 0) return null;
        return col(
          [
            text(group, { size: 10, weight: "bold", color: "text-weak" }),
            row(
              list.map((scenario) =>
                button(
                  scenario.label,
                  () => {
                    void runPlaytestAction("scenario", { id: scenario.id });
                  },
                  {
                    key: `playtest-scenario-${scenario.id}`,
                    help: scenario.seed ? `${scenario.hint} · seed ${scenario.seed}` : scenario.hint,
                    disabled: busy,
                  },
                ),
              ),
              { gap: 4 },
            ),
          ],
          { gap: 4 },
        );
      })
      .filter(Boolean);
    const profiles = playtestInfo.profiles.map((profile) =>
      button(
        profile.label,
        () => {
          void runPlaytestAction("reset", { profile: profile.id });
        },
        { key: `playtest-profile-${profile.id}`, help: profile.hint, variant: "ghost", disabled: busy },
      ),
    );
    const reset = button(
      "Reset",
      () => {
        void runPlaytestAction("reset", {});
      },
      { key: "playtest-reset", help: "Start the playtest save over as a fresh pet.", variant: "ghost", disabled: busy },
    );

    return ui.collapsible(
      {
        key: "playtest-lab",
        title: "Playtest",
        badge: busy ? "working…" : "separate save",
        open: playtestOpen,
        onToggle: (event) => {
          playtestOpen = Boolean(event && event.open);
          notifyChanged();
        },
      },
      [
        text("Turn presets use the real work-turn path.", { size: 11, color: "text-weak" }),
        row(turns, { gap: 4 }),
        text("Scenarios reset the playtest save and play one fixed, repeatable moment. Hover a button for its hint and seed.", { size: 11, color: "text-weak" }),
        ...groups,
        text("Start over", { size: 10, weight: "bold", color: "text-weak" }),
        row([...profiles, reset], { gap: 4 }),
        text("The playtest save is separate from your real pet.", { size: 10, color: "text-weak" }),
      ].filter(Boolean),
    );
  }

  function buildStarter(state) {
    if (!state.pet.canChangeSpecies) return null;
    const speciesButtons = PET_SPECIES.map((species) =>
      button(
        `${PET_EMOJI[species]} ${PET_LABELS[species]}`,
        () => {
          void callAction("pet", { species });
        },
        { key: `species-${species}`, variant: state.pet.species === species ? "primary" : "outline" },
      ),
    );
    return card(
      [
        text("Make a new friend", { size: 14, weight: "bold" }),
        row(speciesButtons),
        row([
          text(state.pet.name === "" ? "Name your pet (optional)" : `Named ${state.pet.name}`, { size: 11, color: "text-weak" }),
          button(state.pet.name === "" ? "Name it" : "Rename", () => {
            void promptName();
          }),
        ]),
        text("Do one work turn to start. Your first fight is a warm-up win with a rare or better charm.", { size: 11, color: "status-info" }),
      ],
      { border: "status-warning" },
    );
  }

  function buildPetHeader(state) {
    const pet = state.pet;
    const ascii = asciiMode();
    const evolveStar = evolveFx
      ? ui.box(
          {
            key: "evolve-star",
            w: 16,
            h: 20,
            center: true,
            offset: { x: 0, y: -evolveFx.frame * 3 },
            scale: 1 + evolveFx.frame * 0.06,
            opacity: Math.max(0.18, 1 - evolveFx.frame * 0.18),
            bounce: true,
          },
          [text("✦", { size: 14, weight: "bold", color: "status-warning" })],
        )
      : null;
    const items = [
      row([
        ui.box(
          {
            key: "pet-header-avatar",
            w: 44,
            h: 44,
            center: true,
            fill: "surface-2",
            border: evolveFx ? "status-warning" : "border-weak",
            borderWidth: 1,
            radius: 10,
            scale: evolveFx ? 1.06 : 1,
            bounce: true,
          },
          [petArtNode(pet, ascii, 38, "pet-header-art", petTitleOf(state))],
        ),
        evolveStar,
        text(petTitleOf(state), { size: 15, weight: "bold", color: STAGE_COLOR[pet.stage] || "text-strong" }),
        badge(pet.stage, "subtle"),
      ]),
      row([
        text(`Lv.${pet.level} · power ${pet.power}`, { size: 12 }),
        ui.progressBar({ value: pet.xp, max: pet.threshold, tone: "accent", height: 6, w: 84, label: "XP" }),
        text(`${pet.xp}/${pet.threshold} XP`, { size: 11, color: "text-weak" }),
      ]),
    ];
    if (pet.evolvedPower > 0 || pet.keepsakes > 0) {
      const parts = [];
      if (pet.evolvedPower > 0) parts.push(`Evolved +${pet.evolvedPower}`);
      if (pet.keepsakes > 0) parts.push(`Fused +${pet.keepsakes}`);
      items.push(text(parts.join(" · "), { size: 11, color: "status-warning" }));
    }
    const evolveText = evolveStatusTextOf(state);
    if (evolveText !== "") {
      items.push(text(evolveText, { size: 11, weight: pet.canEvolve ? "bold" : "normal", color: pet.canEvolve || pet.evolutions > 0 ? "status-warning" : "text-weak" }));
    }
    const streak = streakTextOf(pet.record);
    if (streak) {
      if (isStreakMilestone(pet.record.streak)) {
        const animate = !reducedMotion();
        items.push(
          ui.box(
            {
              key: "streak-glow",
              enter: animate ? "fade scale" : undefined,
              loop: animate ? "blink:1.8:0.78" : undefined,
              bounce: true,
            },
            [badge(streak, "warning")],
          ),
        );
      } else {
        items.push(text(streak, { size: 11, weight: "bold", color: "status-warning" }));
      }
    }
    if (state.mood) items.push(text(state.mood, { size: 12, color: "status-info" }));
    if (pet.canEvolve) {
      items.push(
        row([
          button(`Evolve · Star ${pet.evolutions + 1}`, () => {
            void evolveAction();
          }, { variant: "primary", help: "Adds +10% damage forever. Back to Lv.1 Baby; keeps boss, charm and fused power." }),
        ]),
      );
    }
    return items;
  }

  function buildBossCard(state) {
    const boss = state.boss;
    const ascii = asciiMode();
    const isElite = boss.elite && !boss.champion;
    const milestone = boss.champion
      ? `Champion drop · 10% mythic · clear for Cycle ${boss.cycle + 1}`
      : (boss.depth + 1) % 20 === 0
        ? `Next boss is the Cycle ${boss.cycle} champion`
        : null;
    return card(
      [
        row([
          bossArtNode(boss.depth, boss.name, ascii, 26, "boss-card-art", bossDisplayNameOf(boss)),
          text(`${bossDisplayNameOf(boss)}`, { size: 13, weight: "bold", color: isElite || boss.champion ? "status-warning" : "text-strong" }),
          boss.champion ? badge("CHAMPION", "warning") : isElite ? badge("ELITE", "warning") : null,
          boss.retry ? badge("REMATCH +2", "warning", { help: "Same boss. Rematch gives +2 spins." }) : null,
        ]),
        row(
          [
            cycleLadder(boss),
            text(`Cycle ${boss.cycle} · boss ${boss.depth}`, { size: 10, color: "text-weak" }),
          ],
          { w: "full" },
        ),
        text(`${boss.trait.name} · ${boss.trait.rule}${boss.retry ? " · rematch +2 spins" : ""}`, {
          size: 11,
          color: boss.champion ? "status-warning" : "status-info",
        }),
        row([
          ui.progressBar({
            value: boss.hp,
            max: boss.maxHp,
            tone: boss.champion || boss.elite ? "warning" : "danger",
            height: 8,
            w: 104,
            label: "Boss HP",
          }),
          text(`${boss.hp}/${boss.maxHp} · ${hitsTextOf(state)}`, { size: 11, color: "text-weak" }),
        ]),
        row([
          text(`Win chance ${winPercentOf(state.winChance)}%`, { size: 11, weight: "bold", color: winToneOf(state.winChance) }),
          text(`· ${Math.max(0, boss.limit - boss.hits)} spins left`, { size: 11, color: "text-weak" }),
        ]),
        milestone ? text(milestone, { size: 11, color: boss.champion ? "status-warning" : "status-info" }) : null,
      ],
      { help: boss.intro, border: boss.champion || boss.elite ? "status-warning" : "border-weak" },
    );
  }

  function renderPanel(view) {
    panelMounted = true;
    return view.Memo("panel", `${changed.Version()}:${equipOpen ? "1" : "0"}`, () => {
      const state = stateRef;
      if (!state) {
        const content = [text("Side Quest", { size: 16, weight: "bold" })];
        if (lastError) {
          content.push(text("Could not reach the Side Quest server plugin.", { size: 12, color: "status-danger" }));
          content.push(text(lastError, { size: 11, color: "text-weak", wrap: true }));
          content.push(button("Try again", () => {
            void refreshNow();
          }));
        } else {
          content.push(row([ui.loader({ size: 14 }), text("Loading Side Quest…", { size: 12, color: "text-weak" })]));
        }
        return col(content, { pad: 12, gap: 8 });
      }

      const stateItems = [
        row([
          text("Side Quest", { size: 16, weight: "bold" }),
          state.playtest ? badge("PLAYTEST", "warning", { help: "The playtest save is separate from your real pet." }) : null,
        ]),
        state.greeting ? text(state.greeting, { size: 12, color: "status-info" }) : null,
        buildStarter(state),
        buildPlaytestCard(state),
        ...buildPetHeader(state),
        buildBossCard(state),
        renderChampionSplash(state),
        renderEquipped(state),
        renderStageSection(view, state),
      ];
      if (dropVisibleInPanel(state)) {
        const rarity = rarityOf(state.drop.rarity);
        const animate = !reducedMotion();
        const mythic = state.drop.rarity === "mythic";
        const shimmer = Boolean(playback && playback.serial === state.strikeSerial && playback.lootShimmer);
        stateItems.push(
          card(renderDropActions(state), {
            key: "drop-choice",
            fill: "surface-2",
            border: rarity.border,
            outline: shimmer ? "status-warning" : undefined,
            outlineWidth: shimmer ? 1 : undefined,
            loop: shimmer ? "blink:0.75:0.65" : undefined,
            enter: animate ? (mythic ? "fade scale slide-up spring:0.45" : "fade scale") : undefined,
          }),
        );
      }
      if (state.drop === null && state.lastStrike === null) {
        stateItems.push(
          text(
            "Work: edits 1 · failed tests 1 · passing tests 2 · commits/deletes 3 (cap 6). One charm slot: equip, fuse or redraw a drop once. Evolve at Lv.15 (+10% forever).",
            { size: 11, color: "text-weak", wrap: true },
          ),
        );
      }
      if (lastError) {
        stateItems.push(text(lastError, { size: 10, color: "status-danger", wrap: true }));
      }
      return ui.col({ gap: 8, w: "full", grow: 1, pad: 12, scrollY: true }, stateItems.filter(Boolean));
    });
  }

  function buildBand() {
    const state = stateRef;
    if (!state) return null;
    const pet = state.pet;
    const boss = state.boss;
    const ascii = asciiMode();
    const top = row(
      [
        petArtNode(pet, ascii, 20, "band-pet", petTitleOf(state)),
        text(petTitleOf(state), { size: 12, weight: "bold", color: STAGE_COLOR[pet.stage] || "text-strong" }),
        badge(pet.stage, "subtle"),
        text(`Lv.${pet.level} · power ${pet.power}`, { size: 11, color: "text-weak" }),
        ui.progressBar({ value: pet.xp, max: pet.threshold, tone: "accent", height: 4, w: 48 }),
        text(`${pet.xp}/${pet.threshold} XP`, { size: 10, color: "text-weak" }),
        text("·", { size: 11, color: "text-weaker" }),
        bossArtNode(boss.depth, boss.name, ascii, 20, "band-boss", bossDisplayNameOf(boss)),
        text(`${bossDisplayNameOf(boss)}${boss.champion ? " · CHAMPION" : boss.elite ? " · ELITE" : ""}${boss.retry ? " · REMATCH" : ""}`, { size: 12, weight: "semibold" }),
        text(`${boss.hp}/${boss.maxHp}`, { size: 11, color: "text-weak" }),
        ui.progressBar({ value: boss.hp, max: boss.maxHp, tone: boss.champion || boss.elite ? "warning" : "danger", height: 4, w: 48 }),
        text(`win ${winPercentOf(state.winChance)}%`, { size: 11, weight: "bold", color: winToneOf(state.winChance) }),
        text(`${Math.max(0, boss.limit - boss.hits)} spins left`, { size: 10, color: "text-weak" }),
        state.drop ? badge("NEW CHARM", "warning") : null,
        pet.canEvolve ? badge("★ EVOLVE", "warning") : null,
      ],
      { gap: 6, align: "center", wrap: true },
    );

    const strike = state.lastStrike;
    let bottom = null;
    if (strike) {
      const summary = [];
      if (strike.moment) summary.push(text(momentTextOf(strike.moment), { size: 11, weight: "bold", color: momentColor(strike.moment) }));
      if (closeEscapeOf(state)) summary.push(badge("SO CLOSE", "warning"));
      summary.push(text(fightSummaryOf(strike), { size: 11, weight: "bold", color: "status-warning" }));
      summary.push(text(`last ${reelText(strike.reels || [], strike.style, Boolean(state.options && state.options.glyphs === "ascii"))}`, { size: 11, mono: true, color: "status-warning" }));
      for (const highlight of fightHighlightsOf(strike)) {
        summary.push(text(highlight.text, { size: 11, weight: "bold", color: highlight.kind === "medal" ? "accent" : "status-warning" }));
      }
      summary.push(text(`+${strike.xp} XP`, { size: 11, color: strike.killed ? "status-success" : strike.escaped ? "status-warning" : "text-weak" }));
      if (strike.leveled) summary.push(badge(`LEVEL UP · Lv.${state.pet.level}`, "success"));
      if (strike.note) summary.push(text(strike.note, { size: 10, color: "status-info" }));
      const bottomRow = row(summary, { gap: 6, align: "center", wrap: true });
      bottom = ui.box(
        {
          key: "band-result-line",
          w: "full",
          scale: bandPulse ? 1.015 : 1,
          bounce: true,
        },
        [bottomRow],
      );
    }

    return ui.frame(
      {
        key: "band-frame",
        direction: "col",
        w: "full",
        gap: 2,
        px: 10,
        py: 5,
        fill: bandPulse ? "surface-2" : "surface-1",
        border: bandPulse ? "status-warning" : "border-weak",
        borderWidth: 1,
        radius: 10,
        help: "Open the Side Quest pet panel",
        cursor: "pointer",
        hover: "surface-hover",
        onPress: () => {
          Layout.TogglePanel("pets");
        },
      },
      [top, bottom].filter(Boolean),
    );
  }

  function renderPillMenu(view) {
    return view.Memo("pill-menu", changed.Version(), () => {
      const state = stateRef;
      if (!state) return ui.col({ gap: 6, pad: 10, minW: 240 }, [text("Side Quest", { size: 13, weight: "bold" }), text("Loading…", { size: 11, color: "text-weak" })]);
      const items = [
        text(petTitleOf(state), { size: 13, weight: "bold", color: STAGE_COLOR[state.pet.stage] || "text-strong" }),
        text(`${bossGlyphOf(state.boss)} ${bossDisplayNameOf(state.boss)} · ${state.boss.hp}/${state.boss.maxHp} HP · win ${winPercentOf(state.winChance)}%`, { size: 11, color: "text-weak" }),
        text(`${state.boss.trait.name} · ${state.boss.trait.rule}${state.boss.retry ? " · rematch +2 spins" : ""} · ${Math.max(0, state.boss.limit - state.boss.hits)} spins left`, { size: 11, color: "status-info" }),
      ];
      if (state.pet.canChangeSpecies) {
        items.push(
          col(
            [
              text("Pick your companion:", { size: 11, weight: "bold", color: "status-warning" }),
              row(PET_SPECIES.map((species) =>
                button(`${PET_EMOJI[species]} ${PET_LABELS[species]}`, () => {
                  void callAction("pet", { species });
                }, { key: `pill-species-${species}`, variant: state.pet.species === species ? "primary" : "outline" }),
              )),
              text("Name it with /pets name Mochi · first fight is a warm-up win.", { size: 10, color: "text-weak" }),
            ],
            { gap: 4 },
          ),
        );
      }
      if (!state.pet.canChangeSpecies && state.drop) {
        items.push(ui.divider({}));
        items.push(...renderDropActions(state));
      } else if (!state.pet.canChangeSpecies && state.pet.canEvolve) {
        items.push(ui.divider({}));
        items.push(
          row([
            button(`Evolve · Star ${state.pet.evolutions + 1}`, () => {
              void evolveAction();
            }, { variant: "primary", help: "Adds +10% damage forever. Back to Lv.1 Baby; keeps boss, charm and fused power." }),
            text("+10% damage forever", { size: 11, color: "text-weak" }),
          ]),
        );
      }
      items.push(ui.divider({}));
      items.push(
        row(
          [button("Open pet panel", () => {
            Layout.OpenPanel("pets");
            closePill();
          }, { variant: "outline" })],
          { w: "full" },
        ),
      );
      if (state.lastStrike) {
        items.push(ui.divider({}));
        if (state.lastStrike.moment) items.push(text(momentTextOf(state.lastStrike.moment), { size: 11, weight: "bold", color: momentColor(state.lastStrike.moment) }));
        items.push(text(`${fightSummaryOf(state.lastStrike)} · +${state.lastStrike.xp} XP`, { size: 11, color: "text-weak" }));
        const highlights = fightHighlightsOf(state.lastStrike);
        if (highlights.length > 0) items.push(text(highlights.map((highlight) => highlight.text).join(" · "), { size: 10, color: "accent" }));
      }
      return ui.col({ gap: 6, pad: 10, minW: 260, maxW: 340 }, items.filter(Boolean));
    });
  }

  function schedulePoll() {
    if (disposed) return;
    pollHandle = task.delay(1.2, () => {
      pollHandle = null;
      if (disposed) return;
      void refreshNow().finally(() => {
        if (!disposed) schedulePoll();
      });
    });
  }

  // Start loading before wiring the UI so a fast response can render at once.
  task.spawn(async () => {
    await refreshNow();
    schedulePoll();
  });

  slotHandle = ctx.AddSlot({
    id: "band",
    at: "session.header",
    order: 10,
    render: (view, props) => {
      if (props && props.active === false) return null;
      return view.Memo("side-quest-band", changed.Version(), () => buildBand());
    },
  });

  panelHandle = ctx.AddPanel({
    id: "pets",
    title: "Side Quest",
    description: "Your work-fed pet, boss and three reels",
    order: 10,
    width: 360,
    mobile: { title: "Side Quest", order: 10, kind: "tab" },
    render: (view) => renderPanel(view),
  });

  pillHandle = ctx.AddComposerPill({
    id: "band",
    order: 10,
    show: () => {
      const state = stateRef;
      if (!state) return { label: "🐾 Side Quest", title: "Side Quest" };
      const fighting = playback && playback.serial === state.strikeSerial && !playback.done;
      if (fighting) {
        return {
          label: `⚔ ${petShortNameOf(state)} · Lv.${state.pet.level} · FIGHT!`,
          title: `Side Quest · Fighting ${bossDisplayNameOf(state.boss)}`,
          tone: "warning",
        };
      }
      const ready = state.drop !== null || state.pet.canEvolve;
      const cue = state.drop !== null ? " · charm ready" : state.pet.canEvolve ? " · ★ Evolve" : "";
      const pulse = ready && pillPulseOn;
      return {
        label: `${petGlyphOf(state)} ${petShortNameOf(state)} · Lv.${state.pet.level}${cue}${pulse ? "!" : ""}`,
        title: `Side Quest · ${petTitleOf(state)} Lv.${state.pet.level}${cue}`,
        tone: ready ? (pulse ? "accent" : "warning") : undefined,
      };
    },
    renderMenu: (view) => renderPillMenu(view),
  });

  ctx.AddCommand({
    id: "pets",
    title: "Open Side Quest",
    description: "Open the side quest pet panel",
    group: "Side Quest",
    section: "session",
    bind: "mod+alt+p",
    slash: { name: "pets", arguments: true },
    suggested: true,
    run: (input) => handlePetsCommand(input),
  });

  ctx.AddCommand({
    id: "card",
    title: "Show the Side Quest card",
    description: "Copy your pet card, footer or share link",
    group: "Side Quest",
    section: "session",
    slash: { name: "card", arguments: true },
    run: (input) => handleCardCommand(input),
  });

  if (ctx.Disposing && typeof ctx.Disposing.Connect === "function") {
    ctx.Disposing.Connect(() => {
      disposed = true;
      playbackToken += 1;
      bandPulseToken += 1;
      pillPulseToken += 1;
      evolveFxToken += 1;
      if (pollHandle && task.cancel) task.cancel(pollHandle);
    });
  }
  if (ctx.FocusChanged && typeof ctx.FocusChanged.Connect === "function") {
    ctx.FocusChanged.Connect((focused) => {
      if (focused) void refreshNow();
    });
  }
}

module.exports = plugin.defineWindow(pluginSetup);
