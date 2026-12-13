import { SettingsPage as SettingsPageContent } from "@/app/(workspace)/settings/_components/settings-page";
import { ThemeSection } from "@/app/(workspace)/settings/_components/theme-section";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <div className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6 sm:pt-10 lg:px-8 lg:pt-12">
        <header className="max-w-2xl">
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Appearance, AI providers, data portability and privacy.
          </p>
        </header>
        <div className="mt-8">
          <ThemeSection />
        </div>
      </div>
      <SettingsPageContent />
    </>
  );
}
