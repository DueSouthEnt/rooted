import Image from "next/image";
import { PageHeader } from "@/components/veg/page-header";

const steps = [
  {
    title: "Set the frost dates",
    body: "Open Frost dates. Search a town or postcode, or tick Use my own frost dates and type the last spring frost and the first autumn frost. The rest of the dates hang off these two.",
    src: "/guide/veg-frost.png",
    alt: "Frost dates page with a town search and the Use my own frost dates tickbox.",
  },
  {
    title: "Draw the ground",
    body: "On Farm map, choose Draw outline and tap the corners, then choose Draw block and drag the beds. The beds keep the names you give them, such as 4A and 4B. Select and Pan move you around the map.",
    src: "/guide/veg-map.png",
    alt: "Veg farm map with Draw outline and Draw block, and beds named 4A, 4B and 4C.",
  },
  {
    title: "Choose the crops",
    body: "On Crops, search the list. To add something that is not there, open Add planting and choose Create your own variety, or pick Add your own variety, then Save variety.",
    src: "/guide/veg-crops.png",
    alt: "Crops page with Add planting, Add variety and Add crop, and a short list of vegetables.",
  },
  {
    title: "Add a planting",
    body: "Direct seed asks for the sow date in the field. Nursery asks for the sow date in the nursery, the weeks in the nursery, and the transplant date. You can start this from Game plan or from Crops.",
    src: "/guide/veg-planting.png",
    alt: "Add a planting form with Direct seed and Nursery, and the transplant date field.",
  },
  {
    title: "Put it on the year plan",
    body: "On Year plan, drag the planting onto a bed, such as 4B. The bar is the time that crop is in the ground.",
    src: "/guide/veg-year.png",
    alt: "Veg year plan with a planting on bed 4B.",
  },
];

export const metadata = { title: "How to use" };

export default function VegHowToPage() {
  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow="The garden"
        title="How to use"
        description="Five steps from frost dates to a crop on a bed. The words are the ones on the buttons."
      />
      <ol className="grid gap-6">
        {steps.map((step, index) => (
          <li key={step.src} className="grid gap-3 rounded-2xl border bg-card p-4">
            <h2 className="font-display text-2xl">
              {index + 1}. {step.title}
            </h2>
            <p className="max-w-2xl text-sm leading-6">{step.body}</p>
            <Image src={step.src} alt={step.alt} width={1280} height={800} className="h-auto w-full rounded-xl border" />
          </li>
        ))}
      </ol>
      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
        Harvest is what is ready to pick. Tasks is the week’s jobs.
      </p>
    </div>
  );
}
