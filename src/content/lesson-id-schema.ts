import { z } from "zod";

const levelSlug = "[a-z0-9]+(?:-[a-z0-9]+)*";

export const levelSlugSchema = z
  .string()
  .regex(new RegExp(`^${levelSlug}$`), "Slug level tidak valid");

export const lessonIdSchema = z
  .string()
  .regex(
    new RegExp(`^(?:n5|n4|n3|n2|n1|jft)/${levelSlug}/${levelSlug}$`),
    "Id materi harus berbentuk exam/bab/level",
  );
