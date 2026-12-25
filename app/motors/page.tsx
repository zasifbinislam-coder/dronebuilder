import MotorLibrary from "@/components/MotorLibrary";
import MotorSpecs, { type SpecParams } from "@/components/MotorSpecs";

export const metadata = { title: "Motor library: published thrust tests and specifications" };

export default async function MotorsPage({ searchParams }: { searchParams: Promise<SpecParams> }) {
  const sp = await searchParams;
  return (
    <main id="main" className="page">
      <h1>Motor library</h1>
      <p className="lead">Published bench numbers only, each row with its source. Thrust is for one motor with the prop shown. n/a means the maker did not publish it. The curve is drawn only when both 50% and full-throttle points are published.</p>
      <MotorLibrary />
      <MotorSpecs sp={sp} />
    </main>
  );
}
