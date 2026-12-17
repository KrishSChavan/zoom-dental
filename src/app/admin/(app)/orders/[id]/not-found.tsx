import { PageHead } from "@/components/admin/parts";

export default function NotFound() {
  return <PageHead title="That order no longer exists" hint="It may have been deleted, or the link may be wrong." back={{ href: "/admin/orders", label: "orders" }} />;
}
