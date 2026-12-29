/** The signed-in person and a Sign out button, shown at the foot of the sidebar. */
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { LogOut } from "@/lib/icons";
import { useSignOut, useUser } from "@/lib/auth";

export function AccountMenu() {
  const user = useUser();
  const signOut = useSignOut();
  const navigate = useNavigate();

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex items-center justify-between gap-2 px-2 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user.name}</p>
        <p className="truncate text-xs text-muted-foreground">
          {user.teamName} · {user.role === "manager" ? "Manager" : "Member"}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={handleSignOut}>
        <LogOut className="size-4" />
        Sign out
      </Button>
    </div>
  );
}
