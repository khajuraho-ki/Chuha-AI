import type {
  AnimationScene,
  AtmosphereEffect,
  BgmMood,
  CameraTrack,
  LayerProps,
  SceneEnvironment,
  SceneLayer,
  ShotTransition,
  StoryShot,
  VisualStyle,
  VoiceCharacter,
  VoiceEmotion,
  VoiceTrackConfig,
} from '../types/animation';

export type SceneGenre =
  | 'action'
  | 'emotional'
  | 'heroic'
  | 'horror'
  | 'tech'
  | 'comedy'
  | 'romantic'
  | 'nature'
  | 'education'
  | 'neutral';

interface GenreProfile {
  genre: SceneGenre;
  bgmMood: BgmMood;
  visualStyle?: VisualStyle;
  transition: ShotTransition;
  voiceEmotion: VoiceEmotion;
  expression?: LayerProps['expression'];
  atmosphere?: AtmosphereEffect;
  atmosphereIntensity?: number;
  buildCamera: (shotIndex: number, totalShots: number) => CameraTrack;
}

const GENRE_RULES: Array<{ genre: SceneGenre; pattern: RegExp }> = [
  { genre: 'horror', pattern: /\b(horror|ghost|scary|haunted|bhoot|darr|daravna|mystery|suspense|zombie|vampire|witch|nightmare|dark forest|creepy)\b|भूत|डर|डरावना|रहस्य|अंधेरा|चुड़ैल|ज़ॉम्बी|शैतान|खतरनाक/i },
  { genre: 'action', pattern: /\b(action|chase|fight|battle|war|race|racing|escape|explosion|police|thief|superhero|sword|boxing|crash|run|running|attack)\b|लड़ाई|जंग|युद्ध|पीछा|दौड़|(?<![\u0900-\u097F])भाग(?![\u0900-\u097F])|हमला|धमाका|रेस|पुलिस|चोर|बचाओ|एक्शन/i },
  { genre: 'emotional', pattern: /\b(sad|cry|crying|tears|lonely|alone|poor|struggle|heartbreak|miss|farewell|memory|emotional|sorry|loss|pain|sick|hospital)\b|दुखी|रो रहा|रो रही|आंसू|अकेला|गरीब|संघर्ष|याद|विदाई|दर्द|बीमार|अस्पताल|मरीज|इमोशनल/i },
  { genre: 'heroic', pattern: /\b(success|victory|winner|champion|trophy|motivated|motivation|dream|achieve|proud|millionaire|rich|rise|conquer|hero|goal|cricket|election|result|vote)\b|सफलता|जीत|विजेता|मोटिवेशन|सपना|गर्व|अमीर|करोड़पति|चैंपियन|ट्रॉफी|मेहनत|हीरो|चुनाव|इलेक्शन|नतीजे/i },
  { genre: 'tech', pattern: /\b(ai|robot|cyber|cyberpunk|cyber security|soc|firewall|hack|hacker|coding|code|programming|software|developer|gaming|esports|stream|trading|crypto|stock|future|sci-fi|space|mission|isro|nasa|rocket|alien|drone|hologram|hyperloop|qr)\b|रोबोट|हैकर|हैक|कोडिंग|प्रोग्रामिंग|गेमिंग|लाइव स्ट्रीम|ट्रेडिंग|क्रिप्टो|शेयर बाजार|अंतरिक्ष|रॉकेट|इसरो|मिशन|भविष्य|तकनीक|साइबर/i },
  { genre: 'romantic', pattern: /\b(love|romantic|couple|wedding|shaadi|valentine|heart|date|sunset walk|proposal)\b|प्यार|प्रेम|शादी|रोमांटिक|दिल|प्रपोज|मुलाकात/i },
  { genre: 'comedy', pattern: /\b(funny|comedy|joke|laugh|laughing|party|dance|celebration|birthday|festival|holi|diwali|rakhi|eid|sale|offer|mela|fun)\b|मजेदार|कॉमेडी|हँस|हंस|पार्टी|डांस|नाच|जन्मदिन|दिवाली|होली|राखी|ईद|सेल|ऑफर|मेला|मस्ती/i },
  { genre: 'education', pattern: /\b(learn|learning|study|school|class|classroom|teacher|student|exam|math|science|explain|tutorial|tips|guide|lesson|course|training|how to)\b|सीख|सीखने|पढ़ाई|स्कूल|क्लास|शिक्षक|छात्र|गणित|विज्ञान|परीक्षा|कोर्स|ट्रेनिंग|जानकारी|टिप्स|कैसे करें/i },
  { genre: 'nature', pattern: /\b(jungle|forest|mountain|river|ocean|sea|waterfall|village|farm|farmer|sunrise|nature|wildlife|desert|snow|taj mahal|hawa mahal|cyclone|flood|earthquake|aurora)\b|जंगल|पहाड़|नदी|समुद्र|झरना|गांव|खेत|किसान|प्रकृति|बर्फ|रेगिस्तान|ताजमहल|हवा महल|चक्रवात|बाढ़|भूकंप/i },
];

