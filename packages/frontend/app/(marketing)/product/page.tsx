import { bytesText } from "@mokara/shared/format";
import { DAYS } from "@mokara/shared/limits";
import { PAID_PLANS, planInfo, PLANS } from "@mokara/shared/plans";
import { FREE_NOTE } from "@/lib/plan-facts";
import { getPublicMetadata } from "@/lib/seo.server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { Status } from "@/components/site/SiteMarks";
import { SiteIcon } from "@/components/site/SiteIcons";
import { SiteClose, SiteHero, SiteIntro } from "@/components/site/SiteSections";
import { SITE_TEST_RUN } from "@/components/site/site-test-run";
import { AUTH_COOKIE } from "@/lib/cookies";
import { FolderIcon } from "./FolderIcon";
import { ProductProgress } from "./ProductProgress";
import { ProductSupport } from "./ProductSupport";
import { ProductTour } from "./ProductTour";
import "./product.css";

export function generateMetadata(): Metadata {
  return getPublicMetadata("/product");
}

const FIRST_PAID = planInfo(PAID_PLANS[0]);
const WITH_SUPPORT = PLANS.find(({ limits }) => limits.supportSites > 0) ?? FIRST_PAID;

const DRIVE_POINTS = [
  `Images and PDFs, up to ${bytesText(FIRST_PAID.limits.maxFileBytes)} each on ${FIRST_PAID.name}`,
  "Folders and search across the workspace",
  `Deleted files can be restored for ${DAYS.trash} days`,
];
const FOLDERS = [
  ["Brand", "12 items"],
  ["Contracts", "4 items"],
];
const FILES = [
  { name: "homepage-draft.png", note: "1.8 MB, Jonas", image: SITE_TEST_RUN[0].image },
  { name: "brand-guide.pdf", note: "4.2 MB, Mira" },
  { name: "projects-page.png", note: "920 KB, Siti", image: SITE_TEST_RUN[2].image },
];

export default async function ProductPage() {
  const hasSession = (await cookies()).has(AUTH_COOKIE);
  const start = (
    <Link className="site-btn site-btn-white" href={hasSession ? "/tasks" : "/signup"}>
      {hasSession ? "Open your workspace" : "Start your workspace"}
    </Link>
  );

  return (
    <main id="main" className="site site-page site-p-product">
      <SiteHero
        title={
          <>
            From first idea
            <br />
            to finished.
          </>
        }
        lede="Tasks, files, customer requests and website tests share one workspace. Your team can follow the work without hopping between apps."
        actions={
          <>
            {start}
            <Link className="site-btn site-btn-line" href="/pricing">
              See pricing
            </Link>
          </>
        }
        note={FREE_NOTE}
      >
        <ProductTour />
      </SiteHero>

      <section>
        <div className="site-wrap">
          <SiteIntro title="Progress adds itself up.">
            Finish a task and its project and KPIs move with it. Nobody has to write a status
            report.
          </SiteIntro>
          <ProductProgress />
        </div>
      </section>

      <section>
        <div className="site-wrap">
          <SiteIntro title="A customer asks. It becomes work.">
            Put a form on your website, in your own color. Requests land in your support inbox,
            where you can reply or turn one into a task.
          </SiteIntro>
          <ProductSupport />
          <p className="site-fine">
            Support forms come with {WITH_SUPPORT.name} and up.{" "}
            <Link className="site-link" href="/pricing">
              Compare plans
            </Link>
          </p>
        </div>
      </section>

      <section className="site-drive">
        <div className="site-wrap">
          <div>
            <h2>Files stay where the work is.</h2>
            <p className="site-lede">
              mDrive is your workspace’s shared folder. Attach files to a task or comment, or keep
              them here for everyone.
            </p>
            <ul className="site-ticks">
              {DRIVE_POINTS.map((point) => (
                <li key={point}>
                  <SiteIcon name="tick" weight={2.2} />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="demo-card demo-files">
            <h3>mDrive</h3>
            <div className="demo-folders">
              {FOLDERS.map(([name, count]) => (
                <div key={name}>
                  <FolderIcon />
                  <span>
                    {name}
                    <small>{count}</small>
                  </span>
                </div>
              ))}
            </div>
            <ul className="demo-grid">
              {FILES.map((file) => (
                <li key={file.name}>
                  <div>{file.image ? <Image src={file.image} alt="" sizes="190px" /> : <i />}</div>
                  <b>{file.name}</b>
                  <small>{file.note}</small>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="site-night">
        <div className="site-wrap">
          <SiteIntro title="Know your website still works.">
            Write the steps once. After a change, your agent walks through them and brings back a
            screenshot of each one.
          </SiteIntro>
          <ol className="site-strip">
            {SITE_TEST_RUN.map((step) => (
              <li key={step.title}>
                <div>
                  <Image
                    src={step.image}
                    alt={`Screenshot of the test step: ${step.title}`}
                    sizes="(max-width: 900px) 50vw, 300px"
                  />
                </div>
                <strong>
                  <Status value="done" />
                  {step.title}
                </strong>
                <p>{step.expected}</p>
              </li>
            ))}
          </ol>
          <p className="site-real">
            A real run on reka-bytes.my, our own studio site. All four steps passed.
          </p>
        </div>
      </section>

      <SiteClose
        title={
          <>
            Bring the first task.
            <br />
            See where it goes.
          </>
        }
        actions={
          <>
            {start}
            <Link className="site-btn site-btn-line" href="/agents">
              Meet the agent side
            </Link>
          </>
        }
        note="You can start alone and invite your team later."
      />
    </main>
  );
}
