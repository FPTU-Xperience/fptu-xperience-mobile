import { ImageIcon, X } from "lucide-react-native";
import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  DEFAULT_PROFILE_APPEARANCE,
  normalizeAppearance,
  PROFILE_PALETTES,
  type ProfileAppearance,
} from "@/services/profile-preferences";
import type {
  CertificateDisplay,
  DisplayChanges,
  ProfileCertificate,
} from "@/services/profile-certificates";
import type { CosmeticInventoryPage } from "@/types/api";
import type { ProfileUser } from "@/types/profile";
import { getApiErrorMessage } from "@/services/apiClient";
import { availableAvatarFrames } from "./avatarFrames";
import AvatarFramePicker from "./AvatarFramePicker";
import { ProfileAvatarArt, ProfileCoverArt } from "./ProfileArt";
import {
  captureArtwork,
  type ArtworkCapture,
} from "@/services/profile-artwork";
import {
  ColorControl,
  NumberControl,
  ProfileButton,
  ProfileChoice,
  profileStyles as p,
} from "./ProfileControls";

type Props = {
  kind: "avatar" | "cover";
  user: ProfileUser;
  appearance: ProfileAppearance;
  inventory: CosmeticInventoryPage | null;
  frameId: string;
  frameReady?: boolean;
  display: CertificateDisplay | null;
  badge?: ProfileCertificate | null;
  resourceError?: string | null;
  onRetryResources?: () => void;
  onClose: () => void;
  onUpload: () => void;
  onSave: (
    appearance: ProfileAppearance,
    frameId: string,
    display: DisplayChanges,
    captures: ArtworkCapture,
  ) => Promise<void>;
};
export default function ProfileDesignModal({
  kind,
  user,
  appearance,
  inventory,
  frameId,
  frameReady = true,
  display,
  badge,
  resourceError,
  onRetryResources,
  onClose,
  onUpload,
  onSave,
}: Props) {
  const [draft, setDraft] = useState(appearance);
  const [frameDraft, setFrame] = useState<string | null>(null);
  const frame = frameDraft ?? frameId;
  const [decoration, setDecoration] = useState<DisplayChanges>(
    badge ? { badgeId: badge.id } : {},
  );
  const [tab, setTab] = useState(
    kind === "avatar" ? "design" : badge ? "badge" : "design",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const baseRef = useRef<ComponentRef<typeof View>>(null);
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  const assetState = useRef(new Map<string, boolean>());
  const assetLoaded = (uri: string, ok: boolean) => {
    assetState.current.set(uri, ok);
  };
  const close = () => {
    if (!lock.current) onClose();
  };
  const patch = (value: Partial<ProfileAppearance>) =>
    setDraft((current) => ({ ...current, ...value }));
  let preview = appearance;
  try {
    preview = normalizeAppearance(draft);
  } catch {
    /* Keep the last saved preview while a hex value is incomplete. */
  }
  const previewDisplay = display
    ? {
        ...display,
        ...decoration,
        badgePng:
          decoration.badgeId === null
            ? null
            : (badge?.badgePng ?? display.badgePng),
        framePng: decoration.frameId === null ? null : display.framePng,
      }
    : null;
  const savedFrame = user.artwork?.avatar?.frameOverlay;
  const preserveFrame = user.artwork?.avatar?.editor.client !== 'mobile' && savedFrame?.frameId === frame && draft.avatarFrameUsePalette === appearance.avatarFrameUsePalette && (!draft.avatarFrameUsePalette || (draft.coverAccent === appearance.coverAccent && draft.coverColor === appearance.coverColor));
  const save = async () => {
    if (lock.current) return;
    try {
      const normalized = normalizeAppearance(draft);
      lock.current = true;
      setBusy(true);
      setError("");
      const uris =
        kind === "cover"
          ? [
              normalized.coverMode === "photo" ? user.coverImageUrl : null,
              shapeAssetUri,
            ]
          : [
              normalized.avatarMode === "photo" ? user.avatarUrl : null,
              !preserveFrame && availableAvatarFrames(inventory).find((item) => item.id === frame)
                ?.assetUrl,
            ];
      if (uris.some((uri) => uri && assetState.current.get(uri) !== true))
        throw new Error("Một lớp ảnh chưa tải xong. Hãy chờ hoặc tải lại ảnh.");
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const base = await captureArtwork(baseRef, kind);
      const frameBytes =
        kind === "avatar" && frame !== "none" && !preserveFrame
          ? await captureArtwork(frameRef, "avatar")
          : undefined;
      await onSave(normalized, frame, decoration, { base, frame: frameBytes });
      onClose();
    } catch (issue) {
      setError(getApiErrorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const tabs =
    kind === "avatar"
      ? [
          ["design", "Thiết kế"],
          ["frame", "Khung avatar"],
        ]
      : [
          ["design", "Nền & họa tiết"],
          ["text", "Nội dung"],
          ["badge", "Huy hiệu"],
        ];
  const ownedShapes = (inventory?.items ?? [])
    .map((item) => item.cosmetic)
    .filter(
      (item) =>
        item.kind === "SHAPE" &&
        typeof item.definition?.assetUrl === "string" &&
        /^https:\/\//.test(item.definition.assetUrl),
    );
  const shapeAssetUri = ownedShapes.find(
    (item) => item.cosmeticId === draft.coverShapeAsset,
  )?.definition?.assetUrl as string | undefined;
  const ownedColors = (inventory?.items ?? [])
    .map((item) => item.cosmetic)
    .filter(
      (item) =>
        item.kind === "COLOR" &&
        [
          item.definition?.background,
          item.definition?.accent,
          item.definition?.ink,
        ].every(
          (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value),
        ),
    );
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={s.header}>
            <View style={s.fill}>
              <Text style={s.title}>
                {kind === "avatar"
                  ? "Tùy chỉnh ảnh đại diện"
                  : "Thiết kế ảnh bìa"}
              </Text>
              <Text style={p.body}>Xem trước thay đổi trước khi lưu.</Text>
            </View>
            <Pressable
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Đóng tùy chỉnh"
              onPress={close}
              style={s.close}
            >
              <X size={23} color="#334B64" />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.content}
          >
            {resourceError && (
              <View style={s.field}>
                <Text role="alert" style={p.error}>
                  {resourceError}
                </Text>
                <ProfileButton
                  secondary
                  label="Tải lại trang trí đã sở hữu"
                  disabled={busy}
                  onPress={() => onRetryResources?.()}
                />
              </View>
            )}
            <View style={s.preview}>
              <View
                ref={baseRef}
                collapsable={false}
                style={
                  kind === "cover"
                    ? { width: 320, height: 80 }
                    : { width: 112, height: 112 }
                }
              >
                {kind === "avatar" ? (
                  <ProfileAvatarArt
                    uri={user.avatarUrl}
                    initials={user.initials}
                    appearance={preview}
                    layer="base"
                    onAssetLoad={assetLoaded}
                    size={112}
                  />
                ) : (
                  <View style={{ width: 320, height: 80 }}>
                    <ProfileCoverArt
                      uri={user.coverImageUrl}
                      appearance={preview}
                      height={80}
                      exporting
                      onAssetLoad={assetLoaded}
                      shapeAssetUri={shapeAssetUri}
                    />
                  </View>
                )}
              </View>
              {kind === "avatar" && (
                <View
                  ref={frameRef}
                  collapsable={false}
                  pointerEvents="none"
                  style={{ position: "absolute", width: 112, height: 112 }}
                >
                  <ProfileAvatarArt
                    initials={user.initials}
                    appearance={preview}
                    frame={availableAvatarFrames(inventory).find(
                      (item) => item.id === frame,
                    )}
                    size={112}
                    layer="frame"
                    published={preserveFrame}
                    frameOverlay={preserveFrame ? savedFrame : null}
                    onAssetLoad={assetLoaded}
                  />
                </View>
              )}
              {kind === 'avatar' && previewDisplay?.framePng && <Image source={{ uri: `data:image/png;base64,${previewDisplay.framePng}` }} pointerEvents="none" contentFit="contain" style={{ position: 'absolute', width: 112, height: 112 }} />}
              {kind === 'cover' && previewDisplay?.badgePng && <View pointerEvents="none" style={{ position: 'absolute', width: 320, height: 80 }}>
                <Image source={{ uri: `data:image/png;base64,${previewDisplay.badgePng}` }} contentFit="contain" style={{ position: 'absolute', left: `${previewDisplay.badgeX}%`, top: `${previewDisplay.badgeY}%`, width: `${previewDisplay.badgeSize}%`, aspectRatio: 1, transform: [{ translateX: '-50%' }, { translateY: '-50%' }] }} />
              </View>}
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onUpload}
              style={s.upload}
            >
              <ImageIcon size={18} color="#A84518" />
              <Text style={s.uploadText}>Tải ảnh lên hoặc chụp ảnh mới</Text>
            </Pressable>
            <Text style={s.help}>
              Thiết kế được xuất thành ảnh và lưu trên tài khoản, đồng bộ giữa
              Web và Mobile. Trang trí chứng chỉ được quản lý riêng.
            </Text>
            <View style={s.tabs}>
              {tabs.map(([key, label]) => (
                <ProfileChoice
                  key={key}
                  label={label}
                  selected={tab === key}
                  onPress={() => setTab(key)}
                  disabled={busy}
                />
              ))}
            </View>
            {kind === "avatar" && tab === "design" && (
              <>
                <Text style={s.section}>Cách hiển thị</Text>
                <View style={p.row}>
                  {[
                    ["photo", "Ảnh cá nhân"],
                    ["initials", "Chữ viết tắt"],
                  ].map(([key, label]) => (
                    <ProfileChoice
                      key={key}
                      label={label}
                      selected={draft.avatarMode === key}
                      onPress={() =>
                        patch({ avatarMode: key as "photo" | "initials" })
                      }
                      disabled={busy}
                    />
                  ))}
                </View>
                <View style={p.row}>
                  {[
                    ["circle", "Hình tròn"],
                    ["rounded", "Bo góc"],
                  ].map(([key, label]) => (
                    <ProfileChoice
                      key={key}
                      label={label}
                      selected={draft.avatarShape === key}
                      onPress={() =>
                        patch({ avatarShape: key as "circle" | "rounded" })
                      }
                      disabled={busy}
                    />
                  ))}
                </View>
                <ColorControl
                  label="Màu nền avatar"
                  value={draft.avatarColor}
                  onChange={(avatarColor) => patch({ avatarColor })}
                  disabled={busy}
                />
                <ColorControl
                  label="Màu chữ avatar"
                  value={draft.avatarInk}
                  onChange={(avatarInk) => patch({ avatarInk })}
                  disabled={busy}
                />
                <Text style={s.section}>Phông chữ avatar</Text>
                <View style={p.row}>
                  {[
                    ["sans", "Hiện đại"],
                    ["serif", "Cổ điển"],
                    ["mono", "Đơn cách"],
                  ].map(([key, label]) => (
                    <ProfileChoice
                      key={key}
                      label={label}
                      selected={draft.avatarFont === key}
                      disabled={busy}
                      onPress={() =>
                        patch({
                          avatarFont: key as ProfileAppearance["avatarFont"],
                        })
                      }
                    />
                  ))}
                </View>
              </>
            )}
            {kind === "avatar" && tab === "frame" && (
              <>
                {!frameReady && (
                  <Text style={p.body}>
                    Chưa tải được tùy chọn khung. Bạn vẫn có thể thay ảnh và
                    thiết kế avatar.
                  </Text>
                )}
                <AvatarFramePicker
                  inventory={inventory}
                  equipped={frame}
                  disabled={busy}
                  avatarUrl={user.avatarUrl ?? null}
                  initials={user.initials}
                  onSelect={(value) => {
                    setFrame(value);
                    setDecoration((current) => ({ ...current, frameId: null }));
                  }}
                />
                <View style={s.switch}>
                  <Text style={p.body}>Đồng bộ khung với bảng màu ảnh bìa</Text>
                  <Switch
                    accessibilityLabel="Đồng bộ màu khung avatar"
                    value={draft.avatarFrameUsePalette}
                    disabled={busy}
                    onValueChange={(avatarFrameUsePalette) =>
                      patch({ avatarFrameUsePalette })
                    }
                  />
                </View>
                {display?.frameId && (
                  <ProfileButton
                    secondary
                    label="Gỡ khung từ chứng chỉ"
                    disabled={busy}
                    onPress={() =>
                      setDecoration((current) => ({
                        ...current,
                        frameId: null,
                      }))
                    }
                  />
                )}
              </>
            )}
            {kind === "cover" && tab === "design" && (
              <>
                <View style={p.row}>
                  <ProfileChoice
                    label="Ảnh đã tải lên"
                    selected={draft.coverMode === "photo"}
                    disabled={busy || !user.coverImageUrl}
                    onPress={() => patch({ coverMode: "photo" })}
                  />
                  <ProfileChoice
                    label="Nền thiết kế"
                    selected={draft.coverMode === "design"}
                    disabled={busy}
                    onPress={() => patch({ coverMode: "design" })}
                  />
                </View>
                <Text style={s.section}>Bảng màu</Text>
                <View style={p.row}>
                  {PROFILE_PALETTES.map((color) => (
                    <ProfileChoice
                      key={color.id}
                      label={color.label}
                      selected={draft.coverPalette === color.id}
                      disabled={busy}
                      onPress={() =>
                        patch({
                          coverMode: "design",
                          coverPalette: color.id,
                          coverColor: color.background,
                          coverInk: color.ink,
                          coverAccent: color.accent,
                        })
                      }
                    />
                  ))}
                  {ownedColors.map((color) => (
                    <ProfileChoice
                      key={color.cosmeticId}
                      label={color.label}
                      selected={draft.coverPalette === color.cosmeticId}
                      disabled={busy}
                      onPress={() =>
                        patch({
                          coverMode: "design",
                          coverPalette: color.cosmeticId,
                          coverColor: color.definition!.background as string,
                          coverInk: color.definition!.ink as string,
                          coverAccent: color.definition!.accent as string,
                        })
                      }
                    />
                  ))}
                </View>
                <ColorControl
                  label="Màu nền ảnh bìa"
                  value={draft.coverColor}
                  onChange={(coverColor) =>
                    patch({ coverColor, coverPalette: "custom" })
                  }
                  disabled={busy}
                />
                <ColorControl
                  label="Màu họa tiết"
                  value={draft.coverAccent}
                  onChange={(coverAccent) => patch({ coverAccent })}
                  disabled={busy}
                />
                <Text style={s.section}>Họa tiết</Text>
                <View style={p.row}>
                  {[
                    ["stripes", "Đường chéo"],
                    ["petals", "Cánh hoa"],
                    ["circles", "Vòng tròn"],
                    ["none", "Không họa tiết"],
                  ].map(([key, label]) => (
                    <ProfileChoice
                      key={key}
                      label={label}
                      selected={
                        !draft.coverShapeAsset && draft.coverShape === key
                      }
                      disabled={busy}
                      onPress={() =>
                        patch({
                          coverShape: key as ProfileAppearance["coverShape"],
                          coverShapeAsset: null,
                        })
                      }
                    />
                  ))}
                  {ownedShapes.map((shape) => (
                    <ProfileChoice
                      key={shape.cosmeticId}
                      label={shape.label}
                      selected={draft.coverShapeAsset === shape.cosmeticId}
                      disabled={busy}
                      onPress={() =>
                        patch({ coverShapeAsset: shape.cosmeticId })
                      }
                    />
                  ))}
                </View>
                {draft.coverShapeAsset && (
                  <View style={s.switch}>
                    <Text style={p.body}>Đồng bộ họa tiết với màu nhấn</Text>
                    <Switch
                      accessibilityLabel="Đồng bộ màu họa tiết"
                      value={draft.coverShapeUsePalette}
                      disabled={busy}
                      onValueChange={(coverShapeUsePalette) =>
                        patch({ coverShapeUsePalette })
                      }
                    />
                  </View>
                )}
                <NumberControl
                  label="Vị trí họa tiết X"
                  value={draft.shapeX}
                  min={-100}
                  max={100}
                  disabled={busy}
                  onChange={(shapeX) => patch({ shapeX })}
                />
                <NumberControl
                  label="Vị trí họa tiết Y"
                  value={draft.shapeY}
                  min={-100}
                  max={100}
                  disabled={busy}
                  onChange={(shapeY) => patch({ shapeY })}
                />
                <NumberControl
                  label="Kích thước họa tiết"
                  value={draft.shapeScale}
                  min={10}
                  max={200}
                  step={10}
                  disabled={busy}
                  onChange={(shapeScale) => patch({ shapeScale })}
                />
                <NumberControl
                  label="Góc xoay họa tiết"
                  value={draft.shapeRotation}
                  min={-180}
                  max={180}
                  step={15}
                  disabled={busy}
                  onChange={(shapeRotation) => patch({ shapeRotation })}
                />
              </>
            )}
            {kind === "cover" && tab === "text" && (
              <>
                <View style={s.switch}>
                  <Text style={p.body}>Hiện chữ trên ảnh bìa</Text>
                  <Switch
                    accessibilityLabel="Hiện chữ trên ảnh bìa"
                    value={draft.coverTextVisible}
                    disabled={busy}
                    onValueChange={(coverTextVisible) =>
                      patch({ coverTextVisible })
                    }
                  />
                </View>
                {(
                  [
                    ["coverEyebrow", "Dòng nhãn"],
                    ["coverTitle", "Tiêu đề"],
                    ["coverSubtitle", "Dòng phụ"],
                  ] as const
                ).map(([key, label]) => (
                  <View key={key} style={s.field}>
                    <Text style={p.fieldLabel}>{label}</Text>
                    <TextInput
                      accessibilityLabel={label}
                      style={p.field}
                      value={draft[key]}
                      maxLength={80}
                      editable={!busy}
                      onChangeText={(value) => patch({ [key]: value })}
                    />
                  </View>
                ))}
                <ColorControl
                  label="Màu chữ ảnh bìa"
                  value={draft.coverInk}
                  onChange={(coverInk) => patch({ coverInk })}
                  disabled={busy}
                />
                <View style={p.row}>
                  {[
                    ["sans", "Hiện đại"],
                    ["serif", "Cổ điển"],
                    ["mono", "Đơn cách"],
                  ].map(([key, label]) => (
                    <ProfileChoice
                      key={key}
                      label={label}
                      selected={draft.coverFont === key}
                      disabled={busy}
                      onPress={() =>
                        patch({
                          coverFont: key as ProfileAppearance["coverFont"],
                        })
                      }
                    />
                  ))}
                </View>
                <NumberControl
                  label="Cỡ chữ"
                  value={draft.coverTextSize}
                  min={14}
                  max={40}
                  step={2}
                  disabled={busy}
                  onChange={(coverTextSize) => patch({ coverTextSize })}
                />
                <NumberControl
                  label="Vị trí chữ X"
                  value={draft.textX}
                  min={-100}
                  max={100}
                  disabled={busy}
                  onChange={(textX) => patch({ textX })}
                />
                <NumberControl
                  label="Vị trí chữ Y"
                  value={draft.textY}
                  min={-100}
                  max={100}
                  disabled={busy}
                  onChange={(textY) => patch({ textY })}
                />
              </>
            )}
            {kind === "cover" && tab === "badge" && (
              <>
                <Text style={p.body}>
                  {previewDisplay?.badgePng
                    ? "Điều chỉnh huy hiệu từ chứng chỉ đã được cấp."
                    : "Chọn “Đặt huy hiệu lên ảnh bìa” trong tab Chứng chỉ để mở khóa phần này."}
                </Text>
                {previewDisplay?.badgePng && (
                  <>
                    <NumberControl
                      label="Vị trí huy hiệu X"
                      value={previewDisplay.badgeX}
                      min={0}
                      max={100}
                      disabled={busy}
                      onChange={(badgeX) =>
                        setDecoration((current) => ({ ...current, badgeX }))
                      }
                    />
                    <NumberControl
                      label="Vị trí huy hiệu Y"
                      value={previewDisplay.badgeY}
                      min={0}
                      max={100}
                      disabled={busy}
                      onChange={(badgeY) =>
                        setDecoration((current) => ({ ...current, badgeY }))
                      }
                    />
                    <NumberControl
                      label="Kích thước huy hiệu"
                      value={previewDisplay.badgeSize}
                      min={5}
                      max={40}
                      step={1}
                      disabled={busy}
                      onChange={(badgeSize) =>
                        setDecoration((current) => ({ ...current, badgeSize }))
                      }
                    />
                    <ProfileButton
                      secondary
                      label="Gỡ huy hiệu"
                      disabled={busy}
                      onPress={() =>
                        setDecoration((current) => ({
                          ...current,
                          badgeId: null,
                        }))
                      }
                    />
                  </>
                )}
              </>
            )}
            <ProfileButton
              secondary
              label="Khôi phục thiết kế mặc định"
              disabled={busy}
              onPress={() => setDraft({ ...DEFAULT_PROFILE_APPEARANCE })}
            />
            {error ? (
              <Text role="alert" style={p.error}>
                {error}
              </Text>
            ) : null}
          </ScrollView>
          <View style={s.footer}>
            <View style={s.fill}>
              <ProfileButton
                secondary
                label="Hủy"
                disabled={busy || !frameReady}
                onPress={close}
              />
            </View>
            <View style={s.fill}>
              <ProfileButton
                label="Lưu tùy chỉnh"
                busy={busy}
                onPress={() => {
                  void save();
                }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6F8FB" },
  fill: { flex: 1 },
  header: {
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
    borderColor: "#DCE5EE",
    backgroundColor: "#FFFFFF",
  },
  title: { fontSize: 20, fontWeight: "800", color: "#203B55" },
  close: { padding: 10 },
  content: { padding: 18, gap: 16, paddingBottom: 32 },
  preview: {
    minHeight: 145,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 8,
  },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  help: { fontSize: 11, lineHeight: 18, color: "#657B90" },
  section: { fontSize: 15, fontWeight: "800", color: "#2C4862" },
  field: { gap: 6 },
  switch: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  footer: {
    padding: 16,
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderColor: "#DCE5EE",
  },
  upload: {
    minHeight: 46,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF0E5",
    borderRadius: 12,
    padding: 12,
  },
  uploadText: { fontSize: 13, color: "#A84518", fontWeight: "700" },
});
