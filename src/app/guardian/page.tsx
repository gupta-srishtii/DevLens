import type { Metadata } from "next";
import { GuardianWorkspace } from "@/components/guardian/guardian-workspace";

export const metadata: Metadata = {
  title: "Push Guardian",
  description:
    "Continuous GitHub App monitoring for push and pull request checks, secret leaks, broken imports, and config risks.",
};

export default function GuardianPage() {
  return <GuardianWorkspace />;
}
