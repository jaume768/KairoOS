import { z } from "zod";
export const post = z
  .object({
    id: z.string().uuid(),
    productId: z
      .string()
      .regex(/^gid:\/\/shopify\/Product\/\d+$/)
      .optional(),
    imageId: z.string().uuid().optional(),
    channel: z.enum(["Instagram", "Facebook"]),
    format: z.enum(["Publicación", "Reel", "Historia"]),
    date: z.string().date(),
    text: z.string().trim().min(1).max(2200),
  })
  .strict();
export type Post = z.infer<typeof post>;
export function agenda(posts: Post[], channel: string) {
  return posts
    .filter((p) => !channel || p.channel === channel)
    .sort((a, b) => a.date.localeCompare(b.date));
}
