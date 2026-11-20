import { z } from "zod";

export const invoiceSchema = z
  .object({
    clientId: z.string().trim().min(1, "Please select a client"),
    invoiceNumber: z
      .string()
      .trim()
      .min(1, "Invoice number is required")
      .regex(/^[a-zA-Z0-9-]+$/, "Only letters, numbers and '-' are allowed"),
    issueDate: z.string().trim().min(1, "Issue date is required"),
    dueDate: z.string().trim().min(1, "Due date is required"),
  })
  .refine(
    (data) => {
      if (!data.issueDate || !data.dueDate) return true;
      return new Date(data.dueDate) >= new Date(data.issueDate);
    },
    {
      message: "Due date must be after issue date",
      path: ["dueDate"],
    }
  );

export type InvoiceFormValues = z.infer<typeof invoiceSchema>;
