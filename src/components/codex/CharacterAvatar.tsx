"use client";

import { useEffect, useState } from "react";
import { loadLookImage } from "@/lib/image-store";
import type { CharacterLookVersion, CharacterProfile } from "@/types/story";

interface CharacterAvatarProps {
  character: Pick<CharacterProfile, "name" | "color" | "lookVersions" | "activeLookVersionId">;
  size?: "xs" | "sm" | "md" | "lg";
  preferFullRes?: boolean;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<CharacterAvatarProps["size"]>, string> = {
  xs: "h-4 w-4 text-[8px]",
  sm: "h-7 w-7 text-[11px]",
  md: "h-10 w-10 text-xs",
  lg: "h-14 w-14 text-sm",
};

export function getActiveLookVersion(
  character: Pick<CharacterProfile, "lookVersions" | "activeLookVersionId">,
): CharacterLookVersion | null {
  if (!character.lookVersions || character.lookVersions.length === 0) return null;
  if (character.activeLookVersionId) {
    const found = character.lookVersions.find((v) => v.id === character.activeLookVersionId);
    if (found) return found;
  }
  const withImage = [...character.lookVersions].reverse().find((v) => v.thumbnailDataUrl);
  return withImage ?? null;
}

export function CharacterAvatar({
  character,
  size = "sm",
  preferFullRes = false,
  className = "",
}: CharacterAvatarProps) {
  const activeLook = getActiveLookVersion(character);
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(
    activeLook?.thumbnailDataUrl ?? null,
  );

  useEffect(() => {
    setResolvedSrc(activeLook?.thumbnailDataUrl ?? null);
    if (!preferFullRes || !activeLook?.imageStorageKey) return;
    let cancelled = false;
    void loadLookImage(activeLook.imageStorageKey).then((full) => {
      if (!cancelled && full) {
        setResolvedSrc(full);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeLook?.id, activeLook?.thumbnailDataUrl, activeLook?.imageStorageKey, preferFullRes]);

  const initials = (character.name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  if (resolvedSrc) {
    const framing = activeLook?.specSnapshot?.framing ?? "full_body";
    const pose = activeLook?.specSnapshot?.pose ?? "natural";
    // Full-body renders have head/face in the upper 12-30% of the frame;
    // top-align & gently zoom onto the head/shoulders so avatars show the face instead of the torso.
    const cropClass =
      framing === "bust_portrait"
        ? "object-cover object-top"
        : framing === "three_quarter"
          ? "object-cover object-top scale-[1.2] origin-[50%_22%]"
          : pose === "t_pose"
            ? "object-cover object-top scale-[1.6] origin-[50%_18%]"
            : "object-cover object-top scale-[1.45] origin-[50%_26%]";

    return (
      <span
        style={{ borderColor: `${character.color}99` }}
        className={`relative inline-flex shrink-0 overflow-hidden rounded-full border-2 bg-[#0B0F18] ${SIZE_MAP[size]} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedSrc}
          alt={character.name || "Character portrait"}
          className={`h-full w-full ${cropClass}`}
        />
      </span>
    );
  }

  return (
    <span
      style={{
        borderColor: `${character.color}88`,
        backgroundColor: `${character.color}22`,
        color: character.color,
      }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-bold tracking-tight ${SIZE_MAP[size]} ${className}`}
    >
      {initials || "?"}
    </span>
  );
}
