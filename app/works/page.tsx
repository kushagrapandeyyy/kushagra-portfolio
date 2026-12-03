import type { Metadata } from "next";
import { Navigation } from "@/components/navigation";
import FlexCarousel from "@/work";

export const metadata: Metadata = {
  title: "My Works | Kushagra Pandey",
  alternates: { canonical: "/works" },
};

const items = [
  { src: "/images/one.jpg", alt: "A chrome sculpture", title: "Iridescence" },
  { src: "/images/two.jpg", alt: "A figure on a white set", title: "White Room" },
  { src: "/images/three.jpg", alt: "A clay bust in profile", title: "Clay Study", subtitle: "Studio 04" },
];

export default function WorksPage() {
  return (
    <>
      <Navigation worksPage />
      <main className="works-page">
        <h1 className="section-shell">My Works</h1>
        <div className="works-carousel">
          <FlexCarousel
            items={items}
            preset="liquid"
            intro="rise"
            cardHeight={0.5}
            gap={12}
            squeeze={0.2}
            focusOnClick
            captions
            fit="natural"
            radius={0}
            lensWidth={0.74}
            lensHeight={1.18}
            tilt={62}
            roundness={1}
            bend={0.34}
            reach={0.38}
            curl="twist"
            dispersion={0.45}
            liquid={0}
            followCursor={false}
            autoplay={false}
            interval={4}
            captureWheel
          />
        </div>
      </main>
    </>
  );
}