export function detectSceneGenre(text: string): SceneGenre {
  for (const rule of GENRE_RULES) {
    if (rule.pattern.test(text)) return rule.genre;
  }
  return 'neutral';
}

function getGenreProfile(genre: SceneGenre): GenreProfile {
  switch (genre) {
    case 'horror':
      return {
        genre,
        bgmMood: 'scary',
        visualStyle: 'cinematic',
        transition: 'fade',
        voiceEmotion: 'scared',
        expression: 'scared',
        atmosphere: 'rain',
        atmosphereIntensity: 0.45,
        buildCamera: (i) => ({
          zoomStart: 1.0,
          zoomEnd: i % 2 === 0 ? 1.2 : 1.16,
          panXStart: i % 2 === 0 ? -3 : 3,
          panXEnd: i % 2 === 0 ? 2 : -2,
          panYStart: 0,
          panYEnd: -2,
          shake: 0.14,
        }),
      };
    case 'action':
      return {
        genre,
        bgmMood: 'action',
        visualStyle: 'anime',
        transition: 'slide',
        voiceEmotion: 'dramatic',
        expression: 'angry',
        atmosphere: 'speedlines',
        atmosphereIntensity: 0.35,
        buildCamera: (i) => ({
          zoomStart: i % 2 === 0 ? 1.02 : 1.12,
          zoomEnd: i % 2 === 0 ? 1.18 : 1.04,
          panXStart: i % 2 === 0 ? -6 : 6,
          panXEnd: i % 2 === 0 ? 6 : -6,
          panYStart: 0,
          panYEnd: -1,
          shake: 0.25,
        }),
      };
    case 'emotional':
      return {
        genre,
        bgmMood: 'emotional',
        visualStyle: 'cinematic',
        transition: 'fade',
        voiceEmotion: 'sad',
        expression: 'sad',
        buildCamera: () => ({
          zoomStart: 1.0,
          zoomEnd: 1.15,
          panXStart: 0,
          panXEnd: 0,
          panYStart: 1,
          panYEnd: -2,
          shake: 0,
        }),
      };
    case 'heroic':
      return {
        genre,
        bgmMood: 'epic',
        visualStyle: 'cinematic',
        transition: 'zoom',
        voiceEmotion: 'dramatic',
        expression: 'excited',
        atmosphere: 'sparkles',
        atmosphereIntensity: 0.55,
        buildCamera: (i, total) =>
          i === total - 1
            ? { zoomStart: 1.16, zoomEnd: 1.0, panXStart: 0, panXEnd: 0, panYStart: -2, panYEnd: 1, shake: 0 }
            : { zoomStart: 1.0, zoomEnd: 1.12, panXStart: -3, panXEnd: 3, panYStart: 1, panYEnd: -1, shake: 0 },
      };
    case 'tech':
      return {
        genre,
        bgmMood: 'lofi',
        visualStyle: 'neon',
        transition: 'zoom',
        voiceEmotion: 'auto',
        expression: 'focused',
        buildCamera: (i) => ({
          zoomStart: i % 2 === 0 ? 1.0 : 1.08,
          zoomEnd: i % 2 === 0 ? 1.12 : 1.02,
          panXStart: i % 2 === 0 ? -4 : 4,
          panXEnd: i % 2 === 0 ? 4 : -4,
          panYStart: 0,
          panYEnd: -1,
          shake: 0,
        }),
      };
    case 'romantic':
      return {
        genre,
        bgmMood: 'emotional',
        visualStyle: 'storybook',
        transition: 'fade',
        voiceEmotion: 'romantic',
        expression: 'happy',
        atmosphere: 'sakura',
        atmosphereIntensity: 0.45,
        buildCamera: () => ({
          zoomStart: 1.04,
          zoomEnd: 1.12,
          panXStart: -2,
          panXEnd: 2,
          panYStart: 0,
          panYEnd: -1,
          shake: 0,
        }),
      };
    case 'comedy':
      return {
        genre,
        bgmMood: 'happy',
        visualStyle: 'cartoon',
        transition: 'wipe',
        voiceEmotion: 'happy',
        expression: 'laughing',
        atmosphere: 'confetti',
        atmosphereIntensity: 0.4,
        buildCamera: (i) => ({
          zoomStart: 1.0,
          zoomEnd: i % 2 === 0 ? 1.08 : 1.04,
          panXStart: i % 2 === 0 ? -2 : 2,
          panXEnd: i % 2 === 0 ? 2 : -2,
          panYStart: 0,
          panYEnd: 0,
          shake: 0,
        }),
      };
    case 'education':
      return {
        genre,
        bgmMood: 'lofi',
        transition: 'wipe',
        voiceEmotion: 'auto',
        expression: 'focused',
        buildCamera: (i) => ({
          zoomStart: 1.0,
          zoomEnd: 1.06,
          panXStart: i % 2 === 0 ? -2 : 2,
          panXEnd: i % 2 === 0 ? 1 : -1,
          panYStart: 0,
          panYEnd: 0,
          shake: 0,
        }),
      };
    case 'nature':
      return {
        genre,
        bgmMood: 'lofi',
        visualStyle: 'storybook',
        transition: 'fade',
        voiceEmotion: 'auto',
        expression: 'happy',
        buildCamera: (i) => ({
          zoomStart: 1.02,
          zoomEnd: 1.08,
          panXStart: i % 2 === 0 ? -6 : 6,
          panXEnd: i % 2 === 0 ? 6 : -6,
          panYStart: 0,
          panYEnd: 0,
          shake: 0,
        }),
      };
    default:
      return {
        genre: 'neutral',
        bgmMood: 'auto',
        transition: 'fade',
        voiceEmotion: 'auto',
        buildCamera: (i) => ({
          zoomStart: 1.0,
          zoomEnd: 1.07,
          panXStart: i % 2 === 0 ? -2 : 2,
          panXEnd: i % 2 === 0 ? 2 : -2,
          panYStart: 0,
          panYEnd: 0,
          shake: 0,
        }),
      };
  }
}

