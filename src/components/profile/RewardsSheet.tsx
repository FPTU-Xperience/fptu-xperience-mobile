// components/profile/RewardsSheet.tsx
//
// Sheet "Kho quà CLB" (Phase 6b) — server-backed (bỏ hẳn localStorage mock 200-point
// của web). Flow:
//   1. Chọn CLB (danh sách membership approved của tôi)
//   2. Hiện số dư CLUB_CREDIT (wallet) + catalog quà PUBLISHED
//   3. "Đổi quà" → POST .../redeem (idempotent + CAS 409 STALE_* → refetch retry)
//   4. Đổi thành công → cập nhật wallet + inventory (sở hữu mới), hiện biên lai
//
// Nguồn:
//   - fetchApprovedClubs (profile.ts) → danh sách CLB có thể chọn
//   - fetchClubWallet / fetchClubRewards / fetchMyCosmetics / redeemReward (rewards.ts)

import { Check, Gift, Wallet, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ErrorState from '@/components/common/ErrorState';
import { useApiState } from '@/hooks/useApiState';
import { getApiErrorMessage } from '@/services/apiClient';
import { fetchApprovedClubs } from '@/services/profile';
import {
  fetchAllClubRewards,
  fetchClubWallet,
  grantLabels,
  redeemReward,
  rewardFullyOwned,
} from '@/services/rewards';
import type {
  ClubCreditWallet,
  ClubRewardCatalogPage,
  ClubRewardItem,
  CosmeticInventoryPage,
} from '@/types/api';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Kho cosmetics hiện tại (chia sẻ với FramePicker) — để tính "đã sở hữu". */
  inventory: CosmeticInventoryPage | null;
  /** Gọi khi sở hữu đổi (sau redeem) để cập nhật khung được mở. */
  onInventoryChanged: () => void;
};

