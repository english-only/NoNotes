"use client";

import { Sun } from "lucide-react";

import {
  OptionGroup,
  Panel,
  Row,
  SettingsSection,
} from "@/app/(workspace)/settings/_components/section";
import { useSettings, type TextSize } from "@/lib/db/manan/settings";
import { useToast } from "@/components/manan/toast";

/**
 * Manan v2 is Deep Indigo, light-only (SPEC §18.1). Reading size and density
 * live in `meta` with the rest of the settings so an export carries them.
 */
export function AppearanceSection() {
  const { settings, update } = useSettings();
  const toast = useToast();

  async function handleChange(patch: {
    textSize?: TextSize;
    density?: "comfortable" | "compact";
  }) {
    await update(patch);
    toast.push({ title: "Appearance saved", tone: "success" });
  }

  return (
    <SettingsSection
      description="Deep Indigo on a warm cream page, light only. Reading size and density change how the workspace fits your eyes."
      id="appearance"
      index="02"
      title="Appearance"
    >
      <Panel>
        <Row
          hint="Manan v2 ships one light theme, Deep Indigo. There is no dark theme to switch to, so text contrast stays predictable."
          label="Theme"
        >
          <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border/70 bg-surface-2 px-3 text-sm font-medium text-foreground">
            <Sun aria-hidden="true" className="size-4 text-primary" />
            Light only
          </span>
        </Row>

        <div className="border-b border-border/50 py-4">
          <OptionGroup
            columns={4}
            legend="Reading size"
            name="text-size"
            onChange={(value) => void handleChange({ textSize: value as TextSize })}
            options={[
              { value: "15", label: "15 px" },
              { value: "16", label: "16 px", hint: "Default" },
              { value: "17", label: "17 px" },
              { value: "18", label: "18 px" },
            ]}
            value={settings.textSize}
          />
        </div>

        <div className="border-b border-border/50 py-4">
          <OptionGroup
            columns={2}
            legend="Density"
            name="density"
            onChange={(value) =>
              void handleChange({ density: value as "comfortable" | "compact" })
            }
            options={[
              { value: "comfortable", label: "Comfortable", hint: "More space" },
              { value: "compact", label: "Compact", hint: "More on screen" },
            ]}
            value={settings.density}
          />
        </div>

        <div className={settings.density === "compact" ? "pt-4" : "pt-6"}>
          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
            Preview
          </p>
          <p
            className="mt-2 max-w-prose font-heading text-lg leading-snug text-foreground"
            style={{ fontSize: `${Number(settings.textSize) + 2}px` }}
          >
            The syllabus is a map. Your notes are the territory.
          </p>
          <p
            className={
              settings.density === "compact"
                ? "mt-1 text-sm leading-5 text-muted-foreground"
                : "mt-2 text-sm leading-6 text-muted-foreground"
            }
            style={{ fontSize: `${settings.textSize}px` }}
          >
            A short paragraph shows the reading size. Numbers in this app use
            the mono face with tabular figures, so marks and clocks line up.
          </p>
        </div>
      </Panel>
    </SettingsSection>
  );
}
