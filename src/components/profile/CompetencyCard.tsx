import { Text } from "react-native";
import type { Competency } from "@/types/profile";
import RadarChart from "./RadarChart";
import { ProfilePanel, profileStyles as p } from "./ProfileControls";

export default function CompetencyCard({ data }: { data: Competency }) {
  return (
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
    </ProfilePanel>
  );
}
