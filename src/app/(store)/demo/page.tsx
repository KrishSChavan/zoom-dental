import type { Metadata } from "next";
import { DemoFlow } from "@/components/store/demo-flow";
import { getContent } from "@/lib/content";
import { getDemoChoices } from "./data";

export const metadata: Metadata = {
  title: "Book a demo",
  description: "Choose the equipment you want to see, pick a time, and we bring it to your practice or lab.",
};

export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { product } = await searchParams;
  const [{ machines, days }, { contact, demoSettings }] = await Promise.all([getDemoChoices(), getContent()]);
  const picked = machines.find((m) => m.slug === product);
  return (
    <div className="wrap pt-12 sm:pt-16">
      <h1 className="enter text-title">Book a demo</h1>
      <p className="enter mt-4 max-w-[36rem] text-lg text-ink/80">We bring the equipment to your practice or lab and run it with you.</p>
      <DemoFlow
        // The machine they came from goes first, so it is in view.
        machines={picked ? [picked, ...machines.filter((m) => m !== picked)] : machines}
        days={days} pickedId={picked?.id} minutes={demoSettings.slotMinutes} phone={contact.phone}
      />
    </div>
  );
}
