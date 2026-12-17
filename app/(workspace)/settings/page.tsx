import { AboutSection } from "@/app/(workspace)/settings/_components/about-section";
import { SettingsView } from "@/app/(workspace)/settings/_components/settings-view";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return <SettingsView about={<AboutSection />} />;
}
