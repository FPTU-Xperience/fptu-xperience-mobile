import { useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useApiState } from "@/hooks/useApiState";
import { getApiErrorMessage } from "@/services/apiClient";
import {
  fetchReminderPreference,
  saveReminderPreference,
} from "@/services/profile-certificates";
import {
  isPushEnabled,
  setPushEnabled,
  supportsPushNotifications,
} from "@/services/pushNotifications";
import ClubHubAction from "@/components/common/ClubHubAction";
import {
  ProfileButton,
  ProfileChoice,
  ProfilePanel,
  profileStyles as p,
} from "./ProfileControls";
import type { AuthUser } from "@/types/auth";

export default function ProfileSettings({
  user,
  onSignOut,
  onEdit,
  onAvatar,
  onCover,
}: {
  user: AuthUser;
  onSignOut: () => Promise<void>;
  onEdit: () => void;
  onAvatar: () => void;
  onCover: () => void;
}) {
  const reminder = useApiState(fetchReminderPreference, [user.id]);
  const push = useApiState(() => isPushEnabled(user.id), [user.id]);
  const [draft, setDraft] = useState<15 | 30 | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    error?: boolean;
    text: string;
  } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const lock = useRef(false);
  const lead = draft ?? reminder.data;
  const save = async () => {
    if (lock.current || !lead || reminder.data === null) return;
    lock.current = true;
    setSaving(true);
    setFeedback(null);
    try {
      await saveReminderPreference(lead);
      setDraft(null);
      reminder.retry();
      setFeedback({ text: "Đã lưu mốc nhắc hoạt động." });
    } catch (issue) {
      setFeedback({ error: true, text: getApiErrorMessage(issue) });
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  const changePush = async (enabled: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    setFeedback(null);
    try {
      await setPushEnabled(user.id, enabled);
      push.retry();
    } catch (issue) {
      setFeedback({ error: true, text: getApiErrorMessage(issue) });
    } finally {
      setPushBusy(false);
    }
  };
  const logout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await onSignOut();
    } catch (issue) {
      setFeedback({ error: true, text: getApiErrorMessage(issue) });
      setConfirm(false);
    } finally {
      setSigningOut(false);
    }
  };
  return (
    <>
      <ProfilePanel
        title="Tài khoản"
        subtitle="Thông tin đăng nhập và hồ sơ của bạn."
      >
        <Text style={s.name}>{user.name}</Text>
        <Text selectable style={p.body}>
          {user.email}
        </Text>
        <ProfileButton secondary label="Chỉnh sửa hồ sơ" onPress={onEdit} />
      </ProfilePanel>
      <ProfilePanel
        title="Nhắc trước hoạt động"
        subtitle="ClubHub gửi một lời nhắc cho mỗi hoạt động bạn tham gia."
      >
        {reminder.loading ? (
          <ActivityIndicator color="#ED6518" />
        ) : reminder.error ? (
          <>
            <Text role="alert" style={p.error}>
              {reminder.error}
            </Text>
            <ProfileButton
              secondary
              label="Tải lại mốc nhắc"
              onPress={reminder.retry}
            />
          </>
        ) : (
          <>
            <View style={p.row}>
              {([15, 30] as const).map((value) => (
                <ProfileChoice
                  key={value}
                  label={`${value} phút trước khi bắt đầu`}
                  selected={lead === value}
                  disabled={saving}
                  onPress={() => {
                    setDraft(value);
                    setFeedback(null);
                  }}
                />
              ))}
            </View>
            <ProfileButton
              label="Lưu mốc nhắc"
              busy={saving}
              disabled={lead === reminder.data || lead === null}
              onPress={() => {
                void save();
              }}
            />
          </>
        )}
        <View style={s.setting}>
          <View style={s.copy}>
            <Text style={s.settingTitle}>Thông báo trên thiết bị</Text>
            <Text style={p.body}>
              {supportsPushNotifications
                ? "Nhận nhắc nhở và cập nhật hoạt động."
                : "Thông báo đẩy khả dụng trên bản cài Android/iOS."}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Thông báo trên thiết bị"
            disabled={!supportsPushNotifications || push.loading || pushBusy}
            value={push.data === true}
            onValueChange={(value) => {
              void changePush(value);
            }}
          />
        </View>
        {push.error && (
          <Text role="alert" style={p.error}>
            {push.error}
          </Text>
        )}
      </ProfilePanel>
      <ProfilePanel
        title="Diện mạo & lịch học"
        subtitle="Tạo dấu ấn riêng cho hồ sơ của bạn."
      >
        <ProfileButton secondary label="Tùy chỉnh avatar" onPress={onAvatar} />
        <ProfileButton secondary label="Thiết kế ảnh bìa" onPress={onCover} />
        <ClubHubAction label="Mở lịch học cá nhân" path="/study-schedule" />
      </ProfilePanel>
      {feedback && (
        <ProfilePanel
          title={feedback.error ? "Chưa lưu được thay đổi" : "Đã cập nhật"}
        >
          <Text
            role={feedback.error ? "alert" : "status"}
            style={feedback.error ? p.error : p.success}
          >
            {feedback.text}
          </Text>
        </ProfilePanel>
      )}
      <ProfilePanel
        title="Phiên đăng nhập"
        subtitle="Đăng xuất khi bạn dùng thiết bị chung."
      >
        <ProfileButton
          destructive
          label="Đăng xuất"
          onPress={() => setConfirm(true)}
        />
      </ProfilePanel>
      <Modal
        visible={confirm}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!signingOut) setConfirm(false);
        }}
      >
        <View style={s.overlay}>
          <View style={s.dialog} accessibilityViewIsModal>
            <Text style={s.dialogTitle}>Đăng xuất khỏi ClubHub?</Text>
            <Text style={p.body}>Bạn đang đăng nhập bằng {user.email}.</Text>
            <ProfileButton
              destructive
              label="Xác nhận đăng xuất"
              busy={signingOut}
              onPress={() => {
                void logout();
              }}
            />
            <ProfileButton
              secondary
              label="Ở lại"
              disabled={signingOut}
              onPress={() => setConfirm(false)}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}
const s = StyleSheet.create({
  name: { fontSize: 17, fontWeight: "800", color: "#273F58" },
  setting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderColor: "#E4EBF1",
    paddingTop: 14,
  },
  copy: { flex: 1, gap: 5 },
  settingTitle: { fontSize: 14, fontWeight: "700", color: "#344E68" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(16,31,49,.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 22,
    padding: 22,
    gap: 16,
    backgroundColor: "#FFFFFF",
  },
  dialogTitle: { fontSize: 20, fontWeight: "800", color: "#253C54" },
});
