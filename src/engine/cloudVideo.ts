import { Client } from '@gradio/client';
import { normalizePromptText } from './promptParser';
import type { AspectRatio } from '../types/animation';

export const CLOUD_VIDEO_URL_KEY = 'chuha_cloud_video_url_v1';
export const CLOUD_VIDEO_STYLE_KEY = 'chuha_cloud_video_style_v1';

export type CloudVideoStyle = '2d_cartoon' | 'anime' | 'storybook' | 'pixar_3d' | 'watercolor';

export interface CloudVideoStyleOption {
  value: CloudVideoStyle;
  label: string;
  positiveTags: string;
  negativeTags: string;
}

export const CLOUD_VIDEO_STYLES: CloudVideoStyleOption[] = [
  {
    value: '2d_cartoon',
    label: '2D Cartoon',
    positiveTags:
      'vibrant 2d cartoon animation, clean bold outlines, cel shaded, smooth motion, colorful flat background, studio quality, expressive characters',
    negativeTags:
      'photorealistic, blurry, low quality, distorted, extra limbs, watermark, text, logo, static image, flickering',
  },
  {
    value: 'anime',
    label: 'Anime',
    positiveTags:
      'high quality anime animation, studio ghibli and makoto shinkai inspired lighting, crisp lineart, vibrant colors, cinematic composition, fluid movement',
    negativeTags:
      'western comic, photorealistic, blurry, bad anatomy, extra fingers, lowres, watermark, text, dark muddy colors',
  },
  {
    value: 'storybook',
    label: 'Storybook',
    positiveTags:
      'whimsical children storybook illustration animation, soft pastel lighting, hand drawn charm, warm atmosphere, detailed cozy background, gentle motion',
    negativeTags:
      'scary, gritty, photorealistic, blurry, watermark, text, deformed, low quality, harsh neon',
  },
  {
    value: 'pixar_3d',
    label: '3D Animation',
    positiveTags:
      'cute stylized 3d animated movie shot, soft global illumination, expressive cartoon characters, rich textures, depth of field, vibrant colors, smooth animation',
    negativeTags:
      'ugly, deformed, realistic human skin, blurry, low quality, watermark, text, flickering, distorted face',
  },
  {
    value: 'watercolor',
    label: 'Watercolor',
    positiveTags:
      'animated watercolor painting, soft brush strokes, dreamy paper texture, gentle flowing colors, artistic indie animation film, warm light',
    negativeTags:
      '3d cgi, harsh digital edges, photorealistic, blurry, muddy, watermark, text, low quality',
  },
];

export interface CloudVideoProgress {
  stage: 'preparing' | 'connecting' | 'generating' | 'downloading' | 'done';
  message: string;
}

export interface CloudVideoResult {
  blob: Blob;
  url: string;
  enhancedPrompt: string;
  prompt: string;
  style: CloudVideoStyle;
  aspectRatio: AspectRatio;
  durationSec: number;
  engineLabel: string;
}

