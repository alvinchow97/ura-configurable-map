import type { User } from "@configurable-map/config-schema";
import { useId } from "react";

type Props = {
  users: readonly User[] | undefined;
  value: string | null;
  onChange: (id: string | null) => void;
  isLoading: boolean;
};

/**
 * ⚠️ "Viewing as": picks a demo user whose id is sent as X-User-Id. It's how ownership and
 * sharing are demoed between Alice and Bob. It is NOT sign-in (decision D4), and the UI
 * says so. Replace it with a real login (OIDC) and the rest of the app is unchanged.
 */
export const UserSwitcher = ({ users, value, onChange, isLoading }: Props) => {
  const id = useId();
  return (
    <div className="user-switcher">
      <label htmlFor={id}>Viewing as</label>
      <select
        id={id}
        value={value ?? ""}
        disabled={isLoading}
        aria-describedby={`${id}-note`}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">Anonymous</option>
        {users?.map((user) => (
          <option key={user.id} value={user.id}>
            {user.displayName}
          </option>
        ))}
      </select>
      <span
        id={`${id}-note`}
        className="badge badge--warn"
        title="Demo identity: anyone can pick any user. This is not a secure sign-in."
      >
        demo, not secure
      </span>
    </div>
  );
};
