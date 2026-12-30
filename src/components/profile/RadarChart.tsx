import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Polygon, Text as SvgText } from "react-native-svg";
import {
  BookOpen,
  FlaskConical,
  Globe,
  HeartHandshake,
  Rocket,
  Trophy,
} from "lucide-react-native";
import type { CompetencyAxis } from "@/types/profile";

const icons = [BookOpen, FlaskConical, Globe, Trophy, HeartHandshake, Rocket];
const point = (index: number, radius: number, count: number) => ({
  x: 178 + Math.sin((index * Math.PI * 2) / count) * radius,
  y: 157 - Math.cos((index * Math.PI * 2) / count) * radius,
});
const points = (
  axes: CompetencyAxis[],
  radius: (item: CompetencyAxis) => number,
) =>
  axes
    .map((item, i) => {
      const p = point(i, radius(item), axes.length);
      return `${p.x},${p.y}`;
    })
    .join(" ");
const format = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export default function RadarChart({
  axes,
  realWorldScore,
  height = 310,
}: {
  axes: CompetencyAxis[];
  realWorldScore?: number | null;
  height?: number;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const real =
    realWorldScore != null && Number.isFinite(realWorldScore)
      ? Math.max(0, Math.min(100, realWorldScore))
      : null;
  return (
    <View>
      <Svg
        width="100%"
        height={height}
        viewBox="0 0 356 314"
        accessibilityLabel="Radar sáu trụ cột trải nghiệm"
      >
        <Circle
          cx={178}
          cy={157}
          r={139}
          fill="none"
          stroke="#E1E8EF"
          strokeWidth={4}
        />
        {real !== null && (
          <Circle
            cx={178}
            cy={157}
            r={139}
            fill="none"
            stroke="#EE7934"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={`${(Math.PI * 278 * real) / 100} ${Math.PI * 278}`}
            transform="rotate(-90 178 157)"
          />
        )}
        {[100, 75, 50, 25].map((radius) => (
          <Polygon
            key={radius}
            points={points(axes, () => radius)}
            fill={radius === 100 ? "#F7FAFD" : "none"}
            stroke="#D9E3ED"
            strokeWidth={1}
          />
        ))}
        {axes.map((_, i) => {
          const p = point(i, 100, axes.length);
          return (
            <Line
              key={i}
              x1={178}
              y1={157}
              x2={p.x}
              y2={p.y}
              stroke="#D9E3ED"
            />
          );
        })}
        <Polygon
          points={points(axes, (item) =>
            Math.max(0, Math.min(100, item.value)),
          )}
          fill="rgba(249,115,22,0.19)"
          stroke="#ED702A"
          strokeWidth={2}
        />
        {axes.map((item, i) => {
          const p = point(i, item.value, axes.length);
          const label = point(i, 120, axes.length);
          return (
            <ViewPoint
              key={item.label}
              x={p.x}
              y={p.y}
              labelX={label.x}
              labelY={label.y}
              index={i}
              selected={selected === i}
              onPress={() => setSelected(i)}
            />
          );
        })}
      </Svg>
      <View style={s.legend}>
        {axes.map((axis, index) => {
          const Icon = icons[index % icons.length];
          return (
            <Pressable
              key={axis.label}
              accessibilityRole="button"
              accessibilityLabel={`${axis.label}: ${format(axis.value)} trên 100`}
              accessibilityState={{ selected: selected === index }}
              onPress={() => setSelected(index)}
              style={[s.pillar, selected === index && s.active]}
            >
              <Icon size={15} color="#B54F1B" />
              <Text style={s.pillarText}>{axis.label}</Text>
              <Text style={s.score}>{format(axis.value)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={s.real}>
        <Text style={s.realLabel}>Thực tế (+1)</Text>
        <Text style={s.realValue}>
          {real === null ? "Chưa có điểm" : `${format(real)}/100`}
        </Text>
      </View>
      {selected !== null && axes[selected] && (
        <Text accessibilityLiveRegion="polite" style={s.tip}>
          {axes[selected].label} · {format(axes[selected].value)}/100 điểm đã
          xác minh
        </Text>
      )}
    </View>
  );
}
function ViewPoint({
  x,
  y,
  labelX,
  labelY,
  index,
  selected,
  onPress,
}: {
  x: number;
  y: number;
  labelX: number;
  labelY: number;
  index: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <>
      <Circle
        cx={x}
        cy={y}
        r={selected ? 5 : 3}
        fill="#ED702A"
        stroke="#FFFFFF"
        strokeWidth={2}
      />
      <Circle
        cx={labelX}
        cy={labelY}
        r={12}
        fill={selected ? "#FDE6D5" : "#EDF2F7"}
        onPress={Platform.OS === "web" ? undefined : onPress}
      />
      <SvgText
        x={labelX}
        y={labelY + 4}
        textAnchor="middle"
        fontSize={11}
        fontWeight="700"
        fill="#6A4A37"
        onPress={Platform.OS === "web" ? undefined : onPress}
      >
        {index + 1}
      </SvgText>
    </>
  );
}
const s = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pillar: {
    flexBasis: "48%",
    flexGrow: 1,
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 8,
    borderRadius: 10,
    backgroundColor: "#F5F8FB",
    borderWidth: 1,
    borderColor: "transparent",
  },
  active: { borderColor: "#EDB48C", backgroundColor: "#FFF2E7" },
  pillarText: { flex: 1, fontSize: 11, color: "#4F647A" },
  score: { fontSize: 12, fontWeight: "800", color: "#263E57" },
  real: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: "#FFF1E3",
  },
  realLabel: { fontSize: 12, color: "#945221", fontWeight: "700" },
  realValue: { fontSize: 12, fontWeight: "800", color: "#945221" },
  tip: { fontSize: 12, lineHeight: 18, color: "#92613E", marginTop: 10 },
});
