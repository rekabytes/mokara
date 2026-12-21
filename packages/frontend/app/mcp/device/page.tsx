import { Suspense } from "react";
import type { Metadata } from "next";
import { DeviceScreen } from "./DeviceScreen";
export const metadata: Metadata = {
  title: { absolute: "Set up your agents · Mokara" },
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return (
    <Suspense fallback={null}>
      <DeviceScreen />
    </Suspense>
  );
}
