import type { Metadata } from "next";
import { ImpactLab } from "@/components/impact/lab";

export const metadata: Metadata = {
  title: "Change Impact Lab",
  description:
    "Explore possible code-change ripple effects through AST-derived JS/TS dependency evidence, candidate tests and explicit coverage limits.",
};
export default async function LabPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string | string[]; pr?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <ImpactLab
      initialRepository={typeof params.repo === "string" ? params.repo.slice(0, 300) : ""}
      initialPr={typeof params.pr === "string" ? params.pr.slice(0, 400) : ""}
    />
  );
}
