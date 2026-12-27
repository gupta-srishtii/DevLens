import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { constantTimeEqual } from "../auth/crypto";

/** Verifies GitHub's X-Hub-Signature-256 HMAC header using constant-time comparison. */
export function verifyGitHubWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | null,
): boolean {
  if (!secret || !signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected = `sha256=${createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
  return constantTimeEqual(signatureHeader, expected);
}

export const pushWebhookSchema = z.object({
  ref: z.string(),
  after: z.string(),
  repository: z.object({
    full_name: z.string(),
    private: z.boolean(),
    default_branch: z.string().optional(),
  }),
  installation: z.object({ id: z.number() }).optional(),
  commits: z
    .array(
      z.object({
        id: z.string(),
        message: z.string(),
        added: z.array(z.string()).default([]),
        modified: z.array(z.string()).default([]),
        removed: z.array(z.string()).default([]),
      }),
    )
    .default([]),
});

export const pullRequestWebhookSchema = z.object({
  action: z.string(),
  number: z.number(),
  repository: z.object({
    full_name: z.string(),
    private: z.boolean(),
    default_branch: z.string().optional(),
  }),
  installation: z.object({ id: z.number() }).optional(),
  pull_request: z.object({
    number: z.number(),
    title: z.string(),
    head: z.object({ sha: z.string(), ref: z.string() }),
    base: z.object({ sha: z.string(), ref: z.string() }),
  }),
});
