import type { Metadata } from "next";
import AquariumError from "@/components/aquarium/aquarium-error";

export const metadata: Metadata = {
  title: "Connection lost | Kushagra Pandey",
  robots: { index: false, follow: false },
};

export default function Offline() {
  return <AquariumError initiallyOffline />;
}
