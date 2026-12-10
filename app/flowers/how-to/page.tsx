import Image from "next/image";
import { PageHeader } from "@/components/floral";

const steps = [
  {
    title: "Enter the farm details",
    body: "Open the farm name under Your farm, then Adjust place and frost dates. The page is Place and frost. Name the farm, add a postcode or move the pin, and the frost dates follow. Change them if you know this garden better than the average.",
    src: "/guide/flowers-place.png",
    alt: "Place and frost page for Demo Flower Farm, with Oxford and the frost dates filled in.",
  },
  {
    title: "Draw the farm outline",
    body: "On Farm map, choose Draw outline and tap the corners of the ground, then Close outline. Select and Pan move you around the map. Beds have to stay inside the line.",
    src: "/guide/flowers-outline.png",
    alt: "Farm map with Draw outline in the toolbar and the farm outline drawn on the satellite view.",
  },
  {
    title: "Add bed blocks",
    body: "Choose Bed block and drag a rectangle. The beds are named 1-1, 1-2 and so on. Width, path and how many beds sit in the panel on the right. Draw single bed makes one bed on its own.",
    src: "/guide/flowers-blocks.png",
    alt: "Farm map with Bed block chosen, showing bed length, width, path and Draw the block. The beds are named 1-1 and 1-2 once they are drawn.",
  },
  {
    title: "Choose what will grow",
    body: "On What will grow, tick Growing this year for the flowers you want, such as sweet pea, cosmos and dahlia. The tick is this year's list. It does not put a flower on a bed. If the flower is not in the catalogue, use Add your own flower. It stays on this farm, and you can edit or delete it later.",
    src: "/guide/flowers-grow.png",
    alt: "What will grow, with Growing this year ticked and the Add to Plantings and Add your own flower buttons.",
  },
  {
    title: "Add the planting",
    body: "Add to Plantings opens the form with that flower filled in. Set the dates and save. The planting then waits for a bed. You can still add one from Plantings.",
    src: "/guide/flowers-planting.png",
    alt: "The Add a planting form opened from Add to Plantings, with the flower already filled in.",
  },
  {
    title: "Put it on the year plan",
    body: "On Year plan, drag a planting from the tray onto a free bed. The bar is the time it spends in the ground.",
    src: "/guide/flowers-year.png",
    alt: "Year plan with a planting bar on a bed and another planting waiting in the tray.",
  },
];

export const metadata = { title: "How to use" };

export default function FlowerHowToPage() {
  return (
    <div className="space-y-5">
      <PageHeader
        bloom="cosmos"
        kicker="Operations"
        title="How to use"
        lede="Six steps from an empty farm to flowers on a bed. The words are the ones on the buttons."
      />
      <ol className="space-y-6">
        {steps.map((step, index) => (
          <li key={step.src} className="space-y-3 rounded-xl border border-border bg-card p-4">
            <h2 className="font-heading text-2xl">
              {index + 1}. {step.title}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed">{step.body}</p>
            <Image src={step.src} alt={step.alt} width={1280} height={800} className="h-auto w-full rounded-xl border border-border" />
          </li>
        ))}
      </ol>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Harvest is what is ready to cut. Tasks is the week’s jobs, worked out from those dates.
      </p>
    </div>
  );
}
