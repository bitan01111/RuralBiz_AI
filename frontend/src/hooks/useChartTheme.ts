import { useTheme } from "@/context/ThemeContext";

export function useChartTheme() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return {
    isDark,
    gridColor: isDark ? "#1E3350" : "#E2E8F0",
    axisColor: isDark ? "#94A3B8" : "#5A6B7F",
    tooltipStyle: {
      backgroundColor: isDark ? "#0F1D32" : "#FFFFFF",
      borderColor: isDark ? "#253E60" : "#E2E8F0",
      color: isDark ? "#F1F5F9" : "#10243A",
      borderRadius: "10px",
      fontSize: "12px",
      boxShadow: "0 10px 25px -5px rgba(0,0,0,0.2)",
    },
    emerald: isDark ? "#35C982" : "#16A36A",
    sky: "#38BDF8",
    indigo: "#6366F1",
    violet: "#8B5CF6",
    amber: "#F5B942",
    navyOrLight: isDark ? "#38BDF8" : "#10243A",
  };
}
