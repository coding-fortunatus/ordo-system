import { Page } from "../components/Page";
import { Questions } from "../sections/Questions";
import { Documents } from "../sections/home/Documents";
import { GoingLive } from "../sections/home/GoingLive";
import { Hall } from "../sections/home/Hall";
import { Hero } from "../sections/home/Hero";
import { HowWeWork } from "../sections/home/HowWeWork";
import { Pricing } from "../sections/home/Pricing";
import { Proof } from "../sections/home/Proof";
import { Roles } from "../sections/home/Roles";
import { Timetable } from "../sections/home/Timetable";
import { Why } from "../sections/home/Why";

export default function Home() {
  return (
    <Page tone="ink" signalAction>
      <Hero />
      <Why />
      <Timetable />
      <Roles />
      <Documents />
      <Hall />
      <Proof />
      <HowWeWork />
      <Pricing />
      <GoingLive />
      <Questions className="v2-over-golive" />
    </Page>
  );
}
