import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import type { SupportSite } from "@/lib/support-types";

export type WebsiteActions = {
  owner: boolean;
  onEdit: (site: SupportSite) => void;
  onToggle: (site: SupportSite) => void;
};

export function WebsiteMenu({
  site,
  owner,
  onEdit,
  onToggle,
}: WebsiteActions & { site: SupportSite }) {
  return (
    <PropertyMenu
      look="icon"
      label={`Actions for ${site.name}`}
      value={<LineIcon name="dots" size={20} weight={3} />}
    >
      {owner && (
        <MenuAction onClick={() => onEdit(site)}>
          <LineIcon name="pencil" />
          Edit website
        </MenuAction>
      )}
      <MenuAction onClick={() => window.open(site.form_url, "_blank", "noopener")}>
        <LineIcon name="external" />
        Preview form
      </MenuAction>
      {owner && (
        <>
          <hr />
          <MenuAction onClick={() => onToggle(site)}>
            <LineIcon name={site.enabled ? "pause" : "play"} />
            {site.enabled ? "Pause new tickets" : "Take new tickets"}
          </MenuAction>
        </>
      )}
    </PropertyMenu>
  );
}
