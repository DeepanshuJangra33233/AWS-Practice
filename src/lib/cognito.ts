// src/lib/cognito.ts  ← SERVER ONLY — AWS credentials never leave this file
import {
  AdminCreateUserCommand,
  AuthFlowType,
  ChallengeNameType,
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import crypto from "crypto";
import type { UserRole } from "@/../types/index";

// ── Singleton Cognito client ──────────────────────────────────────────────────
const client = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

const POOL_ID = process.env.COGNITO_USER_POOL_ID!;
const CLIENT_ID = process.env.COGNITO_CLIENT_ID!;
const CLIENT_SECRET = process.env.COGNITO_CLIENT_SECRET ?? "";

// ── Secret hash (only needed when the app client has a secret) ────────────────
function secretHash(username: string): Record<string, string> {
  if (!CLIENT_SECRET) return {};
  const hash = crypto
    .createHmac("sha256", CLIENT_SECRET)
    .update(username + CLIENT_ID)
    .digest("base64");
  return { SECRET_HASH: hash };
}

// ── Result types ──────────────────────────────────────────────────────────────
export type LoginResult =
  | {
      kind: "success";
      accessToken: string;
      idToken: string;
      refreshToken: string;
    }
  | { kind: "new_password_required"; session: string; username: string }
  | { kind: "error"; message: string };

// ── Login with email + password ───────────────────────────────────────────────
export async function cognitoLogin(
  email: string,
  password: string,
): Promise<LoginResult> {
  try {
    const res = await client.send(
      new InitiateAuthCommand({
        AuthFlow: AuthFlowType.USER_PASSWORD_AUTH,
        ClientId: CLIENT_ID,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          ...secretHash(email),
        },
      }),
    );

    if (res.ChallengeName === ChallengeNameType.NEW_PASSWORD_REQUIRED) {
      return {
        kind: "new_password_required",
        session: res.Session!,
        username: email,
      };
    }

    if (!res.AuthenticationResult) {
      return { kind: "error", message: "No authentication result returned" };
    }

    return {
      kind: "success",
      accessToken: res.AuthenticationResult.AccessToken!,
      idToken: res.AuthenticationResult.IdToken!,
      refreshToken: res.AuthenticationResult.RefreshToken!,
    };
  } catch (err) {
    return { kind: "error", message: errorMessage(err) };
  }
}

// ── Respond to NEW_PASSWORD_REQUIRED challenge ────────────────────────────────
export async function cognitoSetNewPassword(
  username: string,
  newPassword: string,
  session: string,
): Promise<LoginResult> {
  try {
    const res = await client.send(
      new RespondToAuthChallengeCommand({
        ClientId: CLIENT_ID,
        ChallengeName: ChallengeNameType.NEW_PASSWORD_REQUIRED,
        Session: session,
        ChallengeResponses: {
          USERNAME: username,
          NEW_PASSWORD: newPassword,
          ...secretHash(username),
        },
      }),
    );

    if (!res.AuthenticationResult) {
      return {
        kind: "error",
        message: "Password change failed — please try again",
      };
    }

    return {
      kind: "success",
      accessToken: res.AuthenticationResult.AccessToken!,
      idToken: res.AuthenticationResult.IdToken!,
      refreshToken: res.AuthenticationResult.RefreshToken!,
    };
  } catch (err) {
    return { kind: "error", message: errorMessage(err) };
  }
}

// ── Super admin: create a user with role ──────────────────────────────────────
//
// KEY FIX: MessageAction: SUPPRESS has been removed.
//
// With SUPPRESS → Cognito creates the user silently, NO email is sent.
// Without it    → Cognito automatically sends an invitation email to the
//                 user containing their username and temporary password.
//
// The email uses the template configured in your User Pool under:
// AWS Console → Cognito → User Pool → Messaging → Email templates
//
export async function cognitoAdminCreateUser(input: {
  email: string;
  name: string;
  phone: string;
  role: UserRole;
}): Promise<
  { success: true; sub: string } | { success: false; message: string }
> {
  try {
    const res = await client.send(
      new AdminCreateUserCommand({
        UserPoolId: POOL_ID,
        Username: input.email,
        // No MessageAction here — Cognito will send the invitation email
        DesiredDeliveryMediums: ["EMAIL"],
        UserAttributes: [
          { Name: "email", Value: input.email },
          { Name: "email_verified", Value: "true" },
          { Name: "name", Value: input.name },
          { Name: "phone_number", Value: input.phone },
          { Name: "custom:role", Value: input.role },
        ],
      }),
    );

    const sub =
      res.User?.Attributes?.find((a) => a.Name === "sub")?.Value ?? "";
    return { success: true, sub };
  } catch (err) {
    return { success: false, message: errorMessage(err) };
  }
}

// ── Decode idToken server-side (no external library) ──────────────────────────
export function decodeIdToken(idToken: string): Record<string, string> {
  try {
    const payload = idToken.split(".")[1];
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function generateTempPassword(): string {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const digits = "0123456789";
  const symbols = "!@#$%^&*";
  const all = upper + lower + digits + symbols;
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = 0; i < 8; i++) chars.push(pick(all));
  return chars.sort(() => Math.random() - 0.5).join("");
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    const msg = err.message;
    if (msg.includes("Incorrect username or password"))
      return "Incorrect email or password.";
    if (msg.includes("User is not confirmed"))
      return "Account not confirmed. Check your email.";
    if (msg.includes("Password attempts exceeded"))
      return "Too many failed attempts. Try again later.";
    if (msg.includes("User does not exist"))
      return "No account found with this email.";
    if (msg.includes("UsernameExistsException"))
      return "An account with this email already exists.";
    if (msg.includes("InvalidParameterException"))
      return "Invalid parameter. Check phone format (+country code).";
    return msg;
  }
  return "An unexpected error occurred";
}
