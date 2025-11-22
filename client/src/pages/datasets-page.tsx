import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function DatasetsPage() {
  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-4xl text-primary mb-2">
            Data Marketplace
          </h1>
          <p className="font-mono text-muted-foreground">
            Encrypted datasets with homomorphic queries
          </p>
        </div>
        <Button className="font-heading" data-testid="button-upload-dataset-header">
          <Plus className="mr-2 h-4 w-4" />
          Upload Dataset
        </Button>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Available Datasets</CardTitle>
          <CardDescription className="font-mono">
            Purchase access to encrypted datasets
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">No datasets available</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
