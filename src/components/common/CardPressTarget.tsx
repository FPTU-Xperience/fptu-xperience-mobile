import { Pressable, StyleSheet } from "react-native";

type Props = {
  label: string;
  onPress?: () => void;
};

/** Place behind non-interactive card content; keep secondary actions as siblings. */
export default function CardPressTarget({ label, onPress }: Props) {
  if (!onPress) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        StyleSheet.absoluteFill,
        pressed && styles.pressed,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  pressed: { backgroundColor: "rgba(15, 23, 42, 0.06)" },
});
