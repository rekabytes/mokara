"use client";

import { useState } from "react";
import { SiteApp, type SiteAppPage } from "@/components/site/SiteApp";
import { TourTasks } from "./TourTasks";
import { TourAnalytics, TourDrive, TourSupport, TourTeam, TourTests } from "./TourPages";

const PAGES = {
  tasks: TourTasks,
  drive: TourDrive,
  support: TourSupport,
  analytics: TourAnalytics,
  uat: TourTests,
  team: TourTeam,
};

/** Working example of the app: every page in the menu opens. */
export function ProductTour() {
  const [page, setPage] = useState<SiteAppPage>("tasks");
  const Page = PAGES[page];

  return (
    <div className="site-stage demo-tour">
      <SiteApp page={page} onPage={setPage} open={page === "tasks"}>
        <Page />
      </SiteApp>
      <p className="site-try">Try it. Open any page from the menu, or pick a task.</p>
    </div>
  );
}
