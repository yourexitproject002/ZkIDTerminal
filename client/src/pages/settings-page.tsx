import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Database, Shield, Zap, Lock, Key } from "lucide-react";

export default function SettingsPage() {
  const integrations = [
    { name: "PostgreSQL Database", description: "Neon serverless PostgreSQL", icon: Database, status: "Active" },
    { name: "Passport.js Authentication", description: "Local strategy with scrypt password hashing", icon: Shield, status: "Active" },
    { name: "Express Session", description: "PostgreSQL-backed session store", icon: Key, status: "Active" },
    { name: "AES-256-GCM Encryption", description: "Wallet seed and private key encryption", icon: Lock, status: "Active" },
    { name: "Solana Mainnet", description: "Real blockchain integration via Web3.js", icon: Zap, status: "Active" },
    { name: "Ed25519 Cryptography", description: "Zero-knowledge identity keypairs", icon: Shield, status: "Active" },
  ];

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Settings
        </h1>
        <p className="font-mono text-muted-foreground">
          Application configuration and active integrations
        </p>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Active Integrations</CardTitle>
          <CardDescription className="font-mono">
            Production-ready services powering ZKEncrypt AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {integrations.map((integration) => (
              <div 
                key={integration.name} 
                className="p-4 border border-border rounded-md hover-elevate"
                data-testid={`integration-${integration.name.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <div className="flex items-start gap-3">
                  <integration.icon className="h-5 w-5 text-primary mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-heading text-sm font-bold">{integration.name}</h3>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        {integration.status}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground">{integration.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Additional Settings</CardTitle>
          <CardDescription className="font-mono">
            More configuration options
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="font-mono text-muted-foreground mb-2">Coming Soon</p>
            <p className="font-mono text-xs text-muted-foreground">
              User preferences, theme customization, and advanced security settings
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
