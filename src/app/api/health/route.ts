import { NextResponse } from "next/server";
import packageJson from "../../../../package.json";

export async function GET() {
  const emulatorsEnabled = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";
  const firebaseClientConfigured =
    emulatorsEnabled ||
    Boolean(
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
    );

  return NextResponse.json({
    status: "ok",
    app: "story-time",
    version: packageJson.version,
    storageNamespace: "storyTimeUsers",
    firebaseProjectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "prototypes-19dff",
    firebaseClientConfigured,
    emulatorsEnabled,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}
