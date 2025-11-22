import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProofsPage() {
  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          ZK Proofs
        </h1>
        <p className="font-mono text-muted-foreground">
          Zero-knowledge proof verification and management
        </p>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Proof Dashboard</CardTitle>
          <CardDescription className="font-mono">
            Manage identity, transaction, and cross-chain proofs
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">No proofs yet</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
