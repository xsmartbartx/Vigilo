import { switchOrg } from "../../app/console/actions";
import type { Org } from "../../lib/nexora/data";
import { Badge, Button } from "../ui";

// A plain form: works without client JS. The select posts the chosen org to a
// server action, which checks membership before remembering it.
export function OrgSwitcher({ orgs, active }: { orgs: Org[]; active: Org }) {
  return (
    <div className="flex min-w-0 items-center gap-3 text-sm">
      <form action={switchOrg} className="flex min-w-0 items-center gap-2">
        <label htmlFor="org-switcher" className="sr-only">
          Organisation
        </label>
        <select
          key={active.id}
          id="org-switcher"
          name="org_id"
          defaultValue={active.id}
          className="h-8 w-56 min-w-0 truncate rounded-nx-md border border-nx-border-input bg-nx-bg px-2 text-nx-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-nx-accent"
        >
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" variant="secondary">
          Switch
        </Button>
      </form>
      <span className="hidden sm:inline-flex">
        <Badge>{active.role}</Badge>
      </span>
    </div>
  );
}