export default function RewardsSheet({ visible, onClose, inventory, onInventoryChanged }: Props) {
  const insets = useSafeAreaInsets();
  // CLB của tôi (chọn được) — fetch 1 lần khi mở sheet.
  const clubs = useApiState(() => fetchApprovedClubs(), []);

  // CLB được chọn (null = dùng CLB đầu tiên — tính dẫn xuất, không cần effect).
  const [selectedClubId, setSelectedClubId] = useState<number | null>(null);
  const firstClubId =
    clubs.data && clubs.data.length > 0 ? Number(clubs.data[0].id) : null;
  const clubId = selectedClubId ?? firstClubId;

  // Kho cosmetics (sở hữu) — giá trị prop (màn Profile refresh sau redeem).
  // Đổi quà xong → onInventoryChanged() (màn cha refetch; prop mới tự cập nhật).

  // Wallet + catalog của CLB đang chọn.
  const wallet = useApiState<ClubCreditWallet | null>(
    () => (clubId ? fetchClubWallet(clubId) : Promise.resolve(null)),
    [clubId],
  );
  const catalog = useApiState<ClubRewardCatalogPage | null>(
    () => (clubId ? fetchAllClubRewards(clubId) : Promise.resolve(null)),
    [clubId],
  );

  const balance = wallet.data?.balance ?? 0;
  const rewards = catalog.data?.items ?? [];
  const canRedeem = catalog.data?.capabilities?.canRedeem ?? false;

  // State redeem đang chạy + biên lai mới (toast).
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(null);

  const redeem = async (reward: ClubRewardItem) => {
    if (clubId === null || !wallet.data || redeeming) return;
    setRedeeming(reward.id);
    setToast(null);
    try {
      const receipt = await redeemReward({
        clubId,
        reward,
        walletVersion: wallet.data.version,
      });
      // Sở hữu mới (khung mở + "Đã đổi") — màn cha refetch inventory (prop).
      onInventoryChanged();
      wallet.retry();
      catalog.retry();
      setToast({ message: `Đã đổi "${receipt.rewardLabel}".` });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), error: true });
    } finally {
      setRedeeming(null);
    }
  };

  // Sở hữu (giá trị từ inventory prop — refresh sau redeem qua onInventoryChanged).
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTap} onPress={onClose} />

        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Header + số dư */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}><Gift size={20} color="#AC4017" /></View>
              <Text accessibilityRole="header" style={styles.headerTitle}>Kho quà CLB</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Đóng kho quà" onPress={onClose} style={styles.close}>
              <X size={20} color="#45566C" />
            </Pressable>
          </View>

          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetContent}>
            {/* Chọn CLB */}
            {clubs.data && clubs.data.length > 0 ? (
              <View style={styles.clubRow}>
                {clubs.data.map((c) => {
                  const active = Number(c.id) === clubId;
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setSelectedClubId(Number(c.id));
                      }}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {c.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Số dư */}
            {wallet.data ? (
              <View style={styles.balance}>
                <View style={styles.balanceLeft}>
                  <Wallet size={16} color="#C2410C" />
                  <View>
                    <Text style={styles.balanceLabel}>Số dư điểm CLB</Text>
                    <Text style={styles.balanceValue}>
                      {balance} điểm
                      {balance < 0 ? ' (nợ)' : ''}
                    </Text>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Thân */}
            {clubs.hasError ? (
              <ErrorState title="Chưa tải được CLB để đổi quà" message={clubs.error ?? ''} onRetry={clubs.retry} loading={clubs.loading} />
            ) : clubs.loading && !clubs.data ? (
              <ActivityIndicator color="#F97316" style={styles.loader} />
            ) : clubs.data && clubs.data.length === 0 ? (
              <EmptyView
                title="Bạn chưa là thành viên CLB nào"
                subtitle="Đổi quà khi đã được duyệt vào ít nhất một CLB."
              />
            ) : clubId === null ? (
              <EmptyView title="Chọn CLB phía trên để xem kho quà." />
            ) : catalog.hasError ? (
              <ErrorState
                title="Chưa tải được danh sách quà"
                message={catalog.error ?? ''}
                onRetry={catalog.retry}
                loading={catalog.loading}
              />
            ) : catalog.loading ? (
              <ActivityIndicator color="#F97316" style={styles.loader} />
            ) : rewards.length === 0 ? (
              <EmptyView
                title="CLB này chưa mở quà nào"
                subtitle="Quà do CLB tạo và công bố; quay lại sau nhé."
              />
            ) : (
              <View style={styles.list}>
                {rewards.map((r) => {
                  const isOwned = rewardFullyOwned(r, inventory);
                  const open = r.availability === 'OPEN';
                  const short = balance < r.price;
                  const busy = redeeming === r.id;
                  const affordable = open && !short && !isOwned;
                  return (
                    <View key={r.id} style={styles.reward}>
                      <View style={styles.rewardBody}>
                        <Text style={styles.rewardLabel} numberOfLines={1}>
                          {r.label}
                        </Text>
                        <Text style={styles.rewardGrants}>
                          {r.kind === 'BUNDLE' ? `Gói · ${grantLabels(r)}` : r.kind === 'COLOR' ? 'Bộ màu' : r.kind === 'FRAME' ? 'Khung avatar' : 'Huy hiệu'}
                        </Text>
                        {r.description ? (
                          <Text style={styles.rewardDesc} numberOfLines={2}>
                            {r.description}
                          </Text>
                        ) : null}
                      </View>

                      <View style={styles.rewardRight}>
                        <Text style={styles.rewardPrice}>{r.price === 0 ? 'Miễn phí' : `${r.price} điểm`}</Text>

                        {isOwned ? (
                          <View style={styles.ownedBadge}>
                            <Check size={13} color="#15803D" />
                            <Text style={styles.ownedText}>Đã đổi</Text>
                          </View>
                        ) : (
                          <Pressable
                            accessibilityRole="button"
                            style={[
                              styles.redeemBtn,
                              (!affordable || busy || !canRedeem) && styles.redeemBtnDisabled,
                            ]}
                            onPress={() => redeem(r)}
                            disabled={!affordable || busy || !canRedeem}>
                            {busy ? (
                              <ActivityIndicator size="small" color="#fff" />
                            ) : short ? (
                              <Text style={styles.redeemText}>Thiếu điểm</Text>
                            ) : !open ? (
                              <Text style={styles.redeemText}>
                                {r.availability === 'SCHEDULED'
                                  ? 'Chưa mở'
                                  : r.availability === 'EXPIRED'
                                    ? 'Đã kết thúc'
                                    : 'Chưa thể đổi'}
                              </Text>
                            ) : (
                              <Text style={styles.redeemText}>Đổi quà</Text>
                            )}
                          </Pressable>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {/* Biên lai / toast */}
          {toast?.error ? <ErrorState compact title="Chưa đổi được quà" message={toast.message} /> : toast ? (
            <Text style={styles.toast} numberOfLines={2}>
              {toast.message}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------

function EmptyView({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptyDesc}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  backdropTap: { flex: 1 },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 12,
    maxHeight: '90%',
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E5EAF1' },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFF0E2', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, flexShrink: 1, fontWeight: '800', color: '#152238' },
  close: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center' },
  sheetScroll: { flexGrow: 0, flexShrink: 1 },
  sheetContent: { gap: 12, paddingTop: 12, paddingBottom: 6 },

  clubRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F3F4F8',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: { backgroundColor: '#FFF1E6', borderColor: '#F97316' },
  chipText: { fontSize: 12.5, fontWeight: '700', color: '#6B7280' },
  chipTextActive: { color: '#C2410C' },

  balance: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#FFF7ED',
  },
  balanceLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  balanceLabel: { fontSize: 11, color: '#9A3412' },
  balanceValue: { fontSize: 18, fontWeight: '800', color: '#C2410C' },

  loader: { marginTop: 32 },
  list: { gap: 10 },
  reward: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE4EF',
    backgroundColor: '#F8FAFC',
  },
  rewardBody: { flex: 1, gap: 2 },
  rewardLabel: { fontSize: 14, fontWeight: '800', color: '#111827' },
  rewardGrants: { fontSize: 12, color: '#526173' },
  rewardDesc: { fontSize: 12, color: '#526173', marginTop: 2 },
  rewardRight: { alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  rewardPrice: { fontSize: 14, fontWeight: '800', color: '#9A3412' },
  ownedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#DCFCE7',
  },
  ownedText: { fontSize: 11.5, fontWeight: '700', color: '#15803D' },
  redeemBtn: {
    minWidth: 88,
    minHeight: 44,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#B64117',
    alignItems: 'center',
    justifyContent: 'center',
  },
  redeemBtnDisabled: { backgroundColor: '#68778C' },
  redeemText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },

  empty: { paddingVertical: 32, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#111827' },
  emptyDesc: { fontSize: 12, color: '#6B7280', textAlign: 'center', lineHeight: 18 },
  toast: {
    marginTop: 14,
    fontSize: 12,
    color: '#374151',
    backgroundColor: '#F3F4F8',
    padding: 12,
    borderRadius: 12,
    textAlign: 'center',
  },
});
