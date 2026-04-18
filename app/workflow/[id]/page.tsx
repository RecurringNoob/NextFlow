import EditorLayout from "./components/EditorLayout";

// Make the function async and update the params type
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; // 👈 Unwrap params here

  return <EditorLayout workflowId={id} />;
}