import "@fontsource-variable/source-serif-4/wght.css";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "@fontsource-variable/caveat/wght.css";
import { Download, LogIn } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { DesktopSection } from "./desktop-section";
import { FeatureSections } from "./features";
import { FirstTake } from "./first-take";
import { delay } from "./focus-text";
import { Hero } from "./hero";
import { SiteFooter } from "./site-footer";
import { SiteNav } from "./site-nav";
import { Sky } from "./sky";
import { ProductVideo } from "./product-video";
import { Questions } from "./questions";
import { SayItOnce } from "./say-it-once";
import "./landing.css";

function StartButton() {
  return (
    <ButtonLink href="#desktop" variant="solid" className="h-12 px-6 text-base">
      <Download /> Download Blimp
    </ButtonLink>
  );
}

export function LandingPage() {
  return (
    <div className="landing-page relative isolate flex min-h-dvh flex-col text-ink">
      <SiteNav />
      <main className="px-2.5 pt-(--nav-height) pb-2.5 sm:px-5 lg:px-8">
        <div className="landing-card">
          <div className="relative">
            <Sky />
            <Hero />
            <div
              style={delay(1050)}
              className="rise-up relative z-10 mx-auto mt-[clamp(3rem,8vh,4.5rem)] w-full max-w-6xl px-4 sm:px-7"
            >
              <ProductVideo />
            </div>
          </div>

          <SayItOnce />

          <FeatureSections />

          <div className="fx">
            <DesktopSection />
            <Questions />
          </div>

          <div className="mx-auto w-full max-w-6xl px-4 sm:px-7">
            <FirstTake>
              <StartButton />
              <ButtonLink href="/sign-in" variant="outline" className="h-12 px-6 text-base">
                <LogIn /> Sign in
              </ButtonLink>
            </FirstTake>
          </div>
          <div className="h-20 sm:h-28" />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
