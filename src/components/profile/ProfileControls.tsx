import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export function ProfilePanel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <View style={s.panel}>
      <View style={s.heading}>
        <View style={s.headingCopy}>
          <Text style={s.title}>{title}</Text>
          {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}
export function ProfileButton({
  label,
  onPress,
  disabled,
  busy,
  secondary,
  destructive,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  secondary?: boolean;
  destructive?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        destructive && s.destructive,
        (disabled || busy) && s.disabled,
        pressed && s.pressed,
      ]}
    >
      {busy && (
        <ActivityIndicator
          size="small"
          color={secondary ? "#B44016" : "#FFFFFF"}
        />
      )}
      <Text
        style={[
          s.buttonText,
          secondary && s.secondaryText,
          destructive && s.destructiveText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function ProfileChoice({
  label,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      disabled={disabled}
      onPress={onPress}
      style={[s.choice, selected && s.selected, disabled && s.disabled]}
    >
      <Text style={[s.choiceText, selected && s.selectedText]}>{label}</Text>
    </Pressable>
  );
}
export function NumberControl({
  label,
  value,
  onChange,
  min,
  max,
  step = 5,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <View style={s.numberRow}>
      <Text style={s.label}>{label}</Text>
      <View style={s.stepper}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Giảm ${label}`}
          disabled={disabled || value <= min}
          onPress={() => onChange(Math.max(min, value - step))}
          style={s.stepButton}
        >
          <Text style={s.stepText}>−</Text>
        </Pressable>
        <Text accessibilityLabel={`${label}: ${value}`} style={s.number}>
          {value}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tăng ${label}`}
          disabled={disabled || value >= max}
          onPress={() => onChange(Math.min(max, value + step))}
          style={s.stepButton}
        >
          <Text style={s.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
export function ColorControl({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={s.numberRow}>
      <Text style={s.label}>{label}</Text>
      <View style={s.colorRow}>
        <View
          style={[
            s.swatch,
            {
              backgroundColor: /^#[0-9a-f]{6}$/i.test(value)
                ? value
                : "#FFFFFF",
            },
          ]}
        />
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          autoCapitalize="characters"
          maxLength={7}
          editable={!disabled}
          style={s.colorInput}
        />
      </View>
    </View>
  );
}
export const profileStyles = StyleSheet.create({
  body: { color: "#506478", fontSize: 13, lineHeight: 20 },
  error: { color: "#B42318", fontSize: 13, lineHeight: 20 },
  success: { color: "#157347", fontSize: 13, lineHeight: 20 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  field: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#DCE5ED",
    borderRadius: 12,
    padding: 12,
    color: "#172B43",
    backgroundColor: "#FAFCFE",
    fontSize: 14,
  },
  fieldLabel: {
    color: "#354F69",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 8,
  },
});
const s = StyleSheet.create({
  panel: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE5EE",
    borderRadius: 20,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    gap: 12,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  headingCopy: { flex: 1 },
  title: { color: "#19314B", fontSize: 17, fontWeight: "800" },
  subtitle: { color: "#667B91", fontSize: 12, lineHeight: 18, marginTop: 4 },
  button: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#ED6518",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  secondary: {
    backgroundColor: "#FFF3E9",
    borderWidth: 1,
    borderColor: "#F4D6BF",
  },
  secondaryText: { color: "#A63F16" },
  destructive: {
    backgroundColor: "#FFF1F0",
    borderWidth: 1,
    borderColor: "#FED4D0",
  },
  destructiveText: { color: "#BA2B26" },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  choice: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DCE5ED",
    backgroundColor: "#F8FAFC",
    justifyContent: "center",
  },
  selected: { borderColor: "#EC793C", backgroundColor: "#FFF0E4" },
  choiceText: { color: "#546B80", fontSize: 12, fontWeight: "600" },
  selectedText: { color: "#A23B13" },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  label: { fontSize: 13, color: "#3E5870", flex: 1 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: "#F0F4F8",
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { color: "#19314B", fontSize: 22 },
  number: {
    minWidth: 40,
    textAlign: "center",
    color: "#19314B",
    fontWeight: "700",
  },
  colorRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#D3DDE6",
  },
  colorInput: {
    width: 94,
    minHeight: 42,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#D3DDE6",
    color: "#19314B",
    fontSize: 13,
  },
});
