import { supportButtonStyle, supportInitial } from "@/lib/support-model";
import type { SupportSite } from "@/lib/support-types";
/** The website's initial on its own color. */
export function WebsiteTile({ site }: { site: SupportSite }) {
  return (
    <span
      className="support-site-tile"
      style={supportButtonStyle(site.accent, site.button_text_color)}
      aria-hidden="true"
    >
      {supportInitial(site.name)}
    </span>
  );
}
