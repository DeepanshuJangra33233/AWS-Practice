// src/app/api/auth/set-password/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cognitoSetNewPassword, decodeIdToken } from "@/lib/cognito";
import { getSession } from "@/lib/session";
import { setPasswordSchema } from "@/lib/validations";
import type { UserRole } from "@/../types/index";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, error: "Invalid request body" },
        { status: 400 },
      );
    }

    const parsed = setPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email, newPassword } = parsed.data;

    // cognitoSession and username come from the login challenge response
    const { cognitoSession, username } = body as {
      cognitoSession?: string;
      username?: string;
    };

    if (!cognitoSession || !username) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing session data. Please start from the login page.",
        },
        { status: 400 },
      );
    }

    // Respond to NEW_PASSWORD_REQUIRED challenge
    const result = await cognitoSetNewPassword(
      username,
      newPassword,
      cognitoSession,
    );

    if (result.kind === "error") {
      return NextResponse.json(
        { success: false, error: result.message },
        { status: 400 },
      );
    }

    // Decode token and start session
    const decoded = decodeIdToken(result.idToken);
    const role = (decoded["custom:role"] ?? "user") as UserRole;

    // Store only safe user fields — no tokens in the cookie
    const session = await getSession();
    session.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name ?? email,
      role,
    };
    await session.save();

    return NextResponse.json({
      success: true,
      user: {
        id: decoded.sub,
        email: decoded.email,
        name: decoded.name ?? email,
        role,
      },
    });
  } catch (err) {
    console.error("[/api/auth/set-password]", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
