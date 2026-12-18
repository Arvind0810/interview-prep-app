import { practiceOutline } from "@/data/practice";
import DashboardPage from "./DashboardPage";

export default function HomePage() {
  return <DashboardPage outline={practiceOutline()} />;
}
