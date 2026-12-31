import { Image } from "expo-image";
import { Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import type { ProfileAppearance } from "@/services/profile-preferences";
import type { CertificateDisplay } from "@/services/profile-certificates";
import AvatarFrameOverlay from "./AvatarFrameOverlay";
import type { FrameItem } from "./avatarFrames";

export function ProfileAvatarArt({
  uri,
  initials,
  appearance,
  frame,
  display,
  size = 92,
  published = false,
  publishedShape,
  frameOverlay,
  layer = "all",
  onAssetLoad,
}: {
  uri?: string | null;
  initials: string;
  appearance: ProfileAppearance;
  frame?: FrameItem | null;
  display?: CertificateDisplay | null;
  size?: number;
  published?: boolean;
  publishedShape?: "circle" | "rounded";
  frameOverlay?: { url: string; inset: number } | null;
  layer?: "all" | "base" | "frame";
  onAssetLoad?: (uri: string, ok: boolean) => void;
}) {
  const radius =
    (published ? publishedShape || "circle" : appearance.avatarShape) ===
    "circle"
      ? size / 2
      : size * 0.25;
  const fontFamily =
    appearance.avatarFont === "serif"
      ? Platform.OS === "ios"
        ? "Georgia"
        : "serif"
      : appearance.avatarFont === "mono"
        ? Platform.OS === "ios"
          ? "Courier"
          : "monospace"
        : undefined;
  const coloredFrame =
    frame && appearance.avatarFrameUsePalette
      ? {
          ...frame,
          color: appearance.coverAccent,
          accent: appearance.coverColor,
        }
      : frame;
  return (
    <View style={{ width: size, height: size }}>
      {layer !== "frame" && (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: published ? '#ffedd5' : appearance.avatarColor,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: layer === "base" ? 0 : 3,
            borderColor: "#FFFFFF",
          }}
        >
          {uri && (published || appearance.avatarMode === "photo") ? (
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              onLoad={() => onAssetLoad?.(uri, true)}
              onError={() => onAssetLoad?.(uri, false)}
            />
          ) : (
            <Text
              style={{
                fontFamily: published ? undefined : fontFamily,
                fontSize: size * 0.3,
                fontWeight: "800",
                color: published ? '#9a3412' : appearance.avatarInk,
              }}
            >
              {initials}
            </Text>
          )}
        </View>
      )}
      {layer !== "base" && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {display?.framePng ? (
            <Image
              source={{ uri: `data:image/png;base64,${display.framePng}` }}
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: size,
                height: size,
              }}
              contentFit="contain"
            />
          ) : published ? (
            frameOverlay ? (
              <Image
                source={{ uri: frameOverlay.url }}
                style={{ width: size, height: size }}
                contentFit="contain"
              />
            ) : (
              <AvatarFrameOverlay frame={frame ?? null} size={size} />
            )
          ) : coloredFrame?.assetUrl && appearance.avatarFrameUsePalette ? (
            <Image
              source={{ uri: coloredFrame.assetUrl }}
              tintColor={appearance.coverAccent}
              contentFit="contain"
              style={{ width: size, height: size }}
              onLoad={() => onAssetLoad?.(coloredFrame.assetUrl!, true)}
              onError={() => onAssetLoad?.(coloredFrame.assetUrl!, false)}
            />
          ) : (
            <AvatarFrameOverlay
              frame={coloredFrame ?? null}
              size={size}
              onAssetLoad={onAssetLoad}
            />
          )}
        </View>
      )}
    </View>
  );
}
export function ProfileCoverArt({
  uri,
  appearance: a,
  display,
  shapeAssetUri,
  height,
  published = false,
  onAssetLoad,
  exporting = false,
}: {
  uri?: string | null;
  appearance: ProfileAppearance;
  display?: CertificateDisplay | null;
  shapeAssetUri?: string | null;
  height?: number;
  published?: boolean;
  onAssetLoad?: (uri: string, ok: boolean) => void;
  exporting?: boolean;
}) {
  const fontFamily =
    a.coverFont === "serif"
      ? Platform.OS === "ios"
        ? "Georgia"
        : "serif"
      : a.coverFont === "mono"
        ? Platform.OS === "ios"
          ? "Courier"
          : "monospace"
        : undefined;
  return (
    <View
      style={{
        ...(height ? { height } : { aspectRatio: 4 }),
        overflow: "hidden",
        backgroundColor: a.coverColor,
        borderRadius: exporting ? 0 : 18,
      }}
    >
      {(published || (uri && a.coverMode === "photo")) && (
        <Image
          source={
            uri
              ? { uri }
              : require("../../../assets/images/profile-cover-default.png")
          }
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          onLoad={() => uri && onAssetLoad?.(uri, true)}
          onError={() => uri && onAssetLoad?.(uri, false)}
        />
      )}
      {!published && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                { translateX: a.shapeX * 2 },
                { translateY: a.shapeY },
                { scale: a.shapeScale / 100 },
                { rotate: `${a.shapeRotation}deg` },
              ],
            },
          ]}
        >
          {shapeAssetUri ? (
            <Image
              source={{ uri: shapeAssetUri }}
              contentFit="contain"
              tintColor={a.coverShapeUsePalette ? a.coverAccent : undefined}
              style={{
                position: "absolute",
                right: "10%",
                top: "5%",
                width: "45%",
                height: "90%",
              }}
              onLoad={() => onAssetLoad?.(shapeAssetUri, true)}
              onError={() => onAssetLoad?.(shapeAssetUri, false)}
            />
          ) : (
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 600 240"
              preserveAspectRatio="xMidYMid slice"
            >
              {a.coverShape === "stripes" && (
                <G fill={a.coverAccent} opacity={0.76}>
                  <Path d="M240 0H340L180 240H80Z" />
                  <Path d="M400 0H500L340 240H240Z" />
                  <Path d="M560 0H660L500 240H400Z" />
                </G>
              )}
              {a.coverShape === "circles" && (
                <G fill={a.coverAccent} opacity={0.3}>
                  <Circle cx={485} cy={50} r={120} />
                  <Circle cx={375} cy={190} r={85} />
                  <Circle cx={565} cy={230} r={95} />
                </G>
              )}
              {a.coverShape === "petals" && (
                <G fill={a.coverAccent} opacity={0.55}>
                  {[0, 45, 90, 135].map((rotation) => (
                    <G key={rotation} transform={`rotate(${rotation} 432 120)`}>
                      <Rect x={395} y={15} width={75} height={210} rx={38} />
                    </G>
                  ))}
                </G>
              )}
            </Svg>
          )}
        </View>
      )}
      {!published && a.coverTextVisible && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 18 + a.textX * 2,
            top: (height || 100) * 0.2 + a.textY,
            gap: 3,
            maxWidth: "88%",
          }}
        >
          <Text
            style={{
              fontFamily,
              color: a.coverInk,
              fontSize: 8,
              fontWeight: "700",
              letterSpacing: 1.3,
            }}
          >
            {a.coverEyebrow}
          </Text>
          <Text
            style={{
              fontFamily,
              color: a.coverInk,
              fontSize: a.coverTextSize,
              fontWeight: "800",
              lineHeight: a.coverTextSize * 1.1,
            }}
          >
            {a.coverTitle}
          </Text>
          <Text
            style={{
              fontFamily,
              color: a.coverInk,
              fontSize: a.coverTextSize * 0.8,
              fontWeight: "600",
            }}
          >
            {a.coverSubtitle}
          </Text>
        </View>
      )}
      {display?.badgePng && (
        <Image
          accessibilityLabel="Huy hiệu chứng chỉ trên ảnh bìa"
          source={{ uri: `data:image/png;base64,${display.badgePng}` }}
          contentFit="contain"
          style={{
            position: "absolute",
            left: `${display.badgeX}%`,
            top: `${display.badgeY}%`,
            width: `${display.badgeSize}%`,
            aspectRatio: 1,
            transform: [{ translateX: "-50%" }, { translateY: "-50%" }],
          }}
        />
      )}
    </View>
  );
}
