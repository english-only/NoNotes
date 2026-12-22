import { AboutSection } from "@/features/settings/components/about-section";
import { SettingsView } from "@/features/settings/components/settings-view";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView about={<AboutSection />} />;
}
