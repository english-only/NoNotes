"use client";

import Link from "next/link";
import { useState } from "react";

import {
  InlineNote,
  Panel,
  Row,
  SettingsSection,
} from "@/app/(workspace)/settings/_components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/manan/toast";
import { useSettings } from "@/lib/db/manan/settings";

export function ProfileSection() {
  const { settings, update } = useSettings();
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = draft ?? settings.learnerName;
  const dirty = name.trim() !== settings.learnerName;

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await update({ learnerName: name.trim().slice(0, 80) });
      setDraft(null);
      toast.push({ title: "Profile saved", tone: "success" });
    } catch {
      setError("Could not save your profile on this device. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsSection
      description="What Manan calls you, and the cohort the workspace uses. Hosted account contact details arrive with sign-up."
      id="profile"
      index="01"
      title="Profile"
    >
      <Panel>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          <Row
            hint="Shown only on this device in the local demo. It is included in your JSON export."
            htmlFor="profile-name"
            label="Name"
          >
            <Input
              autoComplete="name"
              id="profile-name"
              maxLength={80}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="How should Manan address you?"
              value={name}
            />
            <Button disabled={!dirty} loading={saving} type="submit">
              Save profile
            </Button>
          </Row>
        </form>

        <div className="border-b border-border/50 py-4">
          <Row
            hint="The cohort year selects which syllabus document applies. It stays editable in Study."
            label="HSC cohort"
          >
            <span className="font-mono text-sm tabular-nums text-foreground">
              {settings.cohortYear}
            </span>
            <Link
              className="text-xs text-primary underline underline-offset-2 hover:text-foreground"
              href="#study"
            >
              Change in Study
            </Link>
          </Row>
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </Panel>

      <InlineNote>
        This build is running as a local demo, so there is no sign-in account, contact email or
        parent/guardian record stored here. Export or delete study data on the{" "}
        <Link className="text-primary underline underline-offset-2 hover:text-foreground" href="/account">
          Account page
        </Link>
        .
      </InlineNote>
    </SettingsSection>
  );
}
