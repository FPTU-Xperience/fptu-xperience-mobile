// app/(tabs)/profile.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import { BookOpen, Heart } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import Card from '@/components/common/Card';
import CardTitle from '@/components/common/CardTitle';
import ErrorState from '@/components/common/ErrorState';
import ScreenLayout from '@/components/common/ScreenLayout';
import SegmentedControl from '@/components/common/SegmentedControl';
import ClubsCard from '@/components/profile/ClubsCard';
import CompetencyCard from '@/components/profile/CompetencyCard';
import EvidenceTab from '@/components/profile/EvidenceTab';
import ProfileHero from '@/components/profile/ProfileHero';
import ProfileImageModal from '@/components/profile/ProfileImageModal';
import RewardsSheet from '@/components/profile/RewardsSheet';
import SkillsCard from '@/components/profile/SkillsCard';
import StatGrid from '@/components/profile/StatGrid';
import { useApiState } from '@/hooks/useApiState';
import { useAuth } from '@/providers/AuthProvider';
import { fetchProfile } from '@/services/profile';
import { equipAvatarFrame, fetchAvatarFrame, fetchMyCosmetics } from '@/services/rewards';
import { availableAvatarFrames } from '@/components/profile/avatarFrames';
import { loadLegacyAvatarFrame } from '@/services/frameState';
import { getApiErrorMessage } from '@/services/apiClient';
import type { ProfileImageKind } from '@/services/profile-media';
import type { ProfileTabKey } from '@/types/profile';
import ClubHubAction from '@/components/common/ClubHubAction';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<ProfileTabKey>('overview');
  const [imageModal, setImageModal] = useState<ProfileImageKind | null>(null);

  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [savingFrame, setSavingFrame] = useState(false);
  const frameLock = useRef(false);
  const inventoryState = useApiState(() => user ? fetchMyCosmetics() : Promise.resolve(null), [user?.id]);
  const inventory = inventoryState.data;
  const frameState = useApiState(async () => {
    if (!user) return null;
    const saved = await fetchAvatarFrame();
    return { ...saved, displayId: saved.frameId ?? await loadLegacyAvatarFrame(user.id) };
  }, [user?.id]);
  const retryFrame = frameState.retry;
  const retryInventory = inventoryState.retry;

  const equippedFrame = availableAvatarFrames(inventory).find((frame) => frame.id === frameState.data?.displayId);

  const { data: feed, loading, error, hasError, retry } = useApiState(
    () => fetchProfile(user?.campus ?? ''),
    [],
  );

  const handleSelectFrame = async (frameId: string) => {
    if (frameLock.current || !frameState.data) return;
    frameLock.current = true;
    setSavingFrame(true);
    try {
      const saved = await equipAvatarFrame(frameId, frameState.data.version);
      if (saved.frameId !== frameId) throw new Error('Máy chủ chưa xác nhận lựa chọn khung.');
    } catch (issue) {
      Alert.alert('Không lưu được khung', getApiErrorMessage(issue));
    } finally {
      frameLock.current = false;
      setSavingFrame(false);
      frameState.retry();
    }
  };

  // Khi quay về tab profile (từ màn chỉnh sửa / my-clubs / modal ảnh) →
  // nạp lại feed để thấy dữ liệu mới. Bỏ qua lần focus đầu (useApiState
  // đã fetch khi mount) — dùng ref đếm lần focus.
  const focusCount = useRef(0);
  useFocusEffect(
    useCallback(() => {
      focusCount.current += 1;
      if (focusCount.current > 1) {
        retry();
        retryFrame();
        retryInventory();
      }
    }, [retry, retryFrame, retryInventory]),
  );

  const openRewards = useCallback(() => setRewardsOpen(true), []);

  // Kho quà đổi thành công → refresh inventory (mở khung mới).
  const handleInventoryChanged = inventoryState.retry;

  return (
    <ScreenLayout title="Profile">
      {hasError && error ? (
        <ErrorState message={error} onRetry={retry} loading={loading} />
      ) : !feed ? (
        <ActivityIndicator color="#F97316" style={styles.loader} />
      ) : (
        <View style={[styles.content, loading && styles.dim]}>
          <ProfileHero
            user={feed.user}
            onEdit={() => router.push('/profile/edit')}
            onChangeCover={() => setImageModal('cover')}
            onChangeAvatar={() => setImageModal('avatar')}
            frame={equippedFrame ?? null}
          />

          <SegmentedControl
            options={[
              { key: 'overview', label: 'Tổng quan' },
              { key: 'evidence', label: 'Minh chứng' },
            ]}
            selected={tab}
            onSelect={setTab}
          />

          {tab === 'overview' ? (
            <>
              <Card>
                <CardTitle
                  icon={BookOpen}
                  title="Một chút về mình"
                  right={<Heart size={18} color="#6B7280" />}
                />
                {feed.user.bio ? (
                  <Text style={styles.bio}>{feed.user.bio}</Text>
                ) : (
                  <Text style={styles.bioEmpty}>
                    Bạn chưa điền thông tin giới thiệu bản thân.
                  </Text>
                )}
              </Card>

              <StatGrid stats={feed.stats} />
              <CompetencyCard data={feed.competency} />
              <SkillsCard skills={feed.skills} />
              <ClubsCard clubs={feed.clubs} />
              <Card><ClubHubAction label="Chứng chỉ và cách hiển thị" path="/profile?tab=overview&section=certificates" /></Card>
            </>
          ) : (
            <EvidenceTab />
          )}

          <Pressable
            style={styles.logoutButton}
            onPress={() =>
              Alert.alert('Đăng xuất', `Bạn có muốn đăng xuất khỏi ${user?.email ?? 'tài khoản này'}?`, [
                { text: 'Hủy', style: 'cancel' },
                { text: 'Đăng xuất', style: 'destructive', onPress: () => void signOut() },
              ])
            }
            accessibilityRole="button">
            <Text style={styles.logoutText}>Đăng xuất</Text>
          </Pressable>
        </View>
      )}

      {imageModal ? (
        <ProfileImageModal
          visible
          kind={imageModal}
          user={user}
          selfProfile={feed?.selfProfile ?? null}
          onClose={() => setImageModal(null)}
          onSaved={retry}
          // Phase 6a (chỉ hiệu lực khi kind='avatar'):
          inventory={inventory}
          equippedFrame={equippedFrame?.id ?? 'none'}
          frameBusy={savingFrame || !frameState.data}
          frameError={frameState.error || inventoryState.error}
          onRetryFrame={() => { frameState.retry(); inventoryState.retry(); }}
          onSelectFrame={handleSelectFrame}
          onOpenRewards={openRewards}
          avatarUrl={feed?.user.avatarUrl ?? null}
          initials={feed?.user.initials ?? ''}
        />
      ) : null}

      <RewardsSheet
        visible={rewardsOpen}
        onClose={() => setRewardsOpen(false)}
        inventory={inventory}
        onInventoryChanged={handleInventoryChanged}
      />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  campus: { paddingHorizontal: 16, paddingTop: 4 },
  content: { gap: 0 },
  dim: { opacity: 0.5 },
  loader: { marginTop: 40 },
  bio: { fontSize: 13, lineHeight: 20, color: '#4B5563', marginTop: 12 },
  bioEmpty: { fontSize: 13, lineHeight: 20, color: '#9CA3AF', marginTop: 12 },
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 24,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  logoutText: { color: '#BE123C', fontSize: 14, fontWeight: '800' },
});
