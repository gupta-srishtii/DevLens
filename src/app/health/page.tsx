import type { Metadata } from "next";
import { HealthWorkspace } from "@/components/revival/health-workspace";

export const metadata: Metadata = {
  title: "Repo Revival & Health Diagnostics",
  description:
    "Inspect broken imports, dependency hygiene, missing tests, configuration mistakes, and actionable patch suggestions.",
};

export default async function HealthPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <HealthWorkspace
      initialRepo={typeof params.repo === "string" ? params.repo.slice(0, 300) : ""}
    />
  );
}
