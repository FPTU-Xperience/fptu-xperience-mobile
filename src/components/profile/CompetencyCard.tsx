import { StyleSheet, Text, View } from "react-native";
import type { Competency } from "@/types/profile";
import RadarChart from "./RadarChart";
import { ProfilePanel, profileStyles as p } from "./ProfileControls";
const format = (value: number | null) =>
  value === null
    ? "—"
    : value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
export default function CompetencyCard({ data }: { data: Competency }) {
  return (
    <>
      <ProfilePanel
        title="Bản đồ trải nghiệm"
        subtitle={
          data.semester
            ? `Radar chính thức · học kỳ ${data.semester}`
            : data.quote
        }
      >
        {data.axes.length ? (
          <RadarChart axes={data.axes} realWorldScore={data.realWorldScore} />
        ) : (
          <Text style={p.body}>{data.note}</Text>
        )}
        <View style={s.metrics}>
          {[
            ["Độ sâu", `${format(data.depth)}/100`],
            [
              "Độ đều",
              data.evenness === null ? "—" : `${format(data.evenness * 100)}%`,
            ],
            ["Hệ số thực tế", `×${format(data.factor)}`],
          ].map(([label, value]) => (
            <View key={label} style={s.metric}>
              <Text style={s.label}>{label}</Text>
              <Text style={s.value}>{value}</Text>
            </View>
          ))}
        </View>
        <Text style={s.note}>
          ERI = Độ sâu × (0,5 + 0,5 × Độ đều) × Hệ số thực tế. Trải nghiệm thực
          tế nằm ngoài sáu trục radar.
        </Text>
      </ProfilePanel>
      {!!data.axes.length && (
        <ProfilePanel
          title="Định vị danh hiệu"
          subtitle="Danh hiệu được xác định từ sáu trụ cột chính."
        >
          {data.profileTitle && (
            <Text style={s.title}>{data.profileTitle}</Text>
          )}
          {[
            ...data.axes,
            { label: "Thực tế (+1)", value: data.realWorldScore ?? null },
          ].map((axis) => (
            <View key={axis.label} style={s.barRow}>
              <View style={s.barHeading}>
                <Text style={s.label}>{axis.label}</Text>
                <Text style={s.barValue}>{format(axis.value)}/100</Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={axis.label}
                accessibilityValue={
                  axis.value === null
                    ? undefined
                    : { min: 0, max: 100, now: axis.value }
                }
                style={s.track}
              >
                <View
                  style={[
                    s.fill,
                    {
                      width: `${Math.max(0, Math.min(100, axis.value ?? 0))}%`,
                    },
                  ]}
                />
              </View>
            </View>
          ))}
        </ProfilePanel>
      )}
    </>
  );
}
const s = StyleSheet.create({
  metrics: { flexDirection: "row", gap: 8 },
  metric: {
    flex: 1,
    borderRadius: 12,
    padding: 10,
    backgroundColor: "#F3F7FA",
    gap: 6,
  },
  label: { fontSize: 11, color: "#60758A" },
  value: { fontSize: 15, fontWeight: "800", color: "#2D4660" },
  note: { fontSize: 11, lineHeight: 18, color: "#6D7F90" },
  title: { fontSize: 17, fontWeight: "800", color: "#B8511A" },
  barRow: { gap: 7 },
  barHeading: { flexDirection: "row", justifyContent: "space-between" },
  barValue: { fontSize: 12, fontWeight: "700", color: "#4B657E" },
  track: {
    height: 7,
    backgroundColor: "#E9EEF3",
    borderRadius: 6,
    overflow: "hidden",
  },
  fill: { height: 7, backgroundColor: "#EA8B4B", borderRadius: 6 },
});
