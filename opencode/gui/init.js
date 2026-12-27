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
    return {
      spin: index + 1,
      reels: Array.isArray(round.reels) ? round.reels : [],
      hit: hits > 0,
      damage: round.damage,
      triple,
      jackpot: triple && (triggers.includes("JINGLE ×4") || triggers.includes("GIANT +1x")),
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
  let equipOpen = false;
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

  function closePill() {
    try {
      if (Popover && Popover.Close) Popover.Close();
    } catch {
      // The pill can already be closed.
    }
  }

  function unwrapRpc(json) {
    if (json !== null && typeof json === "object") {
      if (Object.prototype.hasOwnProperty.call(json, "output")) return json.output;
      if (json.data !== null && typeof json.data === "object" && Object.prototype.hasOwnProperty.call(json.data, "output")) {
        return json.data.output;
      }
    }
    return json;
  }

  async function rpc(method, input) {
    const response = await Server.RpcAsync("side-quest", method, input || {});
    if (!response || !response.ok) {
      throw new Error((response && (response.error || response.text)) || `Server answered ${response ? response.status : 0}`);
    }
    return unwrapRpc(response.json);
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

  const REEL_FRAME_STEP = 0.055;
  const SPIN_TIMING = {
    normal: { roll: 0.36, firstStop: 0.06, stopGap: 0.1, impact: 0.07, hold: 0.52 },
    last: { roll: 0.77, firstStop: 0.08, stopGap: 0.16, impact: 0.1, hold: 1.05 },
  };

  function finishPlayback(strike, serial) {
    playbackToken += 1;
    const lines = spinHistoryOf(strike, asciiMode());
    playback = {
      serial,
      index: Math.max(0, lines.length - 1),
      phase: "done",
      revealed: 3,
      frame: 0,
      popped: -1,
      done: true,
    };
    notifyChanged();
  }

  function startPlayback(strike, serial) {
    const token = ++playbackToken;
    const lines = spinHistoryOf(strike, asciiMode());
    if (lines.length === 0 || reducedMotion()) {
      playback = { serial, index: Math.max(0, lines.length - 1), phase: "done", revealed: 3, frame: 0, popped: -1, done: true };
      notifyChanged();
      return;
    }
    playback = { serial, index: 0, phase: "rolling", revealed: 0, frame: 0, popped: -1, done: false };
    task.spawn(async () => {
      for (let index = 0; index < lines.length; index += 1) {
        if (token !== playbackToken) return;
        const last = index === lines.length - 1;
        const timing = last ? SPIN_TIMING.last : SPIN_TIMING.normal;
        const frameCount = Math.max(1, Math.round(timing.roll / REEL_FRAME_STEP));
        playback = { serial, index, phase: "rolling", revealed: 0, frame: 0, popped: -1, done: false };
        notifyChanged();

        for (let frame = 1; frame <= frameCount; frame += 1) {
          await task.wait(REEL_FRAME_STEP);
          if (token !== playbackToken) return;
          playback = { serial, index, phase: "rolling", revealed: 0, frame, popped: -1, done: false };
          notifyChanged();
        }

        for (let reel = 0; reel < 3; reel += 1) {
          await task.wait(reel === 0 ? timing.firstStop : timing.stopGap);
          if (token !== playbackToken) return;
          playback = { serial, index, phase: "settling", revealed: reel + 1, frame: frameCount, popped: reel, done: false };
          notifyChanged();
        }

        await task.wait(timing.impact);
        if (token !== playbackToken) return;
        playback = { serial, index, phase: "impact", revealed: 3, frame: frameCount, popped: -1, done: false };
        notifyChanged();
        await task.wait(timing.hold);
        if (token !== playbackToken) return;
      }
      if (token !== playbackToken) return;
      playback = { serial, index: lines.length - 1, phase: "done", revealed: 3, frame: 0, popped: -1, done: true };
      notifyChanged();
    });
  }

  async function refreshOnce() {
    let dirty = false;
    try {
      const next = await rpc("getState", {});
      const json = JSON.stringify(next);
      if (json !== lastStateJson) {
        lastStateJson = json;
        stateRef = next;
        dirty = true;
        const strike = next ? next.lastStrike : null;
        if (strike && next.strikeSerial !== lastSerial) {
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
    const revealed = playbackState ? playbackState.revealed : 3;
    const settled = revealed >= 3;
    const pips = lines.map((entry, index) => {
      const spot = index + 1;
      const active = spot <= line.spin;
      const free = entry.counted === false;

      return ui.box({
        key: `spin-pip-${spot}`,
        w: spot === line.spin ? 12 : 8,
        h: 3,
        radius: 2,
        fill: active ? (free ? "status-info" : "accent") : "surface-3",
        opacity: spot < line.spin ? 0.45 : 1,
      });
    });
    const resultBits = [];
    if (!settled) {
      resultBits.push(text(`Spin ${line.spin} of ${total}`, { size: 12, color: "text-weak" }));
    } else {
      resultBits.push(text(line.hit ? `HIT ${line.damage}` : "MISS", { size: 16, weight: "bold", color: line.hit ? "text-strong" : "text-weak" }));
      if (line.triple && !line.jackpot) resultBits.push(badge("TRIPLE!", "warning"));
      if (line.jackpot) resultBits.push(badge("JACKPOT!", "warning"));
    }
    const triggers = settled && line.triggers.length > 0
      ? ui.row({ gap: 4, align: "center", wrap: true }, line.triggers.map((trigger, index) => badge(trigger, "accent", { key: `trigger-${index}` })))
      : null;
    const bossName = strike.bossName || state.boss.name;
    const ruler = ui.row({ gap: 4, align: "center", wrap: true }, [
      text(bossGlyphOfName(bossName), { size: 16 }),
      ui.progressBar({ value: line.hp, max: line.hpMax, tone: line.hp <= 0 ? "warning" : "danger", height: 5, w: 84 }),
      text(`${line.hp}/${line.hpMax} HP`, { size: 10, color: "text-weak" }),
    ]);
    const resultRow = row(resultBits);
    const result = settled
      ? ui.box({ key: "result-pop", scale: playbackState && playbackState.phase === "impact" ? 1.06 : 1, bounce: true }, [resultRow])
      : resultRow;
    const gold = line.final || line.triple || line.jackpot;

    return ui.frame(
      {
        direction: "col",
        w: "full",
        gap: 6,
        pad: 8,
        fill: line.jackpot ? "status-warning-bg" : "surface-2",
        border: gold ? "status-warning" : "border-weak",
        borderWidth: 1,
        radius: 8,
        bounce: true,
      },
      [
        row(
          [
            ui.row({ gap: 3, align: "center" }, pips),
            line.final ? badge("FINAL SPIN", "warning") : null,
          ],
          { w: "full" },
        ),
        ui.row({ gap: 10, align: "center", wrap: true }, [
          stageReelRow(line, playbackState, ascii, strike.style),
          col(
            [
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

  function spinHistoryRow(line, style, ascii) {
    const cues = [];
    if (line.triple) cues.push("TRIPLE");
    if (line.jackpot) cues.push("JACKPOT");
    for (const trigger of line.triggers) cues.push(trigger);
    if (line.final) cues.push("FINAL SPIN");
    return ui.row(
      { gap: 6, align: "center", wrap: true, key: `history-${line.spin}` },
      [
        text(`${line.spin}.`, { size: 11, color: "text-weak", mono: true }),
        text(reelText(line.reels, style, ascii), { size: 11, mono: true, color: "status-warning" }),
        text(line.hit ? `HIT ${line.damage}` : "MISS", { size: 11, weight: "bold", color: line.hit ? "text-base" : "text-weaker" }),
        cues.length > 0 ? text(cues.join(" · "), { size: 10, color: "text-weak", wrap: true }) : null,
      ].filter(Boolean),
    );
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
      return card(
        [
          row([
            badge("FIGHT", "accent"),
            text(playback.phase === "settling" ? "Locking reels…" : "Spinning…", { size: 11, color: "text-weak" }),
            button("Skip", () => finishPlayback(strike, state.strikeSerial), { variant: "ghost", help: "Show the final result" }),
          ]),
          stageFrame(state, strike, line, lines, playback, ascii),
        ],
        { fill: "surface-2", border: "border-weak" },
      );
    }

    const items = [];
    if (strike.moment) {
      items.push(
        row([
          text(momentTextOf(strike.moment), { size: 12, weight: "bold", color: momentColor(strike.moment) }),
          closeEscapeOf(state) ? badge("SO CLOSE", "warning") : null,
        ]),
      );
    }

    const summaryBits = [text(`Last: ${fightSummaryOf(strike)}`, { size: 12, weight: "bold", color: "text-strong" })];
    for (const highlight of fightHighlightsOf(strike)) {
      summaryBits.push(badge(highlight.text, highlight.kind === "jackpot" || highlight.kind === "triple" || highlight.kind === "warm-up" ? "warning" : highlight.kind === "medal" ? "accent" : "success"));
    }
    summaryBits.push(text(`+${strike.xp} XP`, { size: 11, weight: "bold", color: strike.killed ? "status-success" : strike.escaped ? "status-warning" : "text-weak" }));
    if (strike.leveled) summaryBits.push(badge(`LEVEL UP · Lv.${state.pet.level}`, "success"));
    if (lines.length > 0) {
      summaryBits.push(button("↻ Replay", () => startPlayback(strike, state.strikeSerial), { variant: "ghost", help: "Replay the fight spins" }));
    }
    items.push(row(summaryBits));

    if (lines.length > 0) {
      const finalLine = lines[lines.length - 1];
      const donePlayback = { phase: "done", revealed: 3, frame: 0, popped: -1 };
      items.push(stageFrame(state, strike, finalLine, lines, donePlayback, ascii));
      items.push(ui.col({ gap: 2, w: "full" }, lines.map((line) => spinHistoryRow(line, strike.style, ascii))));
    } else if (strike.note) {
      items.push(text(strike.note, { size: 11, color: "status-info" }));
    }

    return card(items, { fill: "surface-2", border: strike.moment ? (strike.moment.kind === "boss-down" ? "status-success" : "status-warning") : "border-weak" });
  }

  function renderChampionSplash(state) {
    const moment = state.lastStrike && state.lastStrike.moment;
    if (!moment || moment.kind !== "boss-down" || !moment.champion) return null;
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
    const items = [
      row([
        ui.box({ w: 40, h: 40, center: true, fill: "surface-2", border: "border-weak", borderWidth: 1, radius: 10 }, [
          text(petGlyphOf(state), { size: 24 }),
        ]),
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
    if (streak) items.push(text(streak, { size: 11, weight: "bold", color: "status-warning" }));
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
    const isElite = boss.elite && !boss.champion;
    const milestone = boss.champion
      ? `Champion drop · 10% mythic · clear for Cycle ${boss.cycle + 1}`
      : (boss.depth + 1) % 20 === 0
        ? `Next boss is the Cycle ${boss.cycle} champion`
        : null;
    return card(
      [
        row([
          text(`${bossGlyphOf(boss)} ${bossDisplayNameOf(boss)}`, { size: 13, weight: "bold", color: isElite || boss.champion ? "status-warning" : "text-strong" }),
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
        text("Side Quest", { size: 16, weight: "bold" }),
        state.greeting ? text(state.greeting, { size: 12, color: "status-info" }) : null,
        buildStarter(state),
        ...buildPetHeader(state),
        buildBossCard(state),
        renderChampionSplash(state),
        renderEquipped(state),
        renderStageSection(view, state),
      ];
      if (state.drop) {
        stateItems.push(card(renderDropActions(state), { fill: "surface-2", border: rarityOf(state.drop.rarity).border }));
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
    const top = row(
      [
        text(`${petGlyphOf(state)} ${petTitleOf(state)}`, { size: 12, weight: "bold", color: STAGE_COLOR[pet.stage] || "text-strong" }),
        badge(pet.stage, "subtle"),
        text(`Lv.${pet.level} · power ${pet.power}`, { size: 11, color: "text-weak" }),
        ui.progressBar({ value: pet.xp, max: pet.threshold, tone: "accent", height: 4, w: 48 }),
        text(`${pet.xp}/${pet.threshold} XP`, { size: 10, color: "text-weak" }),
        text("·", { size: 11, color: "text-weaker" }),
        text(`${bossGlyphOf(boss)} ${bossDisplayNameOf(boss)}${boss.champion ? " · CHAMPION" : boss.elite ? " · ELITE" : ""}${boss.retry ? " · REMATCH" : ""}`, { size: 12, weight: "semibold" }),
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
      bottom = row(summary, { gap: 6, align: "center", wrap: true });
    }

    return ui.frame(
      {
        direction: "col",
        w: "full",
        gap: 2,
        px: 10,
        py: 5,
        fill: "surface-1",
        border: "border-weak",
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
      const cue = state.drop !== null ? " · charm ready" : state.pet.canEvolve ? " · ★ Evolve" : "";
      return {
        label: `${petGlyphOf(state)} ${petShortNameOf(state)} · Lv.${state.pet.level}${cue}`,
        title: `Side Quest · ${petTitleOf(state)} Lv.${state.pet.level}${cue}`,
        tone: state.drop !== null || state.pet.canEvolve ? "warning" : undefined,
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
