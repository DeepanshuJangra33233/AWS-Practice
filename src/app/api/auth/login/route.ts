// src/app/api/auth/login/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cognitoLogin, decodeIdToken } from "@/lib/cognito";
import { getSession } from "@/lib/session";
import { loginSchema } from "@/lib/validations";
import type { UserRole, LoginApiResponse } from "@/../types/index";

export async function POST(req: NextRequest) {
  try {
    // 1. Parse + validate body
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<LoginApiResponse>(
        { success: false, error: "Invalid request body" },
        { status: 400 },
      );
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json<LoginApiResponse>(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;

    // 2. Call Cognito
    const result = await cognitoLogin(email, password);

    // 3. Handle first-login password challenge
    if (result.kind === "new_password_required") {
      return NextResponse.json<LoginApiResponse>({
        success: true,
        challenge: "NEW_PASSWORD_REQUIRED",
        cognitoSession: result.session,
        username: result.username,
      });
    }

    // 4. Handle auth error
    if (result.kind === "error") {
      return NextResponse.json<LoginApiResponse>(
        { success: false, error: result.message },
        { status: 401 },
      );
    }

    // 5. Decode idToken server-side to extract user attributes
    const decoded = decodeIdToken(result.idToken);
    const role = (decoded["custom:role"] ?? "user") as UserRole;

    // 6. Persist ONLY safe user fields in the session cookie.
    //    Cognito JWTs are 1-2KB each — storing all three would exceed the
    //    browser's 4KB cookie limit and iron-session would throw.
    //    Tokens are NOT needed in the cookie; authenticated server actions
    //    can re-authenticate via the Cognito refresh token flow when needed.
    const session = await getSession();
    session.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name ?? decoded.email,
      role,
    };
    await session.save();

    // 7. Return only safe fields — tokens never leave the server
    return NextResponse.json<LoginApiResponse>({
      success: true,
      user: {
        id: decoded.sub,
        email: decoded.email,
        name: decoded.name ?? decoded.email,
        role,
      },
    });
  } catch (err) {
    console.error("[/api/auth/login]", err);
    return NextResponse.json<LoginApiResponse>(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
