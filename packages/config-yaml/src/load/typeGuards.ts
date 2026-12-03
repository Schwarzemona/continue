// Modified in the "Continue非公式日本語版" fork (© Schwarzemona) - see FORK_CHANGES.md
import * as z from "zod";
import { blockItemWrapperSchema } from "../schemas/index.js";

export const isBlockItemWrapper = (
  block: unknown,
): block is z.infer<ReturnType<typeof blockItemWrapperSchema<z.ZodObject>>> => {
  const baseSchema = z.object({});
  const schema = blockItemWrapperSchema(baseSchema);

  return schema.safeParse(block).success;
};