const HINGLISH_TO_ENGLISH_TERMS: Array<[RegExp, string]> = [
  [/\bchuha\b|\bchuhia\b|\bchooha\b|\bchua\b/gi, 'cute little mouse'],
  [/\bbilli\b|\bcatto\b/gi, 'cute cat'],
  [/\bkutta\b|\bpilla\b/gi, 'happy dog'],
  [/\bsher\b/gi, 'lion'],
  [/\bbagh\b/gi, 'tiger'],
  [/\bhathi\b|\bhaathi\b/gi, 'elephant'],
  [/\bbandar\b/gi, 'playful monkey'],
  [/\bkhargosh\b/gi, 'rabbit'],
  [/\bbhalu\b/gi, 'bear'],
  [/\bgaay\b|\bgai\b/gi, 'cow'],
  [/\bghoda\b/gi, 'horse'],
  [/\bmachli\b|\bmachhli\b/gi, 'colorful fish'],
  [/\bchidiya\b|\bpakshi\b/gi, 'bird'],
  [/\bladka\b|\bbal\b/gi, 'young boy'],
  [/\bladki\b/gi, 'young girl'],
  [/\bbacche\b|\bbachche\b|\bbache\b/gi, 'happy children'],
  [/\bdost\b|\bdoston\b/gi, 'friends'],
  [/\bmummy\b|\bmaa\b|\bmata\b/gi, 'mother'],
  [/\bpapa\b|\bpita\b/gi, 'father'],
  [/\bpaneer\b|\bcheej\b/gi, 'yellow cheese'],
  [/\bpatang\b/gi, 'colorful kite'],
  [/\bdiya\b|\bdeepak\b/gi, 'glowing clay lamp'],
  [/\bped\b|\bvriksh\b/gi, 'big green tree'],
  [/\bphool\b/gi, 'blooming flowers'],
  [/\bghar\b|\bmakan\b/gi, 'cozy house'],
  [/\bgaon\b|\bgaav\b/gi, 'sunny Indian village'],
  [/\bshahar\b/gi, 'bright city street'],
  [/\bbazar\b|\bbaazaar\b/gi, 'lively market'],
  [/\bnadi\b|\bdarya\b/gi, 'sparkling river'],
  [/\bsamudra\b|\bsagar\b/gi, 'blue ocean'],
  [/\bpahad\b|\bparvat\b/gi, 'scenic mountains'],
  [/\bjungle\b|\bjangal\b/gi, 'lush green forest'],
  [/\bbaarish\b|\bbarish\b|\bbarsat\b/gi, 'falling rain'],
  [/\bbarf\b/gi, 'falling snow'],
  [/\bsubah\b/gi, 'bright morning sunlight'],
  [/\bshaam\b|\bsham\b/gi, 'golden sunset'],
  [/\braat\b/gi, 'starry night'],
  [/\bchand\b/gi, 'glowing moon'],
  [/\bsuraj\b/gi, 'bright warm sun'],
  [/\bkhush\b|\bkhushi\b/gi, 'happy smiling'],
  [/\budas\b|\budaas\b/gi, 'sad emotional'],
  [/\bgussa\b/gi, 'angry expression'],
  [/\bbhag raha hai\b|\bbhag rahi hai\b|\bbhag rahe hain\b|\bbhagna\b|\bbhag\b/gi, 'running fast'],
  [/\bnach raha hai\b|\bnach rahi hai\b|\bnach rahe hain\b|\bnachna\b|\bdance\b/gi, 'dancing joyfully'],
  [/\bchal raha hai\b|\bchal rahi hai\b|\bchal rahe hain\b/gi, 'walking'],
  [/\bkhel raha hai\b|\bkhel rahi hai\b|\bkhel rahe hain\b/gi, 'playing happily'],
  [/\bkha raha hai\b|\bkha rahi hai\b|\bkha rahe hain\b/gi, 'eating'],
  [/\bud raha hai\b|\bud rahi hai\b|\bud rahe hain\b/gi, 'flying through the sky'],
  [/\btair raha hai\b|\btair rahi hai\b|\btair rahe hain\b/gi, 'swimming'],
  [/\bpadh raha hai\b|\bpadh rahi hai\b/gi, 'reading a book'],
  [/\bgaadi\b|\bgadi\b/gi, 'car'],
  [/\bbike\b/gi, 'motorcycle'],
  [/\bcycle\b/gi, 'bicycle'],
  [/\bhawai jahaj\b|\bjahaj\b/gi, 'airplane'],
  [/\baur\b/gi, 'and'],
  [/\bke saath\b|\bsaath\b/gi, 'together with'],
  [/\bmein\b|\bme\b/gi, 'in'],
  [/\bpar\b|\bpe\b/gi, 'on'],
  [/\bek\b/gi, 'a'],
  [/\bdo\b/gi, 'two'],
  [/\bteen\b/gi, 'three'],
  [/\bchar\b/gi, 'four'],
  [/\bbahut\b/gi, 'very'],
  [/\bbada\b|\bbadi\b/gi, 'big'],
  [/\bchota\b|\bchhoti\b|\bchhota\b/gi, 'small cute'],
  [/\blal\b|\blaala?\b/gi, 'red'],
  [/\bneela\b|\bnila\b/gi, 'blue'],
  [/\bhara\b/gi, 'green'],
  [/\bpeela\b|\bpila\b/gi, 'yellow'],
  [/\bsafed\b/gi, 'white'],
  [/\bkala\b|\bkaala\b/gi, 'black'],
  [/\bhai\b|\bhain\b|\btha\b|\bthi\b|\bthe\b/gi, ' '],
];

