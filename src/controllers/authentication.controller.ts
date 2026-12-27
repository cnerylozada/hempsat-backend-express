import { randomUUID } from "crypto";
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { verifySignature } from "thirdweb/auth";
import { sepolia } from "thirdweb/chains";
import { thirdwebClient } from "../libs/thirdweb";
import { supabaseAdminClient, supabaseClient } from "../libs/supabase";
import { SIGNATURE_EXPIRY_SECONDS, TOKEN_EXPIRY_DAYS } from "../constants";
import { issueMessage } from "./utils";

const signInSchema = z.object({
  wallet: z.string().min(1),
  smartAccount: z.string().min(1),
  message: z.string().min(1),
  signature: z.string().min(1),
});

const isSignatureExpired = (message: string) => {
  const match = message.match(/deadline:(\d+)/);
  const deadline = match ? parseInt(match[1], 10) : 0;
  const now = Math.floor(Date.now() / 1000);
  const isExpired = now > deadline || deadline - now > SIGNATURE_EXPIRY_SECONDS;
  return isExpired;
};

export const signIn = async (req: Request, res: Response) => {
  const result = signInSchema.safeParse(req.body);
  if (!result.success) {
    res
      .status(400)
      .json({ error: result.error.flatten(issueMessage).fieldErrors });
    return;
  }

  const { wallet, smartAccount, message, signature } = result.data;
  const isValidSignature = await verifySignature({
    message,
    signature,
    address: wallet,
    client: thirdwebClient,
    chain: sepolia,
  });

  if (!isValidSignature) {
    res.status(401).json({ error: "Invalid signature" });
    return;
  }
  if (isSignatureExpired(message)) {
    res.status(401).json({ error: "The signature expired, sign in again" });
    return;
  }

  // the user id (the JWT's sub) doesn't exist before the first sign-in, so these writes use the admin client.
  // The user is only created the first time (ignoreDuplicates): later sign-ins never overwrite smart_account.
  const admin = supabaseAdminClient();
  const { error: upsertError } = await admin.from("users").upsert(
    {
      wallet: wallet.toLowerCase(),
      smart_account: smartAccount.toLowerCase(),
    },
    { onConflict: "wallet", ignoreDuplicates: true },
  );

  const { data: user, error: userError } = await admin
    .from("users")
    .select("id")
    .eq("wallet", wallet.toLowerCase())
    .single();

  if (upsertError || userError) {
    res.status(500).json({ error: "Failed to create user" });
    return;
  }

  // Multi-device: every sign-in is its own session (one `sessions` row per token, id = jti).
  // Signing in on a new device doesn't end the others; authMiddleware only checks this token's jti.
  // No limit per user and no "sign out everywhere" yet (that would be: delete sessions where user_id = userId).
  const userId = user.id;
  const jti = randomUUID();
  const token = jwt.sign(
    { sub: userId, jti },
    process.env.SUPABASE_JWT_SECRET!,
    { expiresIn: `${TOKEN_EXPIRY_DAYS}d` },
  );

  // housekeeping only: removes this user's expired sessions, active ones on other devices stay
  const { error: purgeError } = await supabaseClient(token)
    .from("sessions")
    .delete()
    .eq("user_id", userId)
    .lt("expires_at", new Date().toISOString());

  if (purgeError) console.error("Failed to purge expired sessions", purgeError);

  const expiresAt = new Date(
    Date.now() + TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
  );
  const { error: sessionError } = await supabaseClient(token)
    .from("sessions")
    .insert({ id: jti, user_id: userId, expires_at: expiresAt.toISOString() });

  if (sessionError) {
    res.status(500).json({ error: "Failed to create session" });
    return;
  }

  res.json({ token });
};

// Signs out this device only: deletes the session of the current token (its jti). Other devices stay signed in.
export const signOut = async (req: Request, res: Response) => {
  try {
    const { error } = await supabaseClient(req.token!)
      .from("sessions")
      .delete()
      .eq("id", req.jti!);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.status(204).send();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
