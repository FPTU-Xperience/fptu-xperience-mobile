import React from "react";
import { ScrollView, View, Text, Pressable, StyleSheet } from "react-native";
import { LayoutGrid, BookOpen, Award, Settings } from "lucide-react-native";

export type ProfileTab = "overview" | "journey" | "certificates" | "settings";

interface ProfileTabsProps {
  selected: ProfileTab;
  onSelect: (tab: ProfileTab) => void;
}

const ProfileTabs: React.FC<ProfileTabsProps> = ({ selected, onSelect }) => {
  return (
    <View style={styles.container} role="tablist" accessibilityRole="tablist">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {[
          {
            tab: "overview" as ProfileTab,
            label: "Tổng quan",
            Icon: LayoutGrid,
          },
          { tab: "journey" as ProfileTab, label: "Hành trình", Icon: BookOpen },
          {
            tab: "certificates" as ProfileTab,
            label: "Chứng chỉ",
            Icon: Award,
          },
          { tab: "settings" as ProfileTab, label: "Cài đặt", Icon: Settings },
        ].map(({ tab, label, Icon }) => (
          <Pressable
            key={tab}
            onPress={() => onSelect(tab)}
            style={[
              styles.tab,
              selected === tab ? styles.selectedTab : styles.unselectedTab,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: selected === tab }}
            aria-selected={selected === tab}
          >
            <Icon size={20} color={selected === tab ? "#B44016" : "#4A5568"} />
            <Text
              style={[
                styles.label,
                selected === tab
                  ? styles.selectedLabel
                  : styles.unselectedLabel,
              ]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  scrollContent: {
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  tab: {
    minHeight: 48,
    minWidth: 74,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 2,
    gap: 5,
  },
  label: { textAlign: "center" },
  selectedTab: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#B44016",
  },
  unselectedTab: {
    backgroundColor: "#EDF2F6",
    borderWidth: 0,
  },
  selectedLabel: {
    color: "#B44016",
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 22,
  },
  unselectedLabel: {
    color: "#4A5568",
    fontSize: 12,
    fontWeight: "500",
    lineHeight: 22,
  },
});

export default ProfileTabs;
