import { Camera, ImageIcon, MapPin, Pencil } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ProfileUser } from "@/types/profile";
import type { CertificateDisplay } from "@/services/profile-certificates";
import {
  DEFAULT_PROFILE_APPEARANCE,
  type ProfileAppearance,
} from "@/services/profile-preferences";
import { ProfileAvatarArt, ProfileCoverArt } from "./ProfileArt";
import type { FrameItem } from "./avatarFrames";
type Props = {
  user: ProfileUser;
  onEdit?: () => void;
  onChangeCover?: () => void;
  onChangeAvatar?: () => void;
  frame?: FrameItem | null;
  equippedFrameId?: string;
  appearance?: ProfileAppearance;
  display?: CertificateDisplay | null;
  shapeAssetUri?: string | null;
};
export default function ProfileHero({
  user,
  onEdit,
  onChangeCover,
  onChangeAvatar,
  frame,
  equippedFrameId,
  appearance = DEFAULT_PROFILE_APPEARANCE,
  display,
  shapeAssetUri,
}: Props) {
  const avatarArt = user.artwork?.avatar;
  return (
    <View style={s.hero}>
      <ProfileCoverArt
        uri={user.coverImageUrl}
        appearance={appearance}
        display={display}
        shapeAssetUri={shapeAssetUri}
        published
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đổi ảnh bìa"
        disabled={!onChangeCover}
        onPress={onChangeCover}
        style={s.coverButton}
      >
        <ImageIcon size={13} color="#4D647B" />
        <Text style={s.smallButtonText}>Ảnh bìa</Text>
      </Pressable>
      <View style={s.identityTop}>
        <View>
          <ProfileAvatarArt
            uri={user.avatarUrl}
            initials={user.initials}
            appearance={appearance}
            frame={frame}
            display={display}
            published
            publishedShape={
              avatarArt && avatarArt.publishedUrl === user.avatarUrl
                ? avatarArt.shape
                : "circle"
            }
            frameOverlay={
              avatarArt &&
              avatarArt.publishedUrl === user.avatarUrl &&
              avatarArt.frameOverlay?.frameId === equippedFrameId
                ? avatarArt.frameOverlay
                : null
            }
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đổi ảnh đại diện"
            disabled={!onChangeAvatar}
            onPress={onChangeAvatar}
            style={s.camera}
          >
            <Camera size={15} color="#FFFFFF" />
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Chỉnh sửa hồ sơ"
          onPress={onEdit}
          style={s.edit}
        >
          <Pencil size={14} color="#A4481D" />
          <Text style={s.editText}>Chỉnh sửa</Text>
        </Pressable>
      </View>
      <View style={s.copy}>
        <Text accessibilityRole="header" style={s.name}>
          {user.name}
        </Text>
        <Text style={s.headline}>
          {user.headline ||
            "Học hỏi, kết nối và tạo dấu ấn theo cách của mình."}
        </Text>
        <View style={s.meta}>
          <MapPin size={13} color="#179A69" />
          <Text style={s.metaText}>
            {user.university} · {user.campusName}
          </Text>
        </View>
        <Text style={s.academic}>
          {user.major}
          {user.cohort && user.cohort !== "--" ? ` · ${user.cohort}` : ""}
        </Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  hero: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#E0E7EE",
    padding: 8,
    paddingBottom: 18,
  },
  coverButton: {
    position: "absolute",
    right: 18,
    top: 18,
    minHeight: 34,
    paddingHorizontal: 10,
    backgroundColor: "rgba(255,255,255,.94)",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  smallButtonText: { fontSize: 11, color: "#4D647B", fontWeight: "600" },
  identityTop: {
    marginTop: -32,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  camera: {
    position: "absolute",
    right: -2,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#EB711F",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  edit: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: "#FFF0E5",
    borderWidth: 1,
    borderColor: "#F0CFB8",
    marginBottom: 4,
  },
  editText: { fontSize: 12, color: "#A4481D", fontWeight: "700" },
  copy: { paddingHorizontal: 12, paddingTop: 13, gap: 7 },
  name: { fontSize: 25, lineHeight: 31, color: "#17314B", fontWeight: "800" },
  headline: { fontSize: 12, lineHeight: 19, color: "#688097" },
  meta: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  metaText: { flex: 1, fontSize: 11, color: "#5C758A" },
  academic: { fontSize: 11, color: "#788CA0" },
});