/**
 * Extracts all quoted dialogues ("...", “...”) or Hindi/English speaker clauses
 * so multi-speaker conversations get alternating animated speech bubbles.
 */
export function extractAllDialogues(text: string): string[] {
  if (!text) return [];
  if (/स्क्रीन\s*पर\s*लिखा\s*हो|screen\s*text|title\s*:/i.test(text) && !/बोला|कहा|कहती|says|said/i.test(text)) {
    return [];
  }
  const results: string[] = [];
  const quoteRegex = /["“]([^"”]{2,64})["”]/g;
  let m: RegExpExecArray | null;
  while ((m = quoteRegex.exec(text)) !== null) {
    const line = m[1].trim();
    if (line.length >= 2 && !results.includes(line)) results.push(line);
  }
  if (results.length > 0) return results.slice(0, 3);

  const spoken = text.match(
    /(?:बोला|बोली|कहा|कहता\s*है|कहती\s*है|पुकारा|चिल्लाया|says|said|shouted|asked)\s*[:,\-–]\s*([^।\n.!?]{2,56})/i
  );
  if (spoken && spoken[1].trim().length >= 2) {
    return [spoken[1].trim()];
  }
  return [];
}

export function extractDialogue(text: string): string | null {
  return extractAllDialogues(text)[0] ?? null;
}

