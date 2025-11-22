import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="font-heading font-black text-4xl text-primary mb-2">
          Settings
        </h1>
        <p className="font-mono text-muted-foreground">
          Application preferences and configuration
        </p>
      </div>

      <Card className="border-card-border">
        <CardHeader>
          <CardTitle className="font-heading">Application Settings</CardTitle>
          <CardDescription className="font-mono">
            Configure your ZKEncrypt AI experience
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12">
            <p className="font-mono text-muted-foreground">Settings coming soon</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
