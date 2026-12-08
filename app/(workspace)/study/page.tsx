import { StudyPicker } from "@/app/(workspace)/study/_components/study-picker";

export const metadata = { title: "Study" };

export default function StudyPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <h1 className="font-heading text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
            Study
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Pick a deck, recall first, then rate how well you knew it.
          </p>
        </div>
      </section>

      <StudyPicker />
    </div>
  );
}
