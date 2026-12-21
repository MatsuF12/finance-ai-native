import { initialsOf } from "@/domains/auth/utils/user-profile.util";
import { cn } from "@/shared/utils/cn.util";

type AvatarSize = "sm" | "md" | "lg";

interface UserAvatarProps {
  name: string;
  size?: AvatarSize;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: "size-9 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-xl",
};

export function UserAvatar({ name, size = "md" }: UserAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-surface-raised font-semibold text-ink shadow-soft",
        SIZE_CLASSES[size],
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
