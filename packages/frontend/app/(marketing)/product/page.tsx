import { getPublicMetadata } from "@/lib/seo.server";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { Status } from "@/components/site/SiteBoard";
import { SiteIcon } from "@/components/site/SiteIcons";
import { SiteClose, SiteHero, SiteIntro } from "@/components/site/SiteSections";
import { SITE_TEST_RUN } from "@/components/site/site-test-run";
import { AUTH_COOKIE } from "@/lib/cookies";
import { ProductBoard } from "./ProductBoard";
import { ProductHeatmap } from "./ProductHeatmap";
import { ProductProgress } from "./ProductProgress";
import { ProductSupport } from "./ProductSupport";
import "./product.css";

export function generateMetadata(): Metadata {
  return getPublicMetadata("/product");
}

const DRIVE_POINTS = [
  "Images and PDFs, up to 100 MB each on Starter",
  "Folders and search across the workspace",
  "Deleted files can be restored for 30 days",
];
const FILES = [
  { kind: "dir", name: "Brand", by: "12 items", size: "" },
  { kind: "dir", name: "Contracts", by: "4 items", size: "" },
  { kind: "pdf", name: "brand-guide.pdf", by: "Mira Tan", size: "4.2 MB" },
  { kind: "img", name: "homepage-draft.png", by: "Jonas Weber", size: "1.8 MB" },
  { kind: "pdf", name: "token-inventory.pdf", by: "Jonas Weber", size: "640 KB" },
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
        note="Free for up to 3 people per team. No credit card."
      >
        <ProductBoard />
      </SiteHero>

      <section>
        <div className="site-wrap">
          <SiteIntro title="Progress adds itself up.">
            Finish a task and its project and goals move with it. Nobody has to write a status
            report.
          </SiteIntro>
          <ProductProgress />
          <ProductHeatmap />
        </div>
      </section>

      <section>
        <div className="site-wrap">
          <SiteIntro title="A customer asks. It becomes work.">
            Put a form on your website and requests land in your support inbox. Reply there, or turn
            one into a task.
          </SiteIntro>
          <ProductSupport />
          <p className="site-fine">
            Support forms come with Starter and up.{" "}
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
          <div className="site-fbox">
            <div className="site-fbox-h">
              <b>mDrive</b>
              <span>Atlas Studio</span>
            </div>
            <ul>
              {FILES.map((file) => (
                <li key={file.name}>
                  <i className={`site-${file.kind}`}>
                    {file.kind === "dir" ? (
                      <SiteIcon name="folder" size={20} />
                    ) : (
                      file.kind.toUpperCase()
                    )}
                  </i>
                  <b>{file.name}</b>
                  <span>{file.by}</span>
                  <span>{file.size}</span>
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
