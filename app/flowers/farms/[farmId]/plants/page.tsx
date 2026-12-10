import { redirect } from "next/navigation";

export default async function PlantsPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  redirect(`/flowers/farms/${farmId}/plan`);
}
