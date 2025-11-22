import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Zap, Send } from "lucide-react";

const transferModes = [
  {
    title: "STANDARD",
    description: "Normal blockchain transfer with standard privacy and cost",
    icon: Send,
    privacy: 2,
    cost: "Standard",
    badge: "STANDARD",
  },
  {
    title: "ZK-COMPRESSED",
    description: "98% cost reduction via Light Protocol compression",
    icon: Zap,
    privacy: 3,
    cost: "98% Less",
    badge: "ZK-COMPRESSED",
  },
  {
    title: "CONFIDENTIAL",
    description: "Full privacy with FHE encrypted amounts and ZK proofs",
    icon: Shield,
    privacy: 5,
    cost: "Premium",
    badge: "CONFIDENTIAL",
  },
];

export default function TransfersPage() {
  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Transfers
        </h1>
        <p className="font-mono text-muted-foreground">
          Privacy-preserving blockchain transfers
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {transferModes.map((mode) => (
          <Card
            key={mode.title}
            className="border-card-border hover-elevate cursor-pointer"
            data-testid={`card-transfer-mode-${mode.badge.toLowerCase()}`}
          >
            <CardHeader>
              <div className="flex items-center justify-between mb-2">
                <mode.icon className="h-8 w-8 text-primary" />
                <span className="text-xs font-mono text-muted-foreground">{mode.cost}</span>
              </div>
              <CardTitle className="font-heading">{mode.title}</CardTitle>
              <CardDescription className="font-mono">
                {mode.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <span className="text-sm font-mono text-muted-foreground">Privacy</span>
                <div className="flex gap-1">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 w-2 rounded-full ${
                        i < mode.privacy ? "bg-primary" : "bg-border"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Transfer History</CardTitle>
          <CardDescription className="font-mono">
            All your blockchain transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">No transfers yet</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
