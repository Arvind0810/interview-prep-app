import { practiceOutline } from "@/data/practice";
import PracticeHome from "./PracticeHome";

export const metadata = { title: "Practice Lab · PrepHub" };

export default async function PracticePage({ searchParams }) {
  const { track } = await searchParams;
  const outline = practiceOutline();
  const initialTrack = outline.some((t) => t.id === track) ? track : null;
  return <PracticeHome outline={outline} initialTrack={initialTrack} />;
}
