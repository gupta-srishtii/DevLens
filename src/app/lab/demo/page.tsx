import type { Metadata } from "next";
import { ImpactLab } from "@/components/impact/lab";
import { createDemoSnapshot } from "@/lib/impact/demo";

export const metadata: Metadata = {
  title: "Guided Change Impact Demo",
  description:
    "An explicitly labeled checkout fixture demonstrates dependency paths, barrel exports, candidate tests and unresolved imports.",
};
export default function DemoPage() {
  return <ImpactLab demo={createDemoSnapshot()} />;
}