export function normalizeGradioUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function isValidGradioUrl(raw: string): boolean {
  const url = normalizeGradioUrl(raw);
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCloudVideoStyle(style: CloudVideoStyle): CloudVideoStyleOption {
  return CLOUD_VIDEO_STYLES.find((s) => s.value === style) ?? CLOUD_VIDEO_STYLES[0];
}

/**
 * Converts Hindi/Devanagari/Hinglish prompts into vivid English tags that
 * AnimateDiff-Lightning understands clearly on a free Colab/Kaggle T4 GPU.
 */
export function buildVideoPromptForDiffusion(
  rawPrompt: string,
  style: CloudVideoStyle
): { positive: string; negative: string } {
  let working = normalizePromptText(rawPrompt);
  for (const [pattern, replacement] of HINGLISH_TO_ENGLISH_TERMS) {
    working = working.replace(pattern, ` ${replacement} `);
  }
  working = working
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const styleOpt = getCloudVideoStyle(style);
  const subject = working || 'cute little mouse smiling in a sunny green park, gentle motion';
  return {
    positive: `${subject}, ${styleOpt.positiveTags}`,
    negative: styleOpt.negativeTags,
  };
}

export function getDimensionsForAspectRatio(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  // Multiples of 8 sized cleanly for free 15GB T4 GPU VRAM & fast generation.
  if (aspectRatio === '9:16') return { width: 320, height: 576 };
  if (aspectRatio === '1:1') return { width: 512, height: 512 };
  return { width: 576, height: 320 };
}

/**
 * Tests connectivity to the user's free Google Colab / Kaggle Gradio Video link.
 */
export async function testCloudVideoServer(url: string): Promise<{
  ok: boolean;
  message: string;
  endpoint?: string;
}> {
  const cleanUrl = normalizeGradioUrl(url);
  if (!cleanUrl || !isValidGradioUrl(cleanUrl)) {
    return {
      ok: false,
      message: 'Valid https://xxxx.gradio.live link paste karein.',
    };
  }
  try {
    const client = await Client.connect(cleanUrl);
    const api = await client.view_api();
    const names = Object.keys(api.named_endpoints || {});
    const matched =
      names.find((n) => /generate_video|generate|video|animate|predict/i.test(n)) || names[0];
    return {
      ok: true,
      endpoint: matched || '/generate_video',
      message: 'Connected! Free Cloud GPU Video server ready hai.',
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      message: `Connect nahi ho paya (${detail}). Check karein ki Colab/Kaggle cell chal raha hai aur link fresh hai.`,
    };
  }
}

function extractVideoUrlFromPayload(payload: unknown): string | null {
  if (!payload) return null;
  if (typeof payload === 'string') {
    return /^https?:\/\//i.test(payload) || payload.startsWith('data:') ? payload : null;
  }
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const found = extractVideoUrlFromPayload(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.url === 'string' && obj.url) return obj.url;
    if (obj.video) {
      const nested = extractVideoUrlFromPayload(obj.video);
      if (nested) return nested;
    }
    if (obj.data) {
      const nested = extractVideoUrlFromPayload(obj.data);
      if (nested) return nested;
    }
  }
  return null;
}

