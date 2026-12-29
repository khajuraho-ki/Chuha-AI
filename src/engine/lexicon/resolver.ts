import type { AnimationScene, LayerKind, SceneEnvironment, SceneLayer } from '../../types/animation';
import { ENTITIES, VERBS, type Entity } from './entities';
import { SHAPE_RECIPES } from './shapes';
import { WORLD_SHAPE_RECIPES } from './worldShapes';
import { MEGA_SHAPE_RECIPES } from './megaPackShapes';
import { ULTRA_SHAPE_RECIPES } from './ultraPackShapes';
import { findWord, normalizeText } from './text';

const ALL_SHAPES = { ...SHAPE_RECIPES, ...WORLD_SHAPE_RECIPES, ...MEGA_SHAPE_RECIPES, ...ULTRA_SHAPE_RECIPES };

const BACKGROUND_KINDS = new Set<LayerKind>(['cloud', 'mountain', 'title_text', 'speech_bubble', 'prop_badge']);
const SLOTS = [12, 24, 36, 48, 60, 72, 84, 90];
const MAX_EXTRAS = 7;

export interface LexiconMatch { entity: Entity; index: number; }

/** Finds every lexicon entity mentioned in the text, ordered by first appearance. */
export function matchEntities(text: string): LexiconMatch[] {
  const t = normalizeText(text);
  const found: LexiconMatch[] = [];
  for (const entity of ENTITIES) {
    const index = findWord(t, entity.words);
    if (index >= 0) found.push({ entity, index });
  }
  return found.sort((a, b) => a.index - b.index);
}

function occupiedXs(layers: SceneLayer[]): number[] {
  return layers
    .filter((l) => !BACKGROUND_KINDS.has(l.kind))
    .map((l) => l.keyframes[0]?.x ?? 50);
}

function pickSlot(taken: number[], size: number): number {
  let best = SLOTS[0];
  let bestDist = -1;
  for (const slot of SLOTS) {
    // Wider objects need more clearance: penalise slots whose nearest neighbour is closer than the object is wide.
    const nearest = taken.length ? Math.min(...taken.map((x) => Math.abs(x - slot))) : 99;
    const d = nearest - Math.max(0, size - 12) * 0.2;
    if (d > bestDist) { bestDist = d; best = slot; }
  }
  return best;
}

const SPECIES_SYNONYMS: Record<string, string[]> = {
  mouse_rat: ['chuha', 'mouse', 'rat'],
  panda: ['panda', 'cute panda'],
  snake_cobra: ['snake', 'cobra'],
  turtle_tortoise: ['turtle', 'tortoise'],
  frog: ['frog', 'toad'],
  deer: ['deer', 'hiran'],
  fox: ['fox', 'lomdi'],
  wolf: ['wolf', 'bhediya'],
  cheetah: ['cheetah', 'leopard', 'panther'],
  camel: ['camel', 'oont'],
  dolphin: ['dolphin'],
  unicorn: ['unicorn'],
  trex: ['dinosaur', 'trex', 't-rex'],
  submarine_obj: ['submarine'],
  rocket_obj: ['rocket'],
  kite_patang: ['kite', 'patang'],
  laptop: ['laptop'],
  smartphone: ['phone', 'mobile', 'smartphone'],
  cheese_wedge: ['cheese', 'paneer'],
  bear_brown: ['bear', 'brown bear', 'bhalu'],
  tiger: ['tiger', 'baagh'],
  temple: ['temple', 'mandir', 'sacred temple'],
  owl_bird: ['owl'],
  auto_rickshaw: ['auto rickshaw', 'auto'],
  metro_train: ['metro train', 'metro'],
  bullet_train: ['bullet train'],
};

const LANDMARK_IDS = new Set([
  'eiffel_tower', 'taj_mahal', 'india_gate', 'red_fort', 'qutub_minar', 'pyramid', 'statue_liberty', 'castle_tower', 'temple', 'mosque', 'church',
  'hawa_mahal', 'charminar', 'gateway_india', 'golden_temple', 'lotus_temple', 'konark_wheel',
]);

