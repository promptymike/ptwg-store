import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Podaj poprawny adres e-mail."),
  password: z
    .string()
    .min(8, "Hasło powinno mieć co najmniej 8 znaków.")
    .max(128, "Hasło jest zbyt długie."),
});

export const registerSchema = loginSchema.extend({
  fullName: z
    .string()
    .min(2, "Imię i nazwisko jest za krótkie.")
    .max(80, "Imię i nazwisko jest zbyt długie."),
});

export const passwordResetRequestSchema = z.object({
  email: z.email("Podaj poprawny adres e-mail.").transform((value) =>
    value.trim().toLowerCase(),
  ),
});

export const passwordUpdateSchema = z
  .object({
    password: z
      .string()
      .min(8, "Hasło powinno mieć co najmniej 8 znaków.")
      .max(128, "Hasło jest zbyt długie."),
    passwordConfirmation: z.string(),
  })
  .refine((value) => value.password === value.passwordConfirmation, {
    message: "Hasła nie są identyczne.",
    path: ["passwordConfirmation"],
  });
