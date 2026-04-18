import EditorLayout from "./components/EditorLayout";

export default function Page({ params }: { params: { id: string } }) {
  return <EditorLayout workflowId={params.id} />;
}