function hasLayerFor(layers: SceneLayer[], entity: Entity): boolean {
  const name = entity.name.toLowerCase();
  const synList = SPECIES_SYNONYMS[entity.id] ?? [];
  return layers.some((l) => {
    const ln = l.name.toLowerCase();
    if (ln === name) return true;
    if (entity.id === 'laptop' && (l.props.heldItem === 'laptop' || (l.kind === 'tv_screen' && ['ai_studio', 'animation_scenes', 'video_call'].includes(String(l.props.style))))) return true;
    if (entity.id === 'microphone' && l.props.heldItem === 'mic') return true;
    if ((entity.id === 'youtube_play' || entity.id === 'subscribe_bell') && l.kind === 'tv_screen' && l.props.style === 'youtube_studio') return true;
    if (entity.id === 'growth_chart' && l.kind === 'tv_screen' && (l.props.style === 'business_chart' || l.props.style === 'trading_chart')) return true;
    if (entity.id === 'ghost_cute' && l.kind === 'ghost') return true;
    if (entity.shape && l.props.customShapes === ALL_SHAPES[entity.shape]) return true;
    if (synList.some((s) => ln === s || ln.includes(` ${s}`) || ln.includes(`${s} `))) return true;
    if (entity.role === 'person' && l.kind === 'character_human' && l.props.style === entity.props?.style && entity.props?.style && entity.props.style !== 'boy' && entity.props.style !== 'girl' && entity.props.style !== 'gentleman' && entity.props.style !== 'police' && entity.props.style !== 'farmer' && entity.props.style !== 'old_man') return true;
    return false;
  });
}