export async function generateVideoOnCloud(params: {
  prompt: string;
  style: CloudVideoStyle;
  aspectRatio: AspectRatio;
  numFrames?: number;
  serverUrl: string;
  onProgress?: (event: CloudVideoProgress) => void;
}): Promise<CloudVideoResult> {
  const { prompt, style, aspectRatio, serverUrl, onProgress } = params;
  const numFrames = params.numFrames ?? 16;
  const cleanUrl = normalizeGradioUrl(serverUrl);

  if (!cleanUrl || !isValidGradioUrl(cleanUrl)) {
    throw new Error('Pehle Free Cloud GPU ka gradio.live link set karein.');
  }

  onProgress?.({
    stage: 'preparing',
    message: 'Prompt ko animation style ke liye ready kar rahe hain...',
  });

  const { positive, negative } = buildVideoPromptForDiffusion(prompt, style);
  const { width, height } = getDimensionsForAspectRatio(aspectRatio);

  onProgress?.({
    stage: 'connecting',
    message: 'Free Cloud GPU server se connect ho rahe hain...',
  });

  let client: Client;
  try {
    client = await Client.connect(cleanUrl);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Cloud GPU server se connect nahi hua (${detail}). Colab/Kaggle cell on hai ya naya gradio.live link paste karein.`
    );
  }

  const api = await client.view_api().catch(() => null);
  const names = api ? Object.keys(api.named_endpoints || {}) : [];
  const endpoint =
    names.find((n) => /generate_video|generate|animate/i.test(n)) || '/generate_video';

  onProgress?.({
    stage: 'generating',
    message: 'T4 GPU par animation video ban rahi hai (lagbhag 15–30 second)...',
  });

  const args = [positive, negative, width, height, numFrames, 4, 1.5, 0];
  let result: { data?: unknown };
  try {
    result = (await client.predict(endpoint, args)) as { data?: unknown };
  } catch (firstErr) {
    // Fallback if Gradio server expects keyword dict
    try {
      result = (await client.predict(endpoint, {
        prompt: positive,
        negative_prompt: negative,
        width,
        height,
        num_frames: numFrames,
        steps: 4,
        guidance_scale: 1.5,
        seed: 0,
      })) as { data?: unknown };
    } catch {
      const detail = firstErr instanceof Error ? firstErr.message : String(firstErr);
      throw new Error(`Video generate nahi ho paya (${detail}).`);
    }
  }

  const videoUrl = extractVideoUrlFromPayload(result?.data);
  if (!videoUrl) {
    throw new Error('Server ne video file return nahi ki. Colab/Kaggle output check karein.');
  }

  onProgress?.({
    stage: 'downloading',
    message: 'MP4 video phone/browser me load ho rahi hai...',
  });

  const response = await fetch(videoUrl);
  if (!response.ok) {
    throw new Error(`Video download fail ho gaya (HTTP ${response.status}).`);
  }
  const rawBlob = await response.blob();
  const blob =
    rawBlob.type && rawBlob.type.startsWith('video/')
      ? rawBlob
      : new Blob([rawBlob], { type: 'video/mp4' });
  const objectUrl = URL.createObjectURL(blob);

  onProgress?.({ stage: 'done', message: 'Animation video ready hai!' });

  return {
    blob,
    url: objectUrl,
    enhancedPrompt: positive,
    prompt,
    style,
    aspectRatio,
    durationSec: Math.max(2, Math.round(numFrames / 8)),
    engineLabel: 'Free Cloud GPU (AnimateDiff-Lightning)',
  };
}

/**
 * Single ready-to-run cell for Google Colab (Free T4 GPU) or Kaggle (30 hrs/week free GPU).
 * Zero API keys, zero tokens, 0 MB download on mobile!
 */
export function getFreeCloudVideoServerPython(): string {
  return `# Chuha AI — FREE Cloud Animation Video Server (AnimateDiff-Lightning 4-Step)
# Google Colab: Runtime -> Change runtime type -> T4 GPU -> Run this cell
# Kaggle: Settings -> Accelerator -> GPU T4 x2 -> Internet ON -> Run this cell
# Zero API key · Zero tokens · 0 MB download on your phone!

!pip install -q diffusers transformers accelerate safetensors huggingface_hub "imageio[ffmpeg]" gradio

import tempfile
import torch
import gradio as gr
from diffusers import AnimateDiffPipeline, MotionAdapter, EulerDiscreteScheduler
from diffusers.utils import export_to_video
from huggingface_hub import hf_hub_download
from safetensors.torch import load_file

device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.float16 if device == "cuda" else torch.float32
print(f"Loading AnimateDiff-Lightning on {device} (0 MB on your phone)...")

repo = "ByteDance/AnimateDiff-Lightning"
ckpt = "animatediff_lightning_4step_diffusers.safetensors"
base_model = "Lykon/dreamshaper-8"

adapter = MotionAdapter().to(device, dtype)
adapter.load_state_dict(load_file(hf_hub_download(repo, ckpt), device=device))

pipe = AnimateDiffPipeline.from_pretrained(
    base_model,
    motion_adapter=adapter,
    torch_dtype=dtype,
).to(device)

pipe.scheduler = EulerDiscreteScheduler.from_config(
    pipe.scheduler.config,
    timestep_spacing="trailing",
    beta_schedule="linear",
)
pipe.enable_vae_slicing()
pipe.enable_attention_slicing()

def generate_video(
    prompt,
    negative_prompt="blurry, low quality, distorted, watermark, text",
    width=576,
    height=320,
    num_frames=16,
    steps=4,
    guidance_scale=1.5,
    seed=0,
):
    w = max(256, min(640, (int(width) // 8) * 8))
    h = max(256, min(640, (int(height) // 8) * 8))
    frames_count = max(8, min(24, int(num_frames)))
    num_steps = max(4, min(8, int(steps)))
    generator = None
    if seed and int(seed) != 0:
        generator = torch.Generator(device=device).manual_seed(int(seed))
    output = pipe(
        prompt=prompt,
        negative_prompt=negative_prompt,
        width=w,
        height=h,
        num_frames=frames_count,
        guidance_scale=float(guidance_scale),
        num_inference_steps=num_steps,
        generator=generator,
    )
    out_file = tempfile.NamedTemporaryFile(suffix=".mp4", delete=False)
    out_path = out_file.name
    out_file.close()
    export_to_video(output.frames[0], out_path, fps=8)
    return out_path

with gr.Blocks(title="Chuha AI Free Cloud Video Server") as demo:
    gr.Markdown("## Chuha AI Video Server Running! Copy the gradio.live link below.")
    prompt_in = gr.Textbox(label="Prompt")
    neg_in = gr.Textbox(value="blurry, low quality, distorted, watermark, text", label="Negative Prompt")
    width_in = gr.Number(value=576, label="Width")
    height_in = gr.Number(value=320, label="Height")
    frames_in = gr.Slider(8, 24, value=16, step=4, label="Frames")
    steps_in = gr.Slider(4, 8, value=4, step=2, label="Steps")
    cfg_in = gr.Slider(1.0, 3.0, value=1.5, step=0.1, label="Guidance")
    seed_in = gr.Number(value=0, label="Seed (0 = random)")
    btn = gr.Button("Generate Video")
    video_out = gr.Video(label="Generated Animation MP4")
    btn.click(
        fn=generate_video,
        inputs=[prompt_in, neg_in, width_in, height_in, frames_in, steps_in, cfg_in, seed_in],
        outputs=video_out,
        api_name="generate_video",
    )

demo.launch(share=True, debug=False)
`;
}

/**
 * Generates a downloadable .ipynb notebook for Google Colab or Kaggle.
 */
export function buildVideoColabNotebookBlob(): Blob {
  const codeLines = getFreeCloudVideoServerPython()
    .split('\n')
    .map((line, idx, arr) => (idx < arr.length - 1 ? `${line}\n` : line));

  const notebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      accelerator: 'GPU',
      colab: {
        name: 'Chuha_AI_Free_Cloud_Video_Server.ipynb',
        provenance: [],
        gpuType: 'T4',
      },
      kernelspec: {
        display_name: 'Python 3',
        name: 'python3',
      },
      language_info: {
        name: 'python',
      },
    },
    cells: [
      {
        cell_type: 'markdown',
        metadata: {},
        source: [
          '# Chuha AI — Free Cloud Animation Video Server\n',
          '\n',
          '1. **Google Colab:** `Runtime` → `Change runtime type` → **T4 GPU**\n',
          '2. **Kaggle:** `Settings` → `Accelerator` → **GPU T4 x2** → **Internet ON**\n',
          '3. Click **Run** on the cell below (first time takes ~2 minutes to load model).\n',
          '4. Copy the printed **`https://xxxx.gradio.live`** link and paste it into **Chuha AI → Video Studio → Free GPU**.\n',
          '\n',
          'Zero API keys, 0 MB download on your phone, free MP4 animation generation!',
        ],
      },
      {
        cell_type: 'code',
        execution_count: null,
        metadata: {},
        outputs: [],
        source: codeLines,
      },
    ],
  };

  return new Blob([JSON.stringify(notebook, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
}
