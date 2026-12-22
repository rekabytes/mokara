import type { StaticImageData } from "next/image";
import step1 from "@/public/landing/test-step-1.jpg";
import step2 from "@/public/landing/test-step-2.jpg";
import step3 from "@/public/landing/test-step-3.jpg";
import step4 from "@/public/landing/test-step-4.jpg";

export type SiteTestStep = {
  title: string;
  expected: string;
  url: string;
  image: StaticImageData;
  /** Outline over the clicked element: left, top, width, height in percent. */
  box: [number, number, number, number];
};

/** A real website test on reka-bytes.my, shown on Home, Product and Pricing. */
export const SITE_TEST_RUN: SiteTestStep[] = [
  {
    title: "Open the homepage",
    expected: "The hero reads “From rough idea to useful software”.",
    url: "reka-bytes.my",
    image: step1,
    box: [3.5, 24, 34, 48],
  },
  {
    title: "Click About in the navigation",
    expected: "The About page opens and says who the studio is.",
    url: "reka-bytes.my/about",
    image: step2,
    box: [4.5, 26, 35, 40],
  },
  {
    title: "Click Projects in the navigation",
    expected: "The Projects page opens with Hibiscus listed.",
    url: "reka-bytes.my/project",
    image: step3,
    box: [49, 25, 42, 56],
  },
  {
    title: "Click Start a project",
    expected: "The enquiry form opens. The agent closes it without sending.",
    url: "reka-bytes.my/project",
    image: step4,
    box: [8, 22, 84, 74],
  },
];
