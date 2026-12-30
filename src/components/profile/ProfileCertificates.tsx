import { Award, Star } from "lucide-react-native";
import { Image } from "expo-image";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useApiState } from "@/hooks/useApiState";
import {
  fetchCertificates,
  type CertificateDisplay,
  type DisplayChanges,
  type ProfileCertificate,
} from "@/services/profile-certificates";
import {
  ProfileButton,
  ProfilePanel,
  profileStyles as p,
} from "./ProfileControls";

const roles: Record<string, string> = {
  PARTICIPANT: "Người tham gia",
  STAFF: "Nhân sự hỗ trợ",
  HOST: "Người phụ trách",
  HOST_CLUB: "CLB tổ chức",
};
type Props = {
  userId: string;
  featuredIds: string[];
  onToggleFeatured: (id: string) => void;
  compact?: boolean;
  onViewAll?: () => void;
  onCoverBadge: (item: ProfileCertificate) => void;
  display: CertificateDisplay | null;
  onSaveDisplay: (changes: DisplayChanges) => Promise<boolean>;
  saving: boolean;
};
export default function ProfileCertificates({
  userId,
  featuredIds,
  onToggleFeatured,
  compact,
  onViewAll,
  onCoverBadge,
  display,
  onSaveDisplay,
  saving,
}: Props) {
  const [page, setPage] = useState(1);
  const result = useApiState(async () => {
    if (!compact) return fetchCertificates(page);
    if (!featuredIds.length) return { items: [], hasMore: false };
    const found: ProfileCertificate[] = [];
    for (let number = 1; number <= 10000; number++) {
      const current = await fetchCertificates(number);
      found.push(
        ...current.items.filter((item) => featuredIds.includes(item.id)),
      );
      if (!current.hasMore || found.length >= featuredIds.length) break;
    }
    return {
      items: featuredIds.flatMap(
        (id) => found.find((item) => item.id === id) ?? [],
      ),
      hasMore: false,
    };
  }, [userId, page, compact, compact ? featuredIds.join(",") : ""]);
  return (
    <ProfilePanel
      title={compact ? "Dấu ấn nổi bật" : "Chứng chỉ của tôi"}
      subtitle={
        compact
          ? "Những trải nghiệm bạn chọn để kể câu chuyện của mình."
          : `Đánh dấu tối đa 5 chứng chỉ lên Tổng quan · Đã chọn ${featuredIds.length}/5`
      }
      action={
        compact && onViewAll ? (
          <Pressable accessibilityRole="button" onPress={onViewAll}>
            <Text style={s.link}>Xem tất cả</Text>
          </Pressable>
        ) : undefined
      }
    >
      {result.loading ? (
        <ActivityIndicator color="#ED6518" />
      ) : result.error ? (
        <>
          <Text role="alert" style={p.error}>
            {result.error}
          </Text>
          <ProfileButton secondary label="Thử lại" onPress={result.retry} />
        </>
      ) : !result.data?.items.length ? (
        <View style={s.empty}>
          <Award size={30} color="#D38A58" />
          <Text style={p.body}>
            {compact
              ? "Đánh dấu sao ở tab Chứng chỉ để thêm dấu ấn tại đây."
              : "Chứng chỉ từ các hoạt động đã xác nhận sẽ xuất hiện ở đây."}
          </Text>
        </View>
      ) : (
        result.data.items.map((item) => (
          <View key={item.id} style={s.certificate}>
            <View style={s.top}>
              <View style={s.art}>
                {item.badgePng ? (
                  <Image
                    source={{ uri: `data:image/png;base64,${item.badgePng}` }}
                    style={s.badge}
                    contentFit="contain"
                    accessibilityLabel="Huy hiệu chứng chỉ"
                  />
                ) : (
                  <Award size={34} color="#C56A26" />
                )}
                {item.framePng && (
                  <Image
                    source={{ uri: `data:image/png;base64,${item.framePng}` }}
                    style={s.badge}
                    contentFit="contain"
                    accessibilityLabel="Khung avatar từ chứng chỉ"
                  />
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Hiển thị ${item.title} ở Tổng quan`}
                accessibilityState={{ selected: featuredIds.includes(item.id) }}
                aria-pressed={featuredIds.includes(item.id)}
                onPress={() => onToggleFeatured(item.id)}
                style={s.star}
              >
                <Star
                  size={22}
                  color="#C56A26"
                  fill={
                    featuredIds.includes(item.id) ? "#F5BD55" : "transparent"
                  }
                />
              </Pressable>
            </View>
            <Text style={s.name}>{item.title}</Text>
            <Text style={p.body}>{item.activityTitle}</Text>
            <View style={s.details}>
              <Text style={s.detail}>Người nhận: {item.recipientName}</Text>
              <Text style={s.detail}>Đơn vị cấp: {item.issuerName}</Text>
              <Text style={s.detail}>
                {roles[item.role] ?? item.role} ·{" "}
                {Number.isFinite(Date.parse(item.issuedAtUtc))
                  ? new Date(item.issuedAtUtc).toLocaleDateString("vi-VN")
                  : "Chưa có ngày cấp"}
              </Text>
              <Text selectable style={s.code}>
                Mã chứng chỉ · {item.id}
              </Text>
            </View>
            {!compact && (
              <View style={s.actions}>
                {item.badgePng && (
                  <ProfileButton
                    secondary
                    label="Đặt huy hiệu lên ảnh bìa"
                    onPress={() => onCoverBadge(item)}
                    disabled={saving || !display}
                  />
                )}
                {item.framePng && (
                  <ProfileButton
                    secondary
                    label={
                      display?.frameId === item.id
                        ? "Đang dùng khung avatar"
                        : "Dùng khung avatar"
                    }
                    disabled={saving || !display || display.frameId === item.id}
                    onPress={() => {
                      void onSaveDisplay({ frameId: item.id });
                    }}
                  />
                )}
              </View>
            )}
          </View>
        ))
      )}
      {!compact && (
        <View style={s.pagination}>
          <ProfileButton
            secondary
            label="Trước"
            disabled={page === 1 || result.loading}
            onPress={() => setPage((value) => value - 1)}
          />
          <Text accessibilityLiveRegion="polite" style={s.detail}>
            Trang {page}
          </Text>
          <ProfileButton
            secondary
            label="Tiếp"
            disabled={!result.data?.hasMore || result.loading}
            onPress={() => setPage((value) => value + 1)}
          />
        </View>
      )}
      {!compact && display?.frameId && (
        <ProfileButton
          secondary
          label="Gỡ khung chứng chỉ"
          disabled={saving}
          onPress={() => {
            void onSaveDisplay({ frameId: null });
          }}
        />
      )}
    </ProfilePanel>
  );
}
const s = StyleSheet.create({
  link: { fontSize: 12, fontWeight: "700", color: "#AE431A" },
  empty: { padding: 12, gap: 12, alignItems: "center" },
  certificate: {
    borderWidth: 1,
    borderColor: "#ECDCC8",
    borderRadius: 16,
    padding: 16,
    gap: 8,
    backgroundColor: "#FFFCF7",
  },
  top: { flexDirection: "row", justifyContent: "space-between" },
  art: { flexDirection: "row", gap: 12 },
  badge: { width: 64, height: 64 },
  star: { padding: 10, alignSelf: "flex-start" },
  name: { fontSize: 17, fontWeight: "800", color: "#273C54" },
  details: {
    gap: 5,
    borderTopWidth: 1,
    borderColor: "#EEE3D4",
    paddingTop: 10,
  },
  detail: { fontSize: 12, lineHeight: 18, color: "#52677D" },
  code: { fontSize: 10, lineHeight: 16, color: "#718195" },
  actions: { gap: 8, marginTop: 8 },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
});
