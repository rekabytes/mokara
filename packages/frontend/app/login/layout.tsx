import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo.server";
import "@/components/site/site.css";
import "@/components/site/auth.css";

export const metadata: Metadata = { title: "Log in", robots: PRIVATE_ROBOTS };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
