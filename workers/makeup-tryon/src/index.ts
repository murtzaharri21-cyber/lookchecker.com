interface MakeupWorkerEnv {
  AI: {
    run(
      model: string,
      input: { multipart: { body: ReadableStream<Uint8Array> | null; contentType: string } },
    ): Promise<{ image: string }>;
  };
  ALLOWED_ORIGINS: string;
}

const model = "@cf/black-forest-labs/flux-2-klein-9b";
const maximumPhotoBytes = 1_000_000;
const makeupColorPattern = /^#[0-9a-fA-F]{6}$/;

const finishPrompts: Record<string, string> = {
  everyday: "subtle everyday makeup with a natural base, softly blended eyeshadow, delicate lash-line definition, natural blush, and a sheer lip color",
  defined: "polished soft-glam makeup with a natural skin finish, softly defined eyes, blended blush, and a gently defined lip",
  playful: "playful colorful makeup with expressive but tasteful eyeshadow, softly blended blush, and a vivid lip color",
};

const palettePrompts: Record<string, string> = {
  personal: "Choose restrained colors that harmonize with the original photo; do not infer skin tone or undertone.",
  warm: "Use warm peach, terracotta, or warm-rose makeup tones.",
  cool: "Use cool rose, mauve, or berry makeup tones.",
  bright: "Use a bright, vivid accent color while keeping the rest of the makeup balanced.",
};

function responseHeaders(origin: string): HeadersInit {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}

function jsonResponse(origin: string, message: string, status: number): Response {
  return Response.json({ error: message }, { status, headers: responseHeaders(origin) });
}

function getJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const startOfFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;

  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset];
    offset += 1;
    if (marker === undefined) return null;
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return null;

    const segmentLength = (bytes[offset] << 8) | bytes[offset + 1];
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return null;
    if (startOfFrameMarkers.has(marker)) {
      if (offset + 7 > bytes.length) return null;
      const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
      const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
      return width > 0 && height > 0 ? { width, height } : null;
    }
    offset += segmentLength;
  }
  return null;
}

function getOutputDimensions(width: number, height: number): { width: number; height: number } | null {
  const longerSide = Math.max(width, height);
  const shorterSide = Math.min(width, height);
  if (longerSide / shorterSide > 4) return null;
  const scale = 1024 / longerSide;
  return {
    width: Math.max(256, Math.round(width * scale)),
    height: Math.max(256, Math.round(height * scale)),
  };
}

function isMakeupColor(value: FormDataEntryValue | null): value is string {
  return typeof value === "string" && makeupColorPattern.test(value);
}

const makeupWorker = {
  async fetch(request: Request, env: MakeupWorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
    }

    const origin = request.headers.get("Origin");
    const allowedOrigins = env.ALLOWED_ORIGINS.split(",").map((item) => item.trim()).filter(Boolean);
    if (!origin || !allowedOrigins.includes(origin)) {
      return Response.json({ error: "This origin is not allowed." }, { status: 403 });
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: responseHeaders(origin) });
    }
    if (url.pathname !== "/try-on") return jsonResponse(origin, "Endpoint not found.", 404);
    if (request.method !== "POST") return jsonResponse(origin, "Use POST for an AI preview.", 405);

    const contentLength = Number(request.headers.get("Content-Length") ?? 0);
    if (contentLength > maximumPhotoBytes + 20_000) {
      return jsonResponse(origin, "The resized photo is too large.", 413);
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonResponse(origin, "Send the photo as multipart form data.", 400);
    }

    const photo = form.get("photo");
    const finish = form.get("finish");
    const palette = form.get("palette");
    const blushColor = form.get("blushColor");
    const eyesColor = form.get("eyesColor");
    const lipColor = form.get("lipColor");
    if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size === 0 || photo.size > maximumPhotoBytes) {
      return jsonResponse(origin, "Send a resized JPEG photo under 1 MB.", 400);
    }
    if (typeof finish !== "string" || !finishPrompts[finish] || typeof palette !== "string" || !palettePrompts[palette]) {
      return jsonResponse(origin, "Choose a supported makeup finish and color direction.", 400);
    }
    if (!isMakeupColor(blushColor) || !isMakeupColor(eyesColor) || !isMakeupColor(lipColor)) {
      return jsonResponse(origin, "Choose a valid color for blush, eyes, and lips.", 400);
    }

    const photoBytes = new Uint8Array(await photo.arrayBuffer());
    const dimensions = getJpegDimensions(photoBytes);
    if (!dimensions || dimensions.width >= 512 || dimensions.height >= 512) {
      return jsonResponse(origin, "The photo must be resized to less than 512 by 512 pixels.", 400);
    }
    const outputDimensions = getOutputDimensions(dimensions.width, dimensions.height);
    if (!outputDimensions) {
      return jsonResponse(origin, "Use a portrait or square photo for this preview.", 400);
    }

    const prompt = [
      `Edit image 0 by applying ${finishPrompts[finish]}.`,
      palettePrompts[palette],
      `Use blush color ${blushColor}, eyeshadow color ${eyesColor}, and lip color ${lipColor} as the user's selected color references.`,
      "Keep the same person recognizable and preserve their facial identity, face shape, eyes, nose, lips, hair, pose, crop, lighting, and background.",
      "Preserve real skin texture. Do not lighten or darken skin, retouch skin, alter age or facial structure, or add text.",
      "Make only a realistic makeup change.",
    ].join(" ");

    const modelForm = new FormData();
    modelForm.set("input_image_0", new Blob([photoBytes], { type: "image/jpeg" }), "portrait.jpg");
    modelForm.set("prompt", prompt);
    modelForm.set("width", String(outputDimensions.width));
    modelForm.set("height", String(outputDimensions.height));
    const serializedForm = new Response(modelForm);
    const contentType = serializedForm.headers.get("Content-Type");
    if (!contentType) return jsonResponse(origin, "Could not prepare the AI request.", 500);

    let result: { image: string };
    try {
      result = await env.AI.run(model, {
        multipart: { body: serializedForm.body, contentType },
      });
    } catch (error) {
      console.error("Workers AI makeup inference failed:", error instanceof Error ? error.message : "Unknown inference error");
      return jsonResponse(origin, "The free AI allowance may be used up, or the service may be temporarily unavailable. Try again after the daily reset.", 503);
    }

    if (typeof result.image !== "string" || !result.image) {
      return jsonResponse(origin, "The AI service returned an invalid image.", 502);
    }
    const base64 = result.image.replace(/^data:image\/[^;]+;base64,/i, "");
    let imageBuffer: ArrayBuffer;
    try {
      const binary = atob(base64);
      imageBuffer = new ArrayBuffer(binary.length);
      const imageBytes = new Uint8Array(imageBuffer);
      for (let index = 0; index < binary.length; index += 1) imageBytes[index] = binary.charCodeAt(index);
    } catch {
      return jsonResponse(origin, "The AI service returned an invalid image.", 502);
    }
    return new Response(imageBuffer, {
      status: 200,
      headers: {
        ...responseHeaders(origin),
        "Content-Type": "image/png",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};

export default makeupWorker;
