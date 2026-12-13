
import { z } from "zod";

export const productSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(1000),
  price: z.number().nonnegative(),
  category: z.string().trim().min(2).max(60),
  stock: z.number().int().nonnegative().default(0)
});

export type ProductInput = z.infer<typeof productSchema>;
