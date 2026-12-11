import { Hero } from "@/components/home/hero";
import { Introduction } from "@/components/home/introduction";
import { Services } from "@/components/home/services";
import { HowItWorks } from "@/components/home/how-it-works";
import { MaternalCare } from "@/components/home/maternal-care";
import { Communication } from "@/components/home/communication";
import { FindPhc } from "@/components/home/find-phc";
import { FinalCta } from "@/components/home/final-cta";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Introduction />
      <Services />
      <HowItWorks />
      <MaternalCare />
      <Communication />
      <FindPhc />
      <FinalCta />
    </>
  );
}
