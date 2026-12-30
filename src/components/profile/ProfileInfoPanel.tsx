import { StyleSheet, Text, View } from "react-native";
import type { ProfileUser } from "@/types/profile";
import { ProfilePanel, profileStyles as p } from "./ProfileControls";
export default function ProfileInfoPanel({
  user,
  skills,
}: {
  user: ProfileUser;
  skills: string[];
}) {
  return (
    <ProfilePanel
      title="Thông tin cá nhân"
      subtitle="Câu chuyện phía sau những trải nghiệm."
    >
      <View style={s.account}>
        <Text style={s.label}>TÊN TÀI KHOẢN TỪ HỆ THỐNG</Text>
        <Text style={s.accountName}>{user.accountName || "Chưa cập nhật"}</Text>
      </View>
      <Text style={s.label}>GIỚI THIỆU</Text>
      <Text style={p.body}>
        {user.bio || "Thêm đôi dòng về bản thân để mọi người hiểu bạn hơn."}
      </Text>
      {[
        ["SỞ THÍCH", user.interests ?? []],
        ["KỸ NĂNG & THẾ MẠNH", skills],
      ].map(([label, items]) => (
        <View key={label as string} style={s.section}>
          <Text style={s.label}>{label as string}</Text>
          <View style={s.tags}>
            {(items as string[]).length ? (
              (items as string[]).map((item) => (
                <View key={item} style={s.tag}>
                  <Text style={s.tagText}>{item}</Text>
                </View>
              ))
            ) : (
              <Text style={p.body}>Chưa cập nhật.</Text>
            )}
          </View>
        </View>
      ))}
      <Text style={s.note}>
        Giới thiệu, sở thích và kỹ năng do bạn tự cập nhật.
      </Text>
    </ProfilePanel>
  );
}
const s = StyleSheet.create({
  account: {
    padding: 14,
    borderRadius: 12,
    backgroundColor: "#EFF5FB",
    gap: 7,
  },
  label: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#6D8093",
  },
  accountName: { fontSize: 16, fontWeight: "700", color: "#314F6A" },
  section: { gap: 9 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  tag: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#FFF0E5",
  },
  tagText: { fontSize: 12, color: "#9E4B23", fontWeight: "600" },
  note: { fontSize: 11, lineHeight: 17, color: "#78899B" },
});
