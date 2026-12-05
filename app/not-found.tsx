import type { Metadata } from "next";
import AquariumError from "@/components/aquarium/aquarium-error";

export const metadata: Metadata = { title: "Page not found | Kushagra Pandey" };

export default function NotFound() {
  return <AquariumError />;
}
