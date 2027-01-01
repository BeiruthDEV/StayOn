import { Suspense } from "react";
import { Workspace } from "@/components/workspace";
import { Loading } from "@/components/ui";

export default async function Page({ params }: PageProps<"/editais/[id]">) {
  const { id } = await params;
  return (
    <Suspense fallback={<Loading />}>
      <Workspace id={id} />
    </Suspense>
  );
}
