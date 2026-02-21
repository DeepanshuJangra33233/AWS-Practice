// src/lib/session.ts
// ⚠️  This file is SERVER-ONLY. Never import from client components.

import { getIronSession, IronSession, IronSessionOptions } from "iron-session";
import { cookies } from "next/headers";
import type { IronSessionData } from "../../types/index";

export const sessionOptions: IronSessionOptions = {
  password: process.env.SESSION_SECRET as string,
  cookieName: "app_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true, // never readable by JS in the browser
    sameSite: "lax",
    maxAge: 60 * 60 * 8, // 8 hours
  },
};

export async function getSession(): Promise<IronSession<IronSessionData>> {
  const session = await getIronSession<IronSessionData>(
    await cookies(),
    sessionOptions,
  );
  return session;
}

export async function getSessionUser() {
  const session = await getSession();
  return session.user ?? null;
}
