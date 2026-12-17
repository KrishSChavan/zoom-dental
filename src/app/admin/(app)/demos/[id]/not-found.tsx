import { PageHead } from "@/components/admin/parts";

export default function NotFound() {
  return <PageHead title="That demo no longer exists" hint="It may have been deleted, or the link may be wrong." back={{ href: "/admin/demos", label: "demos" }} />;
}