function cleanNarrationText(raw: string): string {
  return raw
    .replace(/^(?:scene|shot|सीन)\s*\d+\s*[-–—:.)]?\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectLanguage(text: string): 'hi' | 'en' {
  return /[\u0900-\u097F]/.test(text) ? 'hi' : 'en';
}

function detectVoiceCharacter(text: string): VoiceCharacter {
  if (/(लड़की|महिला|औरत|माँ|बहन|girl|woman|mother|queen|princess|teacher\s+ma'am|madam)/i.test(text)) {
    return 'female';
  }
  if (/(बच्चा|बच्ची|बालक|kid|child|baby|little boy|little girl)/i.test(text)) {
    return 'kid';
  }
  if (/(एक\s+बार|कहानी|एक\s+गांव|story|once upon|scene\s*\d)/i.test(text)) {
    return 'narrator';
  }
  return 'male';
}

function buildVoiceover(text: string, profile: GenreProfile): VoiceTrackConfig {
  const clean = cleanNarrationText(text).slice(0, 220);
  const hasCrying = /(रो रहा|रो रही|आंसू|cry|crying|tears)/i.test(text);
  const emotion: VoiceEmotion = hasCrying ? 'crying' : profile.voiceEmotion;
  return {
    enabled: clean.length >= 4,
    text: clean,
    emotion,
    character: detectVoiceCharacter(clean),
    language: detectLanguage(clean),
    pitchShift: 0,
    speed: profile.genre === 'action' ? 1.08 : profile.genre === 'emotional' ? 0.92 : 1.0,
    emotionIntensity: profile.genre === 'neutral' ? 0.6 : 0.82,
    volume: 0.95,
    showSubtitles: true,
  };
}

/**
 * Gives two characters natural facing directions during conversations / training / fights
 * and keeps title/speech bubbles from overlapping faces.
 */
function choreographActorsAndText(layers: SceneLayer[], genre: SceneGenre, text: string): SceneLayer[] {
  const profile = getGenreProfile(genre);
  const humans = layers.filter((l) => l.kind === 'character_human');

  // Sort humans left-to-right for natural conversation facing
  const leftRight = [...humans].sort((a, b) => (a.keyframes[0]?.x ?? 50) - (b.keyframes[0]?.x ?? 50));
  const flipOverrides = new Map<string, boolean>();
  if (leftRight.length >= 2) {
    const isChase = /(chase|run|running|पीछा|दौड़|भाग)/i.test(text);
    if (!isChase) {
      flipOverrides.set(leftRight[0].id, false);
      flipOverrides.set(leftRight[leftRight.length - 1].id, true);
    }
  }

  let next = layers.map((l) => {
    if (l.kind === 'character_human') {
      const nextFlip = flipOverrides.has(l.id) ? flipOverrides.get(l.id)! : l.flipX;
      const keepExistingExpr =
        l.props.expression === 'crying' ||
        l.props.expression === 'angry' ||
        l.props.expression === 'scared' ||
        l.props.expression === 'laughing';
      const nextExpr =
        !keepExistingExpr && profile.expression && (!l.props.expression || l.props.expression === 'happy')
          ? profile.expression
          : l.props.expression;
      return {
        ...l,
        flipX: nextFlip,
        props: { ...l.props, expression: nextExpr },
      };
    }

    // Keep title_text in the top safe zone so it never blocks faces or TV screens
    if (l.kind === 'title_text') {
      const y0 = l.keyframes[0]?.y ?? 14;
      if (y0 > 24) {
        return {
          ...l,
          keyframes: l.keyframes.map((k) => ({ ...k, y: 14 })),
        };
      }
    }
    return l;
  });

  // Extract 1 or more spoken dialogues into alternating animated speech_bubbles
  const dialogues = extractAllDialogues(text);
  const hasTitleAtTop = next.some((l) => l.kind === 'title_text');
  const totalDlg = dialogues.length;
  dialogues.forEach((dialogue, di) => {
    const alreadyHasSameBubble = next.some(
      (l) =>
        l.kind === 'speech_bubble' &&
        l.props.text &&
        l.props.text.toLowerCase().includes(dialogue.toLowerCase().slice(0, 10))
    );
    if (alreadyHasSameBubble) return;
    const speaker = leftRight[di % Math.max(1, leftRight.length)] ?? next.find((l) => l.kind === 'animal' || l.kind === 'robot');
    const bx = speaker
      ? Math.max(18, Math.min(82, (speaker.keyframes[0]?.x ?? (di % 2 === 0 ? 30 : 70)) + (di % 2 === 0 ? 4 : -4)))
      : di % 2 === 0 ? 34 : 66;
    const by = (hasTitleAtTop ? 31 : 25) + di * 4;
    const tStart = totalDlg > 1 ? di / totalDlg : 0;
    const tShow = Math.min(0.92, tStart + 0.12);
    const tEnd = totalDlg > 1 ? (di + 1) / totalDlg : 1;
    next = [
      ...next,
      {
        id: `dir_dialogue_${di}_${Date.now()}`,
        name: totalDlg > 1 ? `Dialogue ${di + 1}` : 'Dialogue Bubble',
        kind: 'speech_bubble',
        visible: true,
        zIndex: 22 + di,
        size: 18,
        flipX: false,
        props: {
          primaryColor: di % 2 === 0 ? '#FFFFFF' : '#FEF3C7',
          secondaryColor: '#0F172A',
          text: dialogue,
        },
        keyframes: [
          { time: Math.max(0, tStart), x: bx, y: by + 2, scale: 0.72, rotation: 0, opacity: tStart === 0 ? 1 : 0, easing: 'spring' },
          { time: tShow, x: bx, y: by, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: Math.min(1, tEnd), x: bx, y: by - 1, scale: 1, rotation: 0, opacity: di === totalDlg - 1 ? 1 : 0.25, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'float',
          actionSpeed: 0.85,
          actionAmplitude: 0.35,
          trailEffect: 'none',
          squashStretch: false,
        },
      },
    ];
  });

  // Add a punchy top viral hook badge for fact / shorts / reels prompts when no title exists yet
  const isViralFact = /(क्या\s*आप\s*जानते\s*हैं|रोचक\s*तथ्य|did\s+you\s+know|amazing\s+fact|top\s*[35]|secret\s+fact)/i.test(text);
  if (isViralFact) {
    next = next.filter((l) => !(l.kind === 'prop_badge' && /(क्या|जानते|तथ्य|did you know)/i.test(l.name)));
  }
  if (isViralFact && !next.some((l) => l.kind === 'title_text')) {
    const isHindiFact = /[\u0900-\u097F]/.test(text);
    const hookLabel = isHindiFact ? 'रोचक तथ्य' : 'DID YOU KNOW?';
    next = [
      ...next,
      {
        id: `dir_hook_${Date.now()}`,
        name: hookLabel,
        kind: 'title_text',
        visible: true,
        zIndex: 25,
        size: 16,
        flipX: false,
        props: { primaryColor: '#FACC15', secondaryColor: '#0F172A', text: hookLabel },
        keyframes: [
          { time: 0, x: 50, y: 12, scale: 0.85, rotation: 0, opacity: 0, easing: 'spring' },
          { time: 0.14, x: 50, y: 12, scale: 1.04, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 1, x: 50, y: 12, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
        ],
        motionBehavior: { idleAction: 'pulse', actionSpeed: 0.9, actionAmplitude: 0.15, trailEffect: 'none', squashStretch: false },
      },
    ];
  }

  return next;
}

function tintEnvironmentForArc(
  env: SceneEnvironment,
  stage: 'hook' | 'conflict' | 'resolution',
  genre: SceneGenre
): SceneEnvironment {
  // Don't override specialized studio / space / ocean / indoor palettes on conflict
  if (env.groundStyle === 'space' || env.groundStyle === 'ocean') return env;
  if (stage === 'hook') return env;
  if (stage === 'conflict') {
    if (genre === 'emotional' || genre === 'horror' || genre === 'action') {
      return {
        ...env,
        skyTop: '#1E293B',
        skyBottom: '#475569',
        celestialType: genre === 'horror' ? 'moon' : 'none',
        atmosphere: env.atmosphere === 'none' ? (genre === 'action' ? 'speedlines' : 'rain') : env.atmosphere,
        atmosphereIntensity: Math.max(env.atmosphereIntensity, 0.45),
      };
    }
    return {
      ...env,
      skyTop: env.groundStyle === 'floor' ? '#1E293B' : '#0F4C81',
      skyBottom: env.groundStyle === 'floor' ? '#334155' : '#93C5FD',
    };
  }
  // Resolution = uplifting golden hour / warm glow
  return {
    ...env,
    skyTop: env.groundStyle === 'floor' ? '#312E81' : '#C2410C',
    skyBottom: env.groundStyle === 'floor' ? '#4F46E5' : '#FDE68A',
    celestialType: env.groundStyle === 'floor' ? 'none' : 'sun',
    celestialColor: '#FDE047',
    celestialY: 30,
    atmosphere: genre === 'horror' ? 'none' : 'sparkles',
    atmosphereIntensity: genre === 'horror' ? 0 : 0.48,
  };
}

function shouldExpandIntoStoryArc(prompt: string, shotCount: number): boolean {
  if (shotCount !== 1) return false;
  if (/scene\s*\d|सीन\s*\d|shot\s*\d/i.test(prompt)) return false;
  return /(कहानी|story|kahani|सफर|journey|कैसे\s*सीखें|how\s+to|फायदे\s*और\s*नुकसान|pros\s+and\s+cons|\bvs\b|versus|motivational|मोटिवेशनल|नैतिक|moral)/i.test(
    prompt
  );
}

function expandSingleShotToArc(shot: StoryShot, prompt: string, genre: SceneGenre): StoryShot[] {
  const isHindi = detectLanguage(prompt) === 'hi';
  const isProsCons = /(फायदे\s*और\s*नुकसान|pros\s+and\s+cons|\bvs\b|versus)/i.test(prompt);
  const isHowTo = /(कैसे\s*सीखें|how\s+to|tips|टिप्स|guide)/i.test(prompt);

  const stageMeta = isProsCons
    ? [
        { title: isHindi ? 'परिचय' : 'Overview', label: isHindi ? 'परिचय' : 'INTRO', stage: 'hook' as const, trans: 'fade' as ShotTransition },
        { title: isHindi ? 'फायदे' : 'Pros', label: isHindi ? 'फायदे ✓' : 'PROS ✓', stage: 'conflict' as const, trans: 'slide' as ShotTransition },
        { title: isHindi ? 'नुकसान व निष्कर्ष' : 'Cons & Verdict', label: isHindi ? 'निष्कर्ष' : 'VERDICT', stage: 'resolution' as const, trans: 'zoom' as ShotTransition },
      ]
    : isHowTo
      ? [
          { title: isHindi ? 'शुरुआत' : 'Step 1: Start', label: isHindi ? 'स्टेप 1' : 'STEP 1', stage: 'hook' as const, trans: 'fade' as ShotTransition },
          { title: isHindi ? 'अभ्यास व तरीका' : 'Step 2: Practice', label: isHindi ? 'स्टेप 2' : 'STEP 2', stage: 'conflict' as const, trans: 'wipe' as ShotTransition },
          { title: isHindi ? 'सफल परिणाम' : 'Step 3: Result', label: isHindi ? 'सफलता' : 'RESULT', stage: 'resolution' as const, trans: 'zoom' as ShotTransition },
        ]
      : [
          { title: isHindi ? 'शुरुआत' : 'Beginning', label: isHindi ? 'भाग 1' : 'ACT 1', stage: 'hook' as const, trans: 'fade' as ShotTransition },
          { title: isHindi ? 'मोड़ व संघर्ष' : 'Turning Point', label: isHindi ? 'भाग 2' : 'ACT 2', stage: 'conflict' as const, trans: 'slide' as ShotTransition },
          { title: isHindi ? 'सफल अंत' : 'Resolution', label: isHindi ? 'सीख / अंत' : 'ENDING', stage: 'resolution' as const, trans: 'zoom' as ShotTransition },
        ];

  const profile = getGenreProfile(genre);
  const cleanPrompt = cleanNarrationText(prompt);

  return stageMeta.map((meta, idx) => {
    const baseLayers: SceneLayer[] = shot.layers
      .filter((l) => l.kind !== 'title_text' && !(l.kind === 'prop_badge' && /(फायदे|नुकसान|pros|cons|vs)/i.test(l.name)))
      .map((l) => {
        const cloned: SceneLayer = {
          ...l,
          id: `${l.id}_arc${idx}`,
          props: { ...l.props },
          keyframes: l.keyframes.map((k) => ({ ...k })),
          motionBehavior: { ...l.motionBehavior },
        };
        if (cloned.kind === 'character_human') {
          if (idx === 1) {
            cloned.props.expression = genre === 'emotional' || genre === 'horror' ? 'sad' : 'focused';
            cloned.motionBehavior.idleAction = cloned.motionBehavior.idleAction === 'none' ? 'walk' : cloned.motionBehavior.idleAction;
          } else if (idx === 2) {
            cloned.props.expression = genre === 'horror' ? 'surprised' : 'excited';
            cloned.motionBehavior.idleAction = 'wave';
          }
        }
        return cloned;
      });

    // Place a crisp stage header title in the top safe zone
    baseLayers.push({
      id: `arc_title_${idx}_${Date.now()}`,
      name: meta.label,
      kind: 'title_text',
      visible: true,
      zIndex: 24,
      size: 15,
      flipX: false,
      props: {
        primaryColor: '#FFFFFF',
        secondaryColor: '#0F172A',
        text: meta.label,
      },
      keyframes: [
        { time: 0, x: 50, y: 12, scale: 0.9, rotation: 0, opacity: 0, easing: 'easeOut' },
        { time: 0.15, x: 50, y: 12, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
        { time: 1, x: 50, y: 12, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      ],
      motionBehavior: {
        idleAction: 'none',
        actionSpeed: 1,
        actionAmplitude: 0,
        trailEffect: 'none',
        squashStretch: false,
      },
    });

    const voText =
      idx === 0
        ? cleanPrompt
        : idx === 1
          ? isProsCons
            ? isHindi
              ? 'आइए अब इसके मुख्य फायदों और पहलुओं को समझते हैं।'
              : 'Now let us explore the key advantages and turning points.'
            : isHowTo
              ? isHindi
                ? 'नियमित अभ्यास और सही तकनीक से तेजी से सुधार होता है।'
                : 'With consistent practice and the right steps, progress speeds up.'
              : isHindi
                ? 'लेकिन रास्ते में बड़ी चुनौती आई, जिससे सब कुछ बदल गया।'
                : 'Then came a turning point that put everything to the test.'
          : isProsCons
            ? isHindi
              ? 'सही समझ और संतुलन के साथ ही सबसे अच्छा परिणाम मिलता है।'
              : 'Balance and smart choices always lead to the best result.'
            : isHowTo
              ? isHindi
                ? 'लगातार मेहनत करने से आपको शानदार सफलता जरूर मिलेगी।'
                : 'Stay consistent and you will achieve an amazing outcome.'
              : isHindi
                ? 'आखिरकार सच्चाई और मेहनत की ही जीत हुई।'
                : 'In the end, honesty and determination won the day.';

    return {
      ...shot,
      id: `${shot.id}_arc_${idx + 1}`,
      title: meta.title,
      prompt: cleanPrompt,
      duration: Math.max(3.5, Math.min(6, shot.duration)),
      transition: meta.trans,
      environment: tintEnvironmentForArc(shot.environment, meta.stage, genre),
      camera: profile.buildCamera(idx, 3),
      layers: baseLayers,
      voiceover: buildVoiceover(voText, profile),
    };
  });
}

/**
 * Wave 4 Advanced Offline Director — upgrades any locally generated scene with:
 * - Story-arc auto-expansion (for story / explainer / pros-cons / how-to prompts)
 * - Quoted & Hindi/English dialogue extraction → animated speech bubbles
 * - Emotion-aware camera choreography, transitions, BGM mood, and visual style
 * - Paired character facing direction + expression matching
 * - Clean narration-ready voiceover tracks on every shot
 */
export function applyOfflineFilmDirection(
  scene: AnimationScene,
  originalPrompt: string
): AnimationScene {
  const globalGenre = detectSceneGenre(originalPrompt);
  const globalProfile = getGenreProfile(globalGenre);

  let shots: StoryShot[] =
    scene.shots && scene.shots.length > 0
      ? scene.shots.map((s) => ({ ...s, layers: [...s.layers] }))
      : [
          {
            id: 'shot_1',
            title: scene.title || 'Scene 1',
            prompt: originalPrompt,
            duration: scene.duration,
            transition: globalProfile.transition,
            environment: scene.environment,
            camera: scene.camera,
            layers: scene.layers,
            voiceover: scene.voiceover,
          },
        ];

  // 1. Expand single-shot story/tutorial/comparison prompts into a 3-act visual arc
  if (shouldExpandIntoStoryArc(originalPrompt, shots.length)) {
    shots = expandSingleShotToArc(shots[0], originalPrompt, globalGenre);
  }

  // 2. Direct every shot independently using its own emotional/genre cues
  const directedShots = shots.map((shot, idx) => {
    const shotText = shot.prompt || originalPrompt;
    const genre = detectSceneGenre(shotText);
    const effectiveGenre = genre === 'neutral' ? globalGenre : genre;
    const profile = getGenreProfile(effectiveGenre);

    const hasCustomCamera =
      Math.abs(shot.camera.panXEnd - shot.camera.panXStart) >= 2.5 ||
      Math.abs(shot.camera.zoomEnd - shot.camera.zoomStart) >= 0.1 ||
      shot.camera.shake > 0;
    const camera = hasCustomCamera ? shot.camera : profile.buildCamera(idx, shots.length);

    let environment = { ...shot.environment };
    if (
      profile.atmosphere &&
      environment.atmosphere === 'none' &&
      environment.groundStyle !== 'space' &&
      !(profile.atmosphere === 'rain' && environment.groundStyle === 'floor')
    ) {
      environment = {
        ...environment,
        atmosphere: profile.atmosphere,
        atmosphereIntensity: profile.atmosphereIntensity ?? 0.4,
      };
    }

    // Automatic weather & time-of-day grading for outdoor scenes
    if (environment.groundStyle !== 'floor' && environment.groundStyle !== 'space') {
      if (/(बारिश|बरसात|तूफान|rain|storm|monsoon)/i.test(shotText)) {
        environment = { ...environment, skyTop: '#1E293B', skyBottom: '#475569', atmosphere: 'rain', atmosphereIntensity: 0.72 };
      } else if (/(बर्फबारी|हिमपात|snowfall|snow)/i.test(shotText)) {
        environment = { ...environment, skyTop: '#334155', skyBottom: '#CBD5E1', atmosphere: 'snow', atmosphereIntensity: 0.7 };
      } else if (/(शाम|सूर्यास्त|sunset|evening)/i.test(shotText)) {
        environment = { ...environment, skyTop: '#7C2D12', skyBottom: '#FDBA74', celestialType: 'sun', celestialY: 34, celestialColor: '#FB923C' };
      } else if (/(सुबह|सूर्योदय|sunrise|morning)/i.test(shotText)) {
        environment = { ...environment, skyTop: '#0284C7', skyBottom: '#FDE68A', celestialType: 'sun', celestialY: 28, celestialColor: '#FDE047' };
      }
    }

    // Viral reel/fact opening punch-in zoom camera
    const isViralHookShot =
      idx === 0 && /(क्या\s*आप\s*जानते\s*हैं|रोचक\s*तथ्य|बड़ा\s*खुलासा|सच\s*जानिए|did\s+you\s+know|amazing\s+fact|top\s*[35]|5\s*tips|secret|how\s+to|reels|shorts)/i.test(shotText);
    const finalCamera = isViralHookShot
      ? { zoomStart: 1.14, zoomEnd: 1.0, panXStart: 0, panXEnd: 0, panYStart: -1, panYEnd: 0, shake: 0 }
      : camera;

    const layers = choreographActorsAndText(shot.layers, effectiveGenre, shotText);
    const voiceover =
      shot.voiceover && shot.voiceover.text?.trim()
        ? shot.voiceover
        : buildVoiceover(shotText, profile);

    return {
      ...shot,
      transition: shot.transition && shot.transition !== 'cut' ? shot.transition : profile.transition,
      environment,
      camera: finalCamera,
      layers,
      voiceover,
    };
  });

  const activeIdx = Math.min(scene.activeShotIndex ?? 0, directedShots.length - 1);
  const active = directedShots[activeIdx];
  const totalDuration = directedShots.reduce((sum, s) => sum + (s.duration || 4), 0);

  const explicitHappy = /\b(happy|funny|comedy|party|dance|celebration|birthday|holi|diwali|fun)\b|खुश|हंस|मजेदार|पार्टी|डांस|दिवाली|होली/i.test(originalPrompt);
  const nextBgmMood =
    scene.bgmMood === 'auto' || (scene.bgmMood === 'happy' && globalGenre !== 'neutral' && globalGenre !== 'comedy' && !explicitHappy)
      ? globalProfile.bgmMood
      : scene.bgmMood;

  return {
    ...scene,
    duration: scene.shots && scene.shots.length === directedShots.length ? scene.duration : totalDuration,
    bgmMood: nextBgmMood,
    visualStyle:
      scene.visualStyle === 'cartoon' && globalProfile.visualStyle
        ? globalProfile.visualStyle
        : scene.visualStyle,
    environment: active.environment,
    camera: active.camera,
    layers: active.layers,
    voiceover: active.voiceover,
    shots: directedShots,
    activeShotIndex: activeIdx,
    updatedAt: Date.now(),
  };
}
