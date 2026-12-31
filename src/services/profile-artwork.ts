import { captureRef } from "react-native-view-shot";
import { randomUUID } from "expo-crypto";
import { apiFetch, currentSessionGeneration } from "./apiClient";
import {
  createUploadIntent,
  putUploadFile,
  type ProfileImageKind,
} from "./profile-media";
import {
  normalizeAppearance,
  type ProfileAppearance,
} from "./profile-preferences";
import type { SelfProfileResponse } from "@/types/api";

export type ArtworkEntry = {
  publishedUrl: string;
  sourceUrl?: string | null;
  shape?: "circle" | "rounded";
  frameOverlay?: { frameId: string; url: string; inset: number } | null;
  editor: { client: "web" | "mobile"; state: Partial<ProfileAppearance> };
};
export type ProfileArtwork = {
  schemaVersion: 1;
  avatar?: ArtworkEntry;
  cover?: ArtworkEntry;
};
export type ArtworkCapture = { base: Uint8Array; frame?: Uint8Array };

export async function captureArtwork(
  view: Parameters<typeof captureRef>[0],
  kind: ProfileImageKind,
): Promise<Uint8Array> {
  const uri = await captureRef(view, {
    format: "png",
    quality: 1,
    result: "tmpfile",
    width: kind === "cover" ? 1200 : 600,
    height: kind === "cover" ? 300 : 600,
  });
  try {
    // expo-file-system File works on native; browser snapshots return data/blob URIs.
    if (uri.startsWith("file:") || uri.startsWith("/")) {
      const { File } = await import("expo-file-system");
      return await new File(uri).bytes();
    }
    return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  } finally {
    const { releaseCapture } = await import("react-native-view-shot");
    releaseCapture(uri);
  }
}

export function editorAppearance(
  local: ProfileAppearance,
  artwork: ProfileArtwork | null | undefined,
  kind: ProfileImageKind,
  url?: string | null,
) {
  const entry = artwork?.[kind];
  if (!entry || entry.publishedUrl !== url) return local;
  if (entry.editor.client === "mobile")
    return normalizeAppearance({ ...local, ...entry.editor.state });
  return normalizeAppearance(
    kind === "cover"
      ? {
          ...local,
          coverMode: "photo",
          coverShape: "none",
          coverShapeAsset: null,
          coverTextVisible: false,
        }
      : {
          ...local,
          avatarMode: "photo",
          avatarShape: entry.shape || "circle",
          avatarFrameUsePalette: false,
        },
  );
}

export async function publishArtwork(
  userId: string,
  kind: ProfileImageKind,
  appearance: ProfileAppearance,
  captures: ArtworkCapture,
  snapshot: SelfProfileResponse,
  frameId: string,
  sourceUrl: string | null,
): Promise<SelfProfileResponse> {
  const generation = currentSessionGeneration();
  const guard = () => {
    if (generation !== currentSessionGeneration())
      throw new Error("Phiên đăng nhập đã thay đổi.");
  };
  if (
    !snapshot.editableFields.includes("profile.artwork") ||
    String(snapshot.userId) !== userId
  )
    throw new Error("Hãy tải lại hồ sơ để đồng bộ thiết kế.");
  const upload = async (bytes: Uint8Array) => {
    guard();
    const intent = await createUploadIntent(
      kind,
      userId,
      "image/png",
      bytes.length,
    );
    guard();
    await putUploadFile(intent, bytes, "image/png");
    guard();
    return intent.publicUrl;
  };
  const base = await upload(captures.base);
  const frame = captures.frame ? await upload(captures.frame) : null;
  const entry: ArtworkEntry = {
    publishedUrl: base,
    sourceUrl,
    editor: { client: "mobile", state: appearance },
    ...(kind === "avatar"
      ? {
          shape: appearance.avatarShape,
          frameOverlay: frame
            ? { frameId, url: frame, inset: 0 }
            : snapshot.profile.artwork?.avatar?.frameOverlay?.frameId ===
                frameId
              ? snapshot.profile.artwork.avatar.frameOverlay
              : null,
        }
      : {}),
  };
  guard();
  const saved = await apiFetch<SelfProfileResponse>("/api/users/me/profile", {
    method: "PATCH",
    headers: { "Idempotency-Key": randomUUID() },
    body: {
      expectedVersion: snapshot.version,
      profile: {
        [kind === "avatar" ? "avatarUrl" : "coverImageUrl"]: base,
        artwork: {
          ...(snapshot.profile.artwork || { schemaVersion: 1 }),
          [kind]: entry,
        },
      },
    },
  });
  guard();
  const url =
    kind === "avatar" ? saved.profile.avatarUrl : saved.profile.coverImageUrl;
  if (
    !url ||
    !url.startsWith("https://") ||
    saved.profile.artwork?.[kind]?.publishedUrl !== url
  )
    throw new Error("Máy chủ chưa xác nhận thiết kế đã lưu.");
  return saved;
}
