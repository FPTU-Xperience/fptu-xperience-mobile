import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

type Props = {
  uri?: string | null;
  kind: 'cover' | 'logo';
  children?: ReactNode;
};

export default function PublicMedia({ uri, kind, children }: Props) {
  if (!uri) return <>{children}</>;
  // Isolate load state to the current URL (including when a list row is reused).
  return <RemoteMedia key={uri} uri={uri} kind={kind}>{children}</RemoteMedia>;
}

function RemoteMedia({ uri, kind, children }: Props & { uri: string }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const loaded = state === 'loaded';
  const cover = kind === 'cover';

  return (
    <>
      {!loaded && children}
      {state !== 'failed' && (
        <View style={[styles.layer, loaded && !cover && styles.logoSurface]}>
          <Image
            source={{ uri }}
            style={[styles.layer, !loaded && styles.hidden]}
            contentFit={cover ? 'cover' : 'contain'}
            accessible={false}
            alt=""
            onLoad={() => setState('loaded')}
            onError={() => setState('failed')}
          />
          {loaded && cover && <View style={styles.scrim} />}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  hidden: { opacity: 0 },
  logoSurface: { backgroundColor: '#fff' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.64)' },
});