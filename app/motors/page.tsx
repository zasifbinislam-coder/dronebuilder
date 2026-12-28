import MotorLibrary from "@/components/MotorLibrary";
import MotorSpecs, { type SpecParams } from "@/components/MotorSpecs";

export const metadata = { title: "Motor library: published thrust tests and specifications" };

export default async function MotorsPage({ searchParams }: { searchParams: Promise<SpecParams> }) {
  const sp = await searchParams;
  return (
    <main id="main" className="page">
      <MotorLibrary />
      <div className="wrap"><MotorSpecs sp={sp} /></div>
    </main>
  );
}
