import { z } from "zod";

// the hash of the tx that recorded the record's canonical hash on chain
export const updateSignatureSchema = z.object({
  signature: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/, "Must be a transaction hash (0x + 64 hex characters)")
    .transform((signature) => signature.toLowerCase()),
});
