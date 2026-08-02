import { useRouter } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { navigateBackToDashboard } from "../lib/navigation";

type ScreenHeaderProps = {
  title?: string;
  onBack?: () => void;
  compact?: boolean;
};

export default function ScreenHeader({ title, onBack, compact }: ScreenHeaderProps) {
  const router = useRouter();

  return (
    <View style={[styles.row, compact && styles.rowCompact]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={onBack ?? (() => navigateBackToDashboard(router))}
        accessibilityRole="button"
        accessibilityLabel="Retour"
      >
        <Text style={styles.backText}>← Retour</Text>
      </TouchableOpacity>
      {!!title && (
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 12,
  },
  rowCompact: {
    paddingTop: 4,
    paddingBottom: 0,
  },
  backButton: {
    paddingVertical: 8,
    paddingRight: 12,
  },
  backText: {
    color: "#8CC6FF",
    fontSize: 16,
    fontWeight: "700",
  },
  title: {
    flex: 1,
    color: "#F6F8FF",
    fontSize: 17,
    fontWeight: "800",
  },
});
