import { NewOrgForm } from "../../../components/console/NewOrgForm";
import { PageHeader } from "../../../components/ui";

export const metadata = { title: "New organisation" };

export default function NewOrgPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="New organisation"
        description="Organisations share products, billing and API keys. You become its owner."
      />
      <NewOrgForm />
    </div>
  );
}
