import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  StyleSheet,
  Text,
  View,
} from "react-native";
import ScreenLayout from "@/components/common/ScreenLayout";
import ErrorState from "@/components/common/ErrorState";
import ClubsCard from "@/components/profile/ClubsCard";
import CompetencyCard from "@/components/profile/CompetencyCard";
import ProfileJourney from "@/components/profile/ProfileJourney";
import ProfileHero from "@/components/profile/ProfileHero";
import ProfileImageModal from "@/components/profile/ProfileImageModal";
import ProfileDesignModal from "@/components/profile/ProfileDesignModal";
import ProfileTabs, { type ProfileTab } from "@/components/profile/ProfileTabs";
import ProfileInfoPanel from "@/components/profile/ProfileInfoPanel";
import ProfileCertificates from "@/components/profile/ProfileCertificates";
import ProfileSettings from "@/components/profile/ProfileSettings";
import StatGrid from "@/components/profile/StatGrid";
import {
  ProfileButton,
  ProfilePanel,
  profileStyles as p,
} from "@/components/profile/ProfileControls";
import { useApiState } from "@/hooks/useApiState";
import { useAuth } from "@/providers/AuthProvider";
import { fetchProfile } from "@/services/profile";
import {
  equipAvatarFrame,
  fetchAvatarFrame,
  fetchMyCosmetics,
} from "@/services/rewards";
import { availableAvatarFrames } from "@/components/profile/avatarFrames";
import {
  ApiError,
  currentSessionGeneration,
  getApiErrorMessage,
} from "@/services/apiClient";
import {
  DEFAULT_PROFILE_APPEARANCE,
  normalizeAppearance,
  readProfilePreference,
  writeProfilePreference,
  type ProfileAppearance,
} from "@/services/profile-preferences";
import {
  fetchCertificateDisplay,
  saveCertificateDisplay,
  type CertificateDisplay,
  type DisplayChanges,
  type ProfileCertificate,
} from "@/services/profile-certificates";
import type { ProfileImageKind } from "@/services/profile-media";
import type { AuthUser } from "@/types/auth";
import {
  editorAppearance,
  publishArtwork,
  type ArtworkCapture,
} from "@/services/profile-artwork";
import type { SelfProfileResponse } from "@/types/api";

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  return user ? (
    <ProfileContent key={user.id} user={user} signOut={signOut} />
  ) : (
    <ScreenLayout title="Hồ sơ">
      <ActivityIndicator color="#ED6518" />
    </ScreenLayout>
  );
}
function ProfileContent({
  user,
  signOut,
}: {
  user: AuthUser;
  signOut: () => Promise<void>;
}) {
  const router = useRouter();
  const { tab: requested, section } = useLocalSearchParams<{
    tab?: string;
    section?: string;
  }>();
  const tab: ProfileTab =
    requested === "journey" || requested === "evidence"
      ? "journey"
      : requested === "settings"
        ? "settings"
        : requested === "certificates" || section === "certificates"
          ? "certificates"
          : "overview";
  const [journeyRevision, setJourneyRevision] = useState(0);
  const [imageModal, setImageModal] = useState<ProfileImageKind | null>(null);
  const editSnapshot = useRef<SelfProfileResponse | null>(null);
  const [uploadModal, setUploadModal] = useState<ProfileImageKind | null>(null);
  const [coverBadge, setCoverBadge] = useState<ProfileCertificate | null>(null);
  const [appearanceDraft, setAppearanceDraft] =
    useState<ProfileAppearance | null>(null);
  const [featuredDraft, setFeaturedDraft] = useState<string[] | null>(null);
  const [displayDraft, setDisplayDraft] = useState<CertificateDisplay | null>(
    null,
  );
  const [feedback, setFeedback] = useState("");
  const [savingDisplay, setSavingDisplay] = useState(false);
  const displayLock = useRef(false);
  const favoriteLock = useRef(false);
  const state = useApiState(
    () => fetchProfile(user.campus),
    [user.id, user.campus],
  );
  const inventory = useApiState(fetchMyCosmetics, [user.id]);
  const frames = useApiState(async () => {
    const saved = await fetchAvatarFrame();
    return {
      ...saved,
      displayId: saved.frameId ?? "none",
    };
  }, [user.id]);
  const certificates = useApiState(fetchCertificateDisplay, [user.id]);
  const preferences = useApiState(async () => {
    const [appearance, featured] = await Promise.all([
      readProfilePreference(user.id, "appearance", DEFAULT_PROFILE_APPEARANCE),
      readProfilePreference<string[]>(user.id, "featured", []),
    ]);
    return {
      appearance: normalizeAppearance(appearance),
      featured: Array.isArray(featured)
        ? [
            ...new Set(
              featured.filter(
                (id) => typeof id === "string" && id.length <= 80,
              ),
            ),
          ].slice(0, 5)
        : [],
    };
  }, [user.id]);
  const appearance =
    appearanceDraft ??
    preferences.data?.appearance ??
    DEFAULT_PROFILE_APPEARANCE;
  const featured = featuredDraft ?? preferences.data?.featured ?? [];
  const display = displayDraft ?? certificates.data;
  const frameId = frames.data?.displayId ?? "none";
  const frame = availableAvatarFrames(inventory.data).find(
    (item) => item.id === frameId,
  );
  const shapeAsset = inventory.data?.items.find(
    (item) =>
      item.cosmetic.kind === "SHAPE" &&
      item.cosmetic.cosmeticId === appearance.coverShapeAsset,
  )?.cosmetic.definition?.assetUrl;
  const refresh = state.retry,
    refreshFrame = frames.retry,
    refreshInventory = inventory.retry,
    refreshDisplay = certificates.retry;
  const focusCount = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (++focusCount.current > 1) {
        refresh();
        refreshFrame();
        refreshInventory();
        refreshDisplay();
        setDisplayDraft(null);
        setJourneyRevision((value) => value + 1);
      }
    }, [refresh, refreshFrame, refreshInventory, refreshDisplay]),
  );
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active" && !imageModal && !uploadModal) {
        refresh();
        refreshFrame();
        refreshDisplay();
        setDisplayDraft(null);
      }
    });
    return () => subscription.remove();
  }, [imageModal, uploadModal, refresh, refreshFrame, refreshDisplay]);
  const saveDisplay = async (changes: DisplayChanges) => {
    if (displayLock.current || !display) return false;
    const generation = currentSessionGeneration();
    displayLock.current = true;
    setSavingDisplay(true);
    setFeedback("");
    try {
      const saved = await saveCertificateDisplay(display, changes);
      if (generation !== currentSessionGeneration()) return false;
      setDisplayDraft(saved);
      return true;
    } catch (issue) {
      if (generation !== currentSessionGeneration()) return false;
      setFeedback(getApiErrorMessage(issue));
      if (issue instanceof ApiError && issue.status === 409) {
        try {
          const fresh = await fetchCertificateDisplay();
          if (generation === currentSessionGeneration()) setDisplayDraft(fresh);
        } catch {
          /* Preserve the write error. */
        }
      }
      return false;
    } finally {
      displayLock.current = false;
      setSavingDisplay(false);
    }
  };
  const toggleFeatured = async (id: string) => {
    if (favoriteLock.current || preferences.loading || preferences.error)
      return;
    const next = featured.includes(id)
      ? featured.filter((value) => value !== id)
      : [...featured, id];
    if (next.length > 5) {
      setFeedback("Bạn có thể ghim tối đa 5 chứng chỉ lên Tổng quan.");
      return;
    }
    const generation = currentSessionGeneration();
    favoriteLock.current = true;
    try {
      await writeProfilePreference(user.id, "featured", next);
      if (generation === currentSessionGeneration()) {
        setFeaturedDraft(next);
        setFeedback("");
      }
    } catch (issue) {
      setFeedback(getApiErrorMessage(issue));
    } finally {
      favoriteLock.current = false;
    }
  };
  const saveDesign = async (
    next: ProfileAppearance,
    nextFrame: string,
    decoration: DisplayChanges,
    captures: ArtworkCapture,
  ) => {
    const generation = currentSessionGeneration();
    const snapshot = editSnapshot.current || state.data?.selfProfile;
    if (!snapshot || !imageModal)
      throw new Error("Chưa tải được hồ sơ chuẩn để lưu thiết kế.");
    if (Object.keys(decoration).length && !display)
      throw new Error("Chưa tải được trang trí chứng chỉ. Hãy thử tải lại.");
    if (imageModal === "avatar" && nextFrame !== frameId) {
      if (!frames.data)
        throw new Error("Chưa tải được tùy chọn khung. Hãy thử lại.");
      const freshFrame = await fetchAvatarFrame();
      const saved =
        freshFrame.frameId === nextFrame
          ? freshFrame
          : await equipAvatarFrame(nextFrame, freshFrame.version);
      if (generation !== currentSessionGeneration())
        throw new Error("Phiên đăng nhập đã thay đổi.");
      if (saved.frameId !== nextFrame)
        throw new Error("Máy chủ chưa xác nhận khung avatar.");
      frames.retry();
    }
    if (Object.keys(decoration).length && !(await saveDisplay(decoration)))
      throw new Error(
        "Chưa lưu được trang trí chứng chỉ. Hãy kiểm tra thông báo và thử lại.",
      );
    if (generation !== currentSessionGeneration())
      throw new Error("Phiên đăng nhập đã thay đổi.");
    const oldEntry = snapshot.profile.artwork?.[imageModal];
    const oldUrl =
      imageModal === "avatar"
        ? snapshot.profile.avatarUrl
        : snapshot.profile.coverImageUrl;
    const sourceUrl =
      oldEntry?.editor.client === "mobile"
        ? oldEntry.sourceUrl || null
        : oldUrl;
    try {
      await publishArtwork(
        user.id,
        imageModal,
        next,
        captures,
        snapshot,
        nextFrame,
        sourceUrl,
      );
    } catch (issue) {
      frames.retry();
      certificates.retry();
      throw issue;
    }
    await writeProfilePreference(user.id, "appearance", next);
    if (generation === currentSessionGeneration()) {
      setAppearanceDraft(next);
      setFeedback("");
      state.retry();
    }
  };
  const openDesign = (kind: ProfileImageKind) => {
    if (!preferences.data) {
      setFeedback("Chưa tải được tùy chỉnh thiết bị. Hãy thử tải lại.");
      return;
    }
    setCoverBadge(null);
    editSnapshot.current = state.data?.selfProfile || null;
    setImageModal(kind);
  };
  const selectTab = (target: ProfileTab) =>
    router.setParams({ tab: target, section: undefined });
  const feed = state.data;
  return (
    <ScreenLayout title="Hồ sơ">
      {state.error ? (
        <ErrorState
          title="Chưa tải được hồ sơ"
          message={state.error}
          onRetry={state.retry}
          loading={state.loading}
        />
      ) : !feed ? (
        <ActivityIndicator style={s.loader} color="#ED6518" />
      ) : (
        <>
          <ProfileHero
            user={feed.user}
            onEdit={() => router.push("/profile/edit")}
            onChangeAvatar={
              preferences.data ? () => openDesign("avatar") : undefined
            }
            onChangeCover={
              preferences.data ? () => openDesign("cover") : undefined
            }
            frame={frame}
            equippedFrameId={frameId}
            appearance={appearance}
            display={display}
            shapeAssetUri={
              typeof shapeAsset === "string" && /^https:\/\//.test(shapeAsset)
                ? shapeAsset
                : null
            }
          />
          <ProfileTabs selected={tab} onSelect={selectTab} />
          {!feed.user.artwork?.cover && preferences.data && (appearance.coverTitle !== DEFAULT_PROFILE_APPEARANCE.coverTitle || appearance.coverMode !== DEFAULT_PROFILE_APPEARANCE.coverMode || appearance.coverColor !== DEFAULT_PROFILE_APPEARANCE.coverColor) && <View style={s.notice}><Text style={p.body}>Thiết kế ảnh bìa cũ còn trên thiết bị này. Mở “Ảnh bìa” và lưu để đồng bộ lên tài khoản.</Text></View>}
          {preferences.error && (
            <ErrorState
              compact
              title="Chưa tải được tùy chỉnh trên thiết bị"
              message={preferences.error}
              onRetry={preferences.retry}
            />
          )}
          {feedback ? (
            <View style={s.notice}>
              <Text role="alert" style={p.error}>
                {feedback}
              </Text>
            </View>
          ) : null}
          {tab === "overview" ? (
            <>
              <ProfileInfoPanel user={feed.user} skills={feed.skills} />
              <StatGrid stats={feed.stats} />
              <CompetencyCard data={feed.competency} />
              <ProfileCertificates
                key={`featured:${user.id}`}
                compact
                userId={user.id}
                featuredIds={featured}
                onToggleFeatured={(id) => {
                  void toggleFeatured(id);
                }}
                display={display}
                onSaveDisplay={saveDisplay}
                saving={savingDisplay}
                onCoverBadge={() => {}}
                onViewAll={() => selectTab("certificates")}
              />
              <ClubsCard
                clubs={feed.clubs}
                unavailable={feed.clubsAvailable === false}
                onRetry={state.retry}
                onPressClub={(club) =>
                  router.push({
                    pathname: "/club/[id]",
                    params: { id: club.id },
                  })
                }
              />
            </>
          ) : tab === "journey" ? (
            <ProfileJourney key={`${user.id}:${journeyRevision}`} />
          ) : tab === "certificates" ? (
            <>
              {certificates.error && (
                <ProfilePanel title="Chưa tải được cách hiển thị">
                  <Text style={p.error}>{certificates.error}</Text>
                  <ProfileButton
                    secondary
                    label="Tải lại trang trí chứng chỉ"
                    onPress={certificates.retry}
                  />
                </ProfilePanel>
              )}
              <ProfileCertificates
                key={user.id}
                userId={user.id}
                featuredIds={featured}
                onToggleFeatured={(id) => {
                  void toggleFeatured(id);
                }}
                display={display}
                onSaveDisplay={saveDisplay}
                saving={savingDisplay}
                onCoverBadge={(item) => {
                  setCoverBadge(item);
                  setImageModal("cover");
                }}
              />
            </>
          ) : (
            <ProfileSettings
              user={user}
              onSignOut={signOut}
              onEdit={() => router.push("/profile/edit")}
              onAvatar={() => openDesign("avatar")}
              onCover={() => openDesign("cover")}
            />
          )}
        </>
      )}
      {imageModal && feed && (
        <ProfileDesignModal
          key={`${user.id}:${imageModal}`}
          kind={imageModal}
          user={{
            ...feed.user,
            avatarUrl:
              feed.user.artwork?.avatar?.editor.client === "mobile"
                ? feed.user.artwork.avatar.sourceUrl
                : feed.user.avatarUrl,
            coverImageUrl:
              feed.user.artwork?.cover?.editor.client === "mobile"
                ? feed.user.artwork.cover.sourceUrl
                : feed.user.coverImageUrl,
          }}
          appearance={editorAppearance(
            appearance,
            feed.user.artwork,
            imageModal,
            imageModal === "avatar"
              ? feed.user.avatarUrl
              : feed.user.coverImageUrl,
          )}
          inventory={inventory.data}
          resourceError={inventory.error || frames.error || certificates.error}
          onRetryResources={() => {
            inventory.retry();
            frames.retry();
            certificates.retry();
          }}
          frameId={frameId}
          frameReady={!!frames.data}
          display={display}
          badge={coverBadge}
          onClose={() => {
            setImageModal(null);
            setCoverBadge(null);
          }}
          onUpload={() => {
            setUploadModal(imageModal);
            setImageModal(null);
            setCoverBadge(null);
          }}
          onSave={saveDesign}
        />
      )}
      {uploadModal && (
        <ProfileImageModal
          visible
          kind={uploadModal}
          user={user}
          selfProfile={feed?.selfProfile ?? null}
          onClose={() => setUploadModal(null)}
          onSaved={() => {
            state.retry();
            const next = {
              ...appearance,
              ...(uploadModal === "avatar"
                ? { avatarMode: "photo" as const }
                : { coverMode: "photo" as const }),
            };
            setAppearanceDraft(next);
            void writeProfilePreference(user.id, "appearance", next).catch(
              (issue) =>
                setFeedback(`Ảnh đã lưu. ${getApiErrorMessage(issue)}`),
            );
            setUploadModal(null);
          }}
        />
      )}
    </ScreenLayout>
  );
}
const s = StyleSheet.create({
  loader: { marginTop: 40 },
  notice: {
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: "#FFF1ED",
  },
});
