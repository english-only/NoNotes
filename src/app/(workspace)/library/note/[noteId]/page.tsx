import { NoteEditor } from "@/features/library/components/editor/note-editor";

export const metadata = { title: "Note" };

export default async function NotePage({
  params,
}: {
  params: Promise<{ noteId: string }>;
}) {
  const { noteId } = await params;
  return <NoteEditor noteId={noteId} />;
}