function makeLayer(entity: Entity, x: number, idx: number): SceneLayer {
  const y = entity.y ?? 72;
  const base: SceneLayer = {
    id: `lex_${entity.id}_${idx}_${Date.now()}`,
    name: entity.name,
    kind: entity.kind ?? 'custom_shape',
    visible: true,
    zIndex: 4 + idx,
    size: entity.size,
    flipX: Boolean(entity.facesLeft),
    props: {
      primaryColor: '#94A3B8',
      ...(entity.props ?? {}),
      ...(entity.shape ? { customShapes: ALL_SHAPES[entity.shape] } : {}),
    },
    keyframes: [
      { time: 0, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      { time: 1, x, y, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
    ],
    motionBehavior: {
      idleAction: entity.action ?? 'none',
      actionSpeed: 0.9,
      actionAmplitude: 0.6,
      trailEffect: 'none',
      squashStretch: false,
    },
  };
  return base;
}

const DEFAULT_HUMAN_NAMES = new Set(['Man', 'Boy', 'Girl', 'Kid']);
const FOOD_IDS = new Set(['apple', 'banana', 'orange', 'pizza', 'burger', 'icecream', 'cakeslice']);

const ENV_PRESETS: Record<NonNullable<Entity['env']>, Partial<SceneEnvironment>> = {
  snow: { skyTop: '#1E293B', skyBottom: '#93C5FD', groundStyle: 'hills', groundColor: '#E2E8F0', groundAccent: '#CBD5E1', atmosphere: 'snow', atmosphereIntensity: 0.7 },
  desert: { skyTop: '#EA580C', skyBottom: '#FDE047', groundStyle: 'desert', groundColor: '#D97706', groundAccent: '#F59E0B', atmosphere: 'none' },
  ocean: { skyTop: '#0284C7', skyBottom: '#7DD3FC', groundStyle: 'ocean', groundColor: '#0369A1', groundAccent: '#0284C7' },
};

/** True when `layer` is a placeholder the base parser invented for a word the lexicon now understands. */
function isPlaceholderFor(layer: SceneLayer, entityWords: string[]): boolean {
  const label = normalizeText(layer.name).replace(/ building$/, '');
  const isBadge = layer.id.startsWith('topic_badge_') || layer.kind === 'prop_badge';
  const isInvented = layer.id.startsWith('story_building_') && / building$/i.test(layer.name);
  if (!isBadge && !isInvented) return false;
  const parts = label.split(/\s+/);
  return parts.some((part) => entityWords.some((w) => normalizeText(w) === part || normalizeText(w).startsWith(part)));
}

/**
 * Adds everything the base parser did not know about: extra props/animals/professions
 * from the world lexicon. `text` is the (already lower-cased) prompt incl. guidance.
 */
export function addLexiconEntities(scene: AnimationScene, text: string): AnimationScene {
  const matches = matchEntities(text);
  if (matches.length === 0) return scene;

  let layers = [...scene.layers];
  let environment = scene.environment;
  let added = 0;

  // Words the base parser could not place become placeholders; drop those the lexicon replaces.
  const understood = matches.flatMap((m) => m.entity.words);
  layers = layers.filter((l) => !isPlaceholderFor(l, understood));

  // Drop generic fallback Royal Castle when a specific monument/landmark is matched.
  if (matches.some((m) => LANDMARK_IDS.has(m.entity.id) && m.entity.id !== 'castle_tower')) {
    layers = layers.filter((l) => !(l.kind === 'building' && /royal castle|castle/i.test(l.name)));
  }

  // Drop fake "Earth Building" / "Mars Building" placeholders when Earth planet is matched.
  if (matches.some((m) => m.entity.id === 'earth_planet')) {
    layers = layers.filter((l) => !/earth building/i.test(l.name));
  }

  // Drop generic Car fallback when Auto Rickshaw is matched and prompt didn't explicitly ask for a car.
  const hasAutoRickshaw = matches.some((m) => m.entity.id === 'auto_rickshaw');
  if (hasAutoRickshaw && !/\b(car|cars|gaadi|gadi|sedan|suv)\b|कार|गाड़ी/i.test(text)) {
    layers = layers.filter((l) => !(l.kind === 'car' && /^car$/i.test(l.name)));
  }

  // Drop generic Express Train fallback when Metro Train or Bullet Train is matched.
  const hasSpecificTrain = matches.some((m) => m.entity.id === 'metro_train' || m.entity.id === 'bullet_train');
  if (hasSpecificTrain && !/\bexpress train\b/i.test(text)) {
    layers = layers.filter((l) => !(l.kind === 'train' && /express train/i.test(l.name)));
  }

  // Drop false-positive Motorcycle triggered by the word "bullet" in "bullet train".
  if (matches.some((m) => m.entity.id === 'bullet_train') && !/\b(bike|motorcycle|motorbike|scooty|scooter|enfield)\b|बाइक|मोटरसाइकिल|स्कूटर/i.test(text)) {
    layers = layers.filter((l) => !(l.kind === 'bicycle' && /motorcycle/i.test(l.name)));
  }

  // Drop false-positive Lion when only Tiger (बाघ) was requested.
  if (matches.some((m) => m.entity.id === 'tiger') && !/\b(lion|sher)\b|शेर/i.test(text)) {
    layers = layers.filter((l) => !(l.kind === 'animal' && /^lion$/i.test(l.name)));
  }

  // Avoid adding generic cycle_rickshaw alongside auto_rickshaw unless pedal/cycle rickshaw is mentioned.
  let filteredMatches = hasAutoRickshaw && !/\b(cycle|pedal)\b|साइकिल|पेडल/i.test(text)
    ? matches.filter((m) => m.entity.id !== 'cycle_rickshaw')
    : matches;

  // Avoid false-positive Rose flower when prompt asks for Gulab Jamun sweet.
  if (filteredMatches.some((m) => m.entity.id === 'gulab_jamun') && !/\b(rose|phool)\b|फूल/i.test(text)) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'rose_flower');
  }

  // Avoid triple drum/dholak duplicates when Dhol is matched.
  if (filteredMatches.some((m) => m.entity.id === 'dhol_drum')) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'dholak' && m.entity.id !== 'drum_set');
  }

  // Avoid false-positive Idli when only Dosa is mentioned without Idli.
  if (filteredMatches.some((m) => m.entity.id === 'dosa_plate') && !/\bidli\b|इडली/i.test(text)) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'idli_plate');
  }

  // Drop generic Sacred Temple building when Golden Temple or Lotus Temple is matched without a separate temple mention.
  const hasSpecificTemple = filteredMatches.some((m) => m.entity.id === 'golden_temple' || m.entity.id === 'lotus_temple');
  if (hasSpecificTemple) {
    const stripped = text.replace(/golden\s*temple|lotus\s*temple|स्वर्ण\s*मंदिर|लोटस\s*टेंपल|कमल\s*मंदिर/gi, '');
    if (!/\b(temple|mandir)\b|मंदिर/i.test(stripped)) {
      layers = layers.filter((l) => !(l.kind === 'building' && /sacred temple/i.test(l.name)));
      filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'temple');
    }
  }

  // Drop generic Royal Castle when Hawa Mahal or Taj Mahal is matched without an explicit castle/fort mention.
  if (filteredMatches.some((m) => m.entity.id === 'hawa_mahal' || m.entity.id === 'taj_mahal')) {
    const stripped = text.replace(/hawa\s*mahal|taj\s*mahal|हवा\s*महल|ताज\s*महल|ताजमहल/gi, '');
    if (!/\b(castle|fort|qila|palace|mahal)\b|किला|महल|राजमहल/i.test(stripped)) {
      filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'castle_tower');
    }
  }

  // Drop Bulldozer duplicate when JCB Excavator is matched without explicit bulldozer mention.
  if (filteredMatches.some((m) => m.entity.id === 'excavator_jcb') && !/\bbulldozer\b|बुलडोजर/i.test(text)) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'bulldozer');
  }

  // Drop duplicate Matka / Jalebi pairs between worldEntities and ultraPackEntities.
  if (filteredMatches.some((m) => m.entity.id === 'matka_pot')) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'earthen_pot');
  }
  if (filteredMatches.some((m) => m.entity.id === 'jalebi_sweet')) {
    filteredMatches = filteredMatches.filter((m) => m.entity.id !== 'jalebi');
  }

  const taken = occupiedXs(layers);

  for (const { entity } of filteredMatches) {
    if (added >= MAX_EXTRAS) break;
    if (hasLayerFor(layers, entity)) continue;
    if (FOOD_IDS.has(entity.id) && layers.some((l) => l.props.heldItem === 'food')) continue;
    if (entity.env && environment.groundStyle !== 'floor') {
      environment = { ...environment, ...ENV_PRESETS[entity.env] };
      // A leafy park tree does not belong in snow, desert or open sea.
      layers = layers.filter((l) => !l.id.startsWith('scenery_tree'));
    }

    if (entity.role === 'person') {
      const idx = layers.findIndex((l) => l.kind === 'character_human' && DEFAULT_HUMAN_NAMES.has(l.name));
      if (idx >= 0) {
        const old = layers[idx];
        layers[idx] = { ...old, name: entity.name, props: { ...old.props, ...entity.props, pose: old.props.pose } };
        continue;
      }
    }
    const x = pickSlot(taken, entity.size);
    taken.push(x);
    layers.push(makeLayer(entity, x, added));
    added += 1;
  }

  return { ...scene, environment, layers, updatedAt: Date.now() };
}

