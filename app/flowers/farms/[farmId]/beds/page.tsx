import { redirect } from "next/navigation";

export default async function BedsPage({ params }: { params: Promise<{ farmId: string }> }) {
  const { farmId } = await params;
  redirect(`/flowers/farms/${farmId}/timeline`);
}
