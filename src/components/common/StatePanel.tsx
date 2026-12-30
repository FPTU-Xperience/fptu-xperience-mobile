import { CircleAlert, Inbox, RefreshCw } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  variant: 'empty' | 'error';
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
  compact?: boolean;
  retryAction?: boolean;
};

export default function StatePanel({ variant, title, message, actionLabel, onAction, loading, compact, retryAction }: Props) {
  const isError = variant === 'error';
  const Icon = isError ? CircleAlert : Inbox;
  const iconColor = isError ? '#A32424' : '#A3421D';

  return (
    <View style={[styles.panel, compact && styles.compact, isError && styles.error]}>
      <View style={[styles.icon, isError && styles.errorIcon, compact && styles.compactIcon]}>
        {loading ? <ActivityIndicator color={iconColor} /> : <Icon size={compact ? 17 : 24} color={iconColor} />}
      </View>
      <View accessibilityRole={isError ? 'alert' : undefined} accessibilityLiveRegion="polite"
        style={[styles.copy, compact && styles.compactCopy]}>
        {title ? <Text accessibilityRole="header" style={[styles.title, compact && styles.compactText]}>{title}</Text> : null}
        {message && message !== title ? <Text style={[styles.message, compact && styles.compactText]}>{message}</Text> : null}
        {onAction && actionLabel ? (
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: loading, busy: loading }}
            onPress={onAction} disabled={loading}
            style={({ pressed }) => [styles.action, compact && styles.compactAction, pressed && styles.pressed]}>
            {retryAction ? <RefreshCw size={15} color={compact ? '#A32424' : '#fff'} /> : null}
            <Text style={[styles.actionLabel, compact && styles.compactActionLabel]}>{loading ? 'Đang tải lại…' : actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'center', width: '100%', maxWidth: 560, alignItems: 'center', gap: 10,
    padding: 22, borderWidth: 1, borderColor: '#DCE4EF', backgroundColor: '#fff', borderRadius: 16,
  },
  error: { borderColor: '#F1D1CC', backgroundColor: '#FFFAF9' },
  compact: { alignSelf: 'stretch', maxWidth: '100%', flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: 12 },
  icon: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#FFF2E7', alignItems: 'center', justifyContent: 'center' },
  errorIcon: { backgroundColor: '#FCE9E7' },
  compactIcon: { width: 32, height: 32, borderRadius: 16 },
  copy: { alignItems: 'center', gap: 5, maxWidth: '100%' },
  compactCopy: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  title: { color: '#17263A', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  message: { color: '#526178', fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  compactText: { textAlign: 'left', fontSize: 13.5 },
  action: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    minHeight: 44, marginTop: 6, paddingHorizontal: 16, backgroundColor: '#B33812', borderRadius: 10,
  },
  compactAction: { marginTop: 0, minHeight: 44, paddingHorizontal: 0, backgroundColor: 'transparent' },
  pressed: { opacity: 0.78 },
  actionLabel: { color: '#fff', fontWeight: '700', fontSize: 13.5 },
  compactActionLabel: { color: '#A32424' },
});
