// components/login/EmailLoginForm.tsx
import { ChevronDown, Eye, EyeOff, TriangleAlert } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Props = {
  /** Đăng nhập: app validate form trước khi gọi. */
  onSubmit: (email: string, password: string) => Promise<void>;
  loading: boolean;
  disabled: boolean;
  /** Thông báo lỗi từ server (invalid_credentials...) — hiện trong form. */
  error: string | null;
  /** Xóa lỗi server khi user sửa lại input (tránh báo lỗi cũ). */
  onClearError: () => void;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailLoginForm({ onSubmit, loading, disabled, error, onClearError }: Props) {
  const [expanded, setExpanded] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  const clearAllErrors = () => {
    setFieldError(null);
    onClearError();
  };

  const submit = async () => {
    if (disabled) return;
    Keyboard.dismiss();
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_RE.test(normalized)) {
      setFieldError('Vui lòng nhập một địa chỉ email hợp lệ.');
      return;
    }
    if (!password) {
      setFieldError('Vui lòng nhập mật khẩu.');
      return;
    }
    setFieldError(null);
    onClearError();
    await onSubmit(normalized, password);
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.toggle}
        onPress={() => setExpanded((v) => !v)}>
        <Text style={styles.toggleText}>Đăng nhập bằng email</Text>
        <ChevronDown size={16} color="#6B7280" style={expanded ? styles.chevronOpen : undefined} />
      </Pressable>

      {expanded && (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              accessibilityLabel="Email"
              style={styles.input}
              placeholder="email@example.com"
              placeholderTextColor="#6B7280"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordInput.current?.focus()}
              value={email}
              onChangeText={(t) => {
                setEmail(t);
                if (fieldError || error) clearAllErrors();
              }}
              editable={!disabled}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Mật khẩu</Text>
            <View style={styles.passwordRow}>
              <TextInput
                ref={passwordInput}
                accessibilityLabel="Mật khẩu"
                style={[styles.input, styles.passwordInput]}
                placeholder="Mật khẩu"
                placeholderTextColor="#6B7280"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={submit}
                value={password}
                onChangeText={(t) => {
                  setPassword(t);
                  if (fieldError || error) clearAllErrors();
                }}
                editable={!disabled}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onPress={() => setShowPassword((v) => !v)}
                style={styles.eyeBtn}>
                {showPassword ? <EyeOff size={16} color="#6B7280" /> : <Eye size={16} color="#6B7280" />}
              </Pressable>
            </View>
          </View>

          {(fieldError || error) && (
            <View style={styles.errorBox}>
              <TriangleAlert size={15} color="#9A3412" />
              <Text accessibilityRole="alert" style={styles.errorText}>{fieldError || error}</Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đăng nhập"
            accessibilityState={{ busy: loading, disabled }}
            style={[styles.submit, disabled && styles.submitDisabled]}
            onPress={submit}
            disabled={disabled}>
            {loading ? (
              <ActivityIndicator color="#111827" />
            ) : (
              <Text style={styles.submitText}>Đăng nhập</Text>
            )}
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 6,
  },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  toggleText: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: '#1D4ED8' },

  form: { gap: 6 },
  field: { gap: 3 },
  label: { fontSize: 13, fontWeight: '700', color: '#374151' },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#fff',
    fontSize: 14.5,
    color: '#111827',
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: { flex: 1, paddingRight: 48 },
  eyeBtn: {
    position: 'absolute',
    right: 0,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#FFEDE0',
  },
  errorText: { flex: 1, fontSize: 12, color: '#9A3412', lineHeight: 17 },

  submit: {
    minHeight: 46,
    padding: 6,
    borderRadius: 12,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: { opacity: 0.8 },
  submitText: { fontSize: 15, fontWeight: '800', color: '#111827', textAlign: 'center' },
});
