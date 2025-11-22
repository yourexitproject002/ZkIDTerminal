import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SwapPage() {
  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          DEX Swap
        </h1>
        <p className="font-mono text-muted-foreground">
          Private token swaps with HoudiniSwap integration
        </p>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Swap Interface</CardTitle>
          <CardDescription className="font-mono">
            Trade tokens with optional privacy mode
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">Swap interface coming soon</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
