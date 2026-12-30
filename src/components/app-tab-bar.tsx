import {
    CalendarDays,
    Compass,
    Sparkles,
    Users,
    NotepadText,
    type LucideIcon,
} from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const ACTIVE = '#F97316';
const INACTIVE = '#8E8E93';

// center: true => hiển thị dạng nút tròn nổi lên trên thanh bar
type TabConfig = { icon: LucideIcon; label: string; center?: boolean };

// key = tên route (tên file trong app/(tabs)). Route không có ở đây sẽ không hiện trên bar
// (vd: scan, my-clubs).
const TABS: Record<string, TabConfig> = {
    explore: { icon: Compass, label: 'Khám phá' },
    allClubs: { icon: Users, label: 'Câu lạc bộ' },
    schedule: { icon: CalendarDays, label: 'Lịch trình', center: true },
    activity: { icon: Sparkles, label: 'Hoạt động' },
    'my-clubs': { icon: NotepadText, label: 'Đơn của tôi' },
};

// All tab routes are top-level entries in the Tabs navigator. The profile edit
// screen is a root Stack route, so it is intentionally not mapped here.

// Type tối thiểu, khớp với props mà tabBar thực sự nhận
type AppTabBarProps = {
    state: {
        index: number;
        routes: { key: string; name: string }[];
    };
    emitter: {
        emit: (event: {
            type: 'tabPress';
            target: string;
            canPreventDefault: true;
        }) => { defaultPrevented?: boolean };
    };
    navigateToTab: (routeKey: string) => void;
    insets: { bottom: number };
};

export default function AppTabBar({
    state,
    emitter,
    navigateToTab,
    insets,
}: AppTabBarProps) {
    const currentName = state.routes[state.index]?.name;

    return (
        <View style={styles.tabBar}>
            <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
                {state.routes.map((route, index) => {
                    const config = TABS[route.name];
                    if (!config) return null;

                    const focused = route.name === currentName;
                    const isCurrentRoute = state.index === index;
                    const Icon = config.icon;

                    const onPress = () => {
                        const event = emitter.emit({
                            type: 'tabPress',
                            target: route.key,
                            canPreventDefault: true,
                        });
                        // Dùng isCurrentRoute (không dùng focused) để bấm lại tab cha
                        // khi đang ở route phụ vẫn quay về được
                        if (!isCurrentRoute && !event?.defaultPrevented) {
                            navigateToTab(route.key);
                        }
                    };

                    const color = focused ? ACTIVE : INACTIVE;

                    // Nút giữa: vòng tròn cam nổi lên trên thanh bar
                    if (config.center) {
                        return (
                            <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} aria-selected={focused} onPress={onPress} style={styles.centerSlot}>
                                <View style={styles.centerButton}>
                                    <Icon size={28} color="#fff" strokeWidth={2} />
                                </View>
                                <Text
                                    style={[styles.label, styles.centerLabel, { color }]}
                                    numberOfLines={1}>
                                    {config.label}
                                </Text>
                            </Pressable>
                        );
                    }

                    return (
                        <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} aria-selected={focused} onPress={onPress} style={styles.tab}>
                            <Icon size={24} color={color} strokeWidth={focused ? 2.4 : 2} />
                            <Text style={[styles.label, { color }]} numberOfLines={1}>
                                {config.label}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    tabBar: {
        // Reserve the space used by the raised schedule button above the white bar.
        paddingTop: 8,
        backgroundColor: '#F3F7FB',
    },
    container: {
        flexDirection: 'row',
        // flex-end để nút giữa có thể nhô lên trên các tab còn lại
        alignItems: 'flex-end',
        backgroundColor: '#fff',
        paddingTop: 10,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        borderBottomLeftRadius: 20,
        borderBottomRightRadius: 20,
        marginHorizontal: 8,
        marginBottom: 4,
        borderWidth: 1,
        borderColor: '#E0E7EF',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 12,
    },
    tab: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingVertical: 4,
    },
    label: {
        fontSize: 11,
        fontWeight: '500',
    },
    centerSlot: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 4,
    },
    centerButton: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: ACTIVE,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: -6,
        borderWidth: 4,
        borderColor: '#fff',
        shadowColor: ACTIVE,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
        elevation: 8,
    },
    centerLabel: {
        marginTop: 4,
        fontWeight: '600',
    },
});
