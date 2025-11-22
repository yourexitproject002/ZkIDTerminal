import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function WalletsPage() {
  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-4xl text-primary mb-2">
            Wallets
          </h1>
          <p className="font-mono text-muted-foreground">
            Manage your multi-blockchain wallets
          </p>
        </div>
        <Button className="font-heading" data-testid="button-add-wallet">
          <Plus className="mr-2 h-4 w-4" />
          Add Wallet
        </Button>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">My Wallets</CardTitle>
          <CardDescription className="font-mono">
            SOL, STRK, and ZEC wallets with encrypted storage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground mb-4">No wallets yet</p>
            <Button variant="outline" className="font-heading">
              Create your first wallet
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
