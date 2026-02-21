// src/app/api/admin/create-user/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cognitoAdminCreateUser } from "@/lib/cognito";
import { getSessionUser } from "@/lib/session";
import { createUserSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    // 1. Auth check — superadmin only
    const sessionUser = await getSessionUser();
    if (!sessionUser) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }
    if (sessionUser.role !== "superadmin") {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden: only superadmin can invite users",
        },
        { status: 403 },
      );
    }

    // 2. Validate body
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, error: "Invalid request body" },
        { status: 400 },
      );
    }

    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    // 3. Create user in Cognito with assigned role
    const result = await cognitoAdminCreateUser(parsed.data);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.message },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `User ${parsed.data.email} created with role "${parsed.data.role}". They will receive an invitation email.`,
      sub: result.sub,
    });
  } catch (err) {
    console.error("[/api/admin/create-user]", err);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
