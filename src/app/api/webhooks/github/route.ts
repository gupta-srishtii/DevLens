import { NextResponse } from "next/server";
import { readGitHubAppConfig } from "@/lib/auth/github-app";
import {
  pullRequestWebhookSchema,
  pushWebhookSchema,
  verifyGitHubWebhookSignature,
} from "@/lib/guardian/webhook";
import { processGuardianEvent } from "@/lib/guardian/github";
import { recordWebhookDelivery } from "@/lib/storage/store";

export const runtime = "nodejs";
export const maxDuration = 45;

export async function POST(request: Request) {
  const cfg = readGitHubAppConfig();
  if (!cfg.webhookSecret) {
    return NextResponse.json(
      {
        error: "GITHUB_WEBHOOK_SECRET is not configured on this server.",
        code: "WEBHOOK_UNCONFIGURED",
      },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyGitHubWebhookSignature(rawBody, signature, cfg.webhookSecret)) {
    return NextResponse.json(
      { error: "Invalid webhook signature.", code: "INVALID_SIGNATURE" },
      { status: 401 },
    );
  }

  const deliveryId = request.headers.get("x-github-delivery");
  const eventName = request.headers.get("x-github-event");
  if (!deliveryId || !eventName) {
    return NextResponse.json(
      { error: "Missing GitHub event headers.", code: "INVALID_HEADERS" },
      { status: 400 },
    );
  }

  if (!recordWebhookDelivery(deliveryId)) {
    return NextResponse.json({ accepted: true, deduplicated: true });
  }

  if (eventName === "ping") {
    return NextResponse.json({ ok: true, event: "ping" });
  }

  let jsonBody: unknown;
  try {
    jsonBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload." }, { status: 400 });
  }

  if (eventName === "push") {
    const parsed = pushWebhookSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unsupported push payload." }, { status: 400 });
    }
    const changed = parsed.data.commits.flatMap((c) => [
      ...c.added.map((path) => ({ path, status: "added" })),
      ...c.modified.map((path) => ({ path, status: "modified" })),
      ...c.removed.map((path) => ({ path, status: "removed" })),
    ]);
    const event = await processGuardianEvent({
      repoFullName: parsed.data.repository.full_name,
      eventType: "push",
      deliveryId,
      branch: parsed.data.ref.replace(/^refs\/heads\//, ""),
      commitSha: parsed.data.after,
      changedPaths: changed,
      installationId: parsed.data.installation?.id,
    });
    return NextResponse.json({ accepted: true, monitored: Boolean(event), event });
  }

  if (eventName === "pull_request") {
    const parsed = pullRequestWebhookSchema.safeParse(jsonBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Unsupported pull_request payload." }, { status: 400 });
    }
    if (!["opened", "synchronize", "reopened"].includes(parsed.data.action)) {
      return NextResponse.json({ accepted: true, ignoredAction: parsed.data.action });
    }
    const event = await processGuardianEvent({
      repoFullName: parsed.data.repository.full_name,
      eventType: "pull_request",
      deliveryId,
      branch: parsed.data.pull_request.head.ref,
      commitSha: parsed.data.pull_request.head.sha,
      prNumber: parsed.data.pull_request.number,
      changedPaths: [],
      installationId: parsed.data.installation?.id,
    });
    return NextResponse.json({ accepted: true, monitored: Boolean(event), event });
  }

  return NextResponse.json({ accepted: true, ignoredEvent: eventName });
}
