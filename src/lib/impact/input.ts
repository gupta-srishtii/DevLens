import { z } from "zod";
import { repositorySchema } from "../repository";

export const pullRequestSchema = z
  .string()
  .trim()
  .max(400)
  .transform((input, ctx) => {
    try {
      const url = new URL(input);
      if (
        url.protocol !== "https:" ||
        url.hostname !== "github.com" ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.hash
      )
        throw new Error();
      const match = /^\/([^/]+)\/([^/]+)\/pull\/([1-9]\d{0,8})\/?$/.exec(url.pathname);
      if (!match) throw new Error();
      const ref = repositorySchema.parse(`${match[1]}/${match[2]}`);
      return {
        ...ref,
        number: Number(match[3]),
        url: `https://github.com/${ref.fullName}/pull/${match[3]}`,
      };
    } catch {
      ctx.addIssue({
        code: "custom",
        message:
          "Enter a public PR URL as https://github.com/owner/repo/pull/123, without query parameters or fragments.",
      });
      return z.NEVER;
    }
  });
export const impactRequestSchema = z
  .object({
    repository: z.string().max(300).optional(),
    pullRequest: z.string().max(400).optional(),
  })
  .transform((input, ctx) => {
    if (input.pullRequest) {
      const pr = pullRequestSchema.safeParse(input.pullRequest);
      if (!pr.success) {
        ctx.addIssue({ code: "custom", message: pr.error.issues[0]!.message });
        return z.NEVER;
      }
      if (input.repository) {
        const ref = repositorySchema.safeParse(input.repository);
        if (!ref.success || ref.data.fullName.toLowerCase() !== pr.data.fullName.toLowerCase()) {
          ctx.addIssue({
            code: "custom",
            message: "The PR must belong to the selected repository.",
          });
          return z.NEVER;
        }
      }
      return {
        ref: { owner: pr.data.owner, repo: pr.data.repo, fullName: pr.data.fullName },
        pr: pr.data,
      };
    }
    const ref = repositorySchema.safeParse(input.repository);
    if (!ref.success) {
      ctx.addIssue({
        code: "custom",
        message: "Choose a public repository or enter a pull-request URL.",
      });
      return z.NEVER;
    }
    return { ref: ref.data, pr: null };
  });
