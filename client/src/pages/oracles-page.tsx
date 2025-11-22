import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function OraclesPage() {
  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-4xl text-primary mb-2">
            Oracle Marketplace
          </h1>
          <p className="font-mono text-muted-foreground">
            FHE-secured AI oracles with x402 micropayments
          </p>
        </div>
        <Button className="font-heading" data-testid="button-publish-oracle">
          <Plus className="mr-2 h-4 w-4" />
          Publish Oracle
        </Button>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Available Oracles</CardTitle>
          <CardDescription className="font-mono">
            Query AI oracles with encrypted inputs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">No oracles available</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
