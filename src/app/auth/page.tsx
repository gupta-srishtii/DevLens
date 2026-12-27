import type { Metadata } from "next";
import { AuthWorkspace } from "@/components/auth/auth-workspace";

export const metadata: Metadata = {
  title: "GitHub Connection",
  description:
    "Connect your GitHub account with minimum permissions for private repositories and Push Guardian.",
};

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const params = await searchParams;
  return <AuthWorkspace errorCode={typeof params.error === "string" ? params.error : ""} />;
}
