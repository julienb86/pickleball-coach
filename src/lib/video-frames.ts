// Still frames taken from a filmed exercise, for the analysis by Claude.
// Claude does not read videos: it gets short bursts of consecutive frames
// (6 frames at 8 per second, about 0.6 s) spread over the whole video, so it
// sees complete strokes rather than isolated moments.

import { Platform } from "react-native";
import { createVideoPlayer, type VideoPlayer } from "expo-video";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/**
 * 16 bursts x 6 frames = 96 frames, about 75 k tokens: around 0.50 $ per
 * video with Claude Opus 5.5. Changing these numbers needs only an update of
 * the app (eas update), not a new build.
 */
export const BURSTS = 16;
export const FRAMES_PER_BURST = 6;
const FRAMES_PER_SECOND = 8;
/** Wide enough to see the paddle face and the feet, light enough to upload fast. */
const FRAME_WIDTH = 1024;
/** Skip the first and last seconds: the coach is usually walking to/from the phone. */
const EDGE_MARGIN_S = 2;

export type ExtractedFrame = {
  burst: number;
  frame: number;
  timeMs: number;
  base64: string;
};

/** Times (in seconds) of every frame, burst by burst. */
export function burstTimes(durationS: number): number[][] {
  const window = (FRAMES_PER_BURST - 1) / FRAMES_PER_SECOND;
  const margin = durationS > 4 * EDGE_MARGIN_S + window ? EDGE_MARGIN_S : 0;
  const usable = Math.max(durationS - 2 * margin - window, 0);
  return Array.from({ length: BURSTS }, (_, b) => {
    const start = margin + (usable * (b + 0.5)) / BURSTS;
    return Array.from({ length: FRAMES_PER_BURST }, (_, f) =>
      Math.min(start + f / FRAMES_PER_SECOND, Math.max(durationS - 0.05, 0)),
    );
  });
}

/** "b03_f2_45250ms.jpg": the Edge Function reads the burst and time back from the name. */
export function frameFileName(frame: Pick<ExtractedFrame, "burst" | "frame" | "timeMs">): string {
  const burst = String(frame.burst).padStart(2, "0");
  return `b${burst}_f${frame.frame}_${frame.timeMs}ms.jpg`;
}

function waitUntilReady(player: VideoPlayer, timeoutMs = 20000): Promise<void> {
  if (player.status === "readyToPlay") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      subscription.remove();
      reject(new Error("La vidéo met trop de temps à s'ouvrir"));
    }, timeoutMs);
    const subscription = player.addListener("statusChange", ({ status, error }) => {
      if (status === "readyToPlay") {
        clearTimeout(timer);
        subscription.remove();
        resolve();
      } else if (status === "error") {
        clearTimeout(timer);
        subscription.remove();
        reject(new Error(error?.message ?? "La vidéo n'a pas pu être lue"));
      }
    });
  });
}

/**
 * On Android, expo-video reads the frames with MediaMetadataRetriever after
 * removing "file://" without decoding the rest. A path with encoded
 * characters is then not found ("... .mp4 does not exist"): this happens in
 * Expo Go, whose cache folder is named like "%40owner%2Fslug" and appears as
 * "%2540owner%252Fslug" in the URI. The decoded URI is the real path there.
 * Playback still needs the original URI (the player decodes it itself).
 */
function thumbnailUri(videoUri: string): string {
  if (Platform.OS !== "android" || !videoUri.startsWith("file://") || !videoUri.includes("%")) return videoUri;
  try {
    return `file://${decodeURIComponent(videoUri.slice("file://".length))}`;
  } catch {
    return videoUri;
  }
}

/**
 * Takes the bursts out of a local video and hands each frame (JPEG, base64)
 * to onFrame as soon as it is ready, so the caller can upload it right away
 * instead of holding ~100 pictures in memory.
 */
export async function extractBursts(
  videoUri: string,
  durationHintS: number | null,
  onFrame: (frame: ExtractedFrame) => Promise<void>,
): Promise<{ durationS: number; count: number }> {
  const player = createVideoPlayer(videoUri);
  const framesUri = thumbnailUri(videoUri);
  // Only used to read frames: it never plays, so it is not waited for.
  const framesPlayer = framesUri === videoUri ? player : createVideoPlayer(framesUri);
  try {
    player.muted = true;
    await waitUntilReady(player);
    const durationS = player.duration > 0 ? player.duration : (durationHintS ?? 0);
    if (durationS < 5) throw new Error("La vidéo est trop courte (5 secondes minimum)");

    let count = 0;
    const bursts = burstTimes(durationS);
    for (let b = 0; b < bursts.length; b++) {
      const thumbnails = await framesPlayer.generateThumbnailsAsync(bursts[b], { maxWidth: FRAME_WIDTH });
      for (let f = 0; f < thumbnails.length; f++) {
        const image = await ImageManipulator.manipulate(thumbnails[f]).renderAsync();
        const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
        if (!saved.base64) continue;
        const timeMs = Math.round(bursts[b][f] * 1000);
        await onFrame({ burst: b, frame: f, timeMs, base64: saved.base64 });
        count++;
      }
    }
    if (count === 0) throw new Error("Aucune image n'a pu être extraite de la vidéo");
    return { durationS, count };
  } finally {
    player.release();
    if (framesPlayer !== player) framesPlayer.release();
  }
}