/** Applies a richer verb vocabulary to actors when the base motion parser found no action. */
export function applyVerbVocabulary(scene: AnimationScene, text: string): AnimationScene {
  const t = normalizeText(text);
  const rule = VERBS.find((v) => findWord(t, v.words) >= 0);
  if (!rule) return scene;
  const actors = new Set<LayerKind>(['character_human', 'animal', 'robot']);
  const layers = scene.layers.map((layer) => {
    const isMovingCustom =
      layer.kind === 'custom_shape' &&
      ['walk', 'run', 'jump', 'fly', 'float', 'swim', 'bounce', 'sway'].includes(
        layer.motionBehavior.idleAction
      );
    if ((!actors.has(layer.kind) && !isMovingCustom) || layer.props.pose === 'sitting' || layer.props.pose === 'sleeping') {
      return layer;
    }
    return {
      ...layer,
      motionBehavior: {
        ...layer.motionBehavior,
        idleAction: rule.action,
        actionSpeed: rule.speed ?? layer.motionBehavior.actionSpeed,
        actionAmplitude: rule.amplitude ?? layer.motionBehavior.actionAmplitude,
        trailEffect: rule.trail ?? layer.motionBehavior.trailEffect,
      },
    };
  });
  return { ...scene, layers, updatedAt: Date.now() };
}

/**
 * Enriches a complete single-shot or multi-shot AnimationScene from promptParser
 * with all world lexicon entities (Hindi / Hinglish / English) and verb motions.
 */
export function enrichStoryWithWorldLexicon(
  scene: AnimationScene,
  prompt: string
): AnimationScene {
  if (scene.shots && scene.shots.length > 0) {
    const nextShots = scene.shots.map((shot) => {
      const proxy: AnimationScene = {
        ...scene,
        prompt: shot.prompt || prompt,
        environment: shot.environment,
        camera: shot.camera,
        layers: shot.layers,
      };
      const withEntities = addLexiconEntities(proxy, shot.prompt || prompt);
      const hasExplicitMove = withEntities.layers.some(
        (l) =>
          (l.kind === 'character_human' || l.kind === 'animal' || l.kind === 'robot') &&
          l.motionBehavior.idleAction !== 'none'
      );
      const enriched = hasExplicitMove
        ? withEntities
        : applyVerbVocabulary(withEntities, shot.prompt || prompt);
      return {
        ...shot,
        environment: enriched.environment,
        layers: enriched.layers,
      };
    });
    const activeIdx = scene.activeShotIndex ?? 0;
    const active = nextShots[activeIdx] ?? nextShots[0];
    return {
      ...scene,
      environment: active?.environment ?? scene.environment,
      layers: active?.layers ?? scene.layers,
      shots: nextShots,
      updatedAt: Date.now(),
    };
  }

  const withEntities = addLexiconEntities(scene, prompt);
  const hasExplicitMove = withEntities.layers.some(
    (l) =>
      (l.kind === 'character_human' || l.kind === 'animal' || l.kind === 'robot') &&
      l.motionBehavior.idleAction !== 'none'
  );
  return hasExplicitMove ? withEntities : applyVerbVocabulary(withEntities, prompt);
}